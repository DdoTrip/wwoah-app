-- ============================================================
-- WWOAH — Recreate: persistent attempts
-- Migration 011
--
-- Depends on public.recreations and public.recipe_steps (001) and on
-- the column-level grant pattern of 008. Until now the table could not
-- say which step a person was on, allowed several attempts for the same
-- tutorial, and let `authenticated` write every column of its own rows
-- (status, dates and the linked Result included).
--
-- 1. current_step: the last saved step, restored by "Continue Recreate".
-- 2. One attempt per person and tutorial: the CTA has a single state.
-- 3. A new attempt starts "in progress", dated by the database.
-- 4. Only a visible post that has a Recipe can be recreated.
-- 5. Clients may only start an attempt, move its step and complete it.
--    Linking a Result (result_post_id) is closed until Day 10 adds its
--    own rules.
--
-- Fails safely (whole transaction) if duplicated attempts exist.
-- Validate locally before any remote deployment.
-- ============================================================

begin;

-- 1. Progress. 20 is the maximum number of steps of a Recipe (009).

alter table public.recreations
  add column current_step smallint not null default 1,
  add constraint recreations_current_step_range
    check (current_step between 1 and 20);


-- 2. One attempt per person and tutorial. Its index also serves
--    lookups by user_id alone, so the old index is redundant.

alter table public.recreations
  add constraint recreations_user_original_unique
    unique (user_id, original_post_id);

drop index public.recreations_user_id_idx;


-- 3. Defaults of an attempt started by a client. "planned" stays a
--    valid status but nothing creates it.

alter table public.recreations
  alter column status set default 'in_progress',
  alter column started_at set default now();


-- 4. Same rule as 001 plus: the tutorial has a Recipe with steps.
--    recipes and recipe_steps are read through their own RLS.

drop policy "recreations_insert_own" on public.recreations;

create policy "recreations_insert_own"
on public.recreations
for insert
to authenticated
with check (
  user_id = (select auth.uid())

  and exists (
    select 1
    from public.posts
    where posts.id = recreations.original_post_id
      and (
        posts.is_published = true
        or posts.author_id = (select auth.uid())
      )
  )

  and exists (
    select 1
    from public.recipes
    join public.recipe_steps
      on recipe_steps.recipe_id = recipes.id
    where recipes.post_id = recreations.original_post_id
  )

  and result_post_id is null
);


-- 5. Column-level privileges.

revoke insert, update on table public.recreations from authenticated;
grant insert (user_id, original_post_id) on table public.recreations to authenticated;
grant update (status, current_step) on table public.recreations to authenticated;


-- 6. Progress rules. Fires only when a statement writes the status or
--    the step, so deleting a Result (result_post_id -> NULL) is not
--    affected. SECURITY INVOKER: the Recipe is read through RLS.

create function public.enforce_recreation_progress()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_step_count integer;
begin
  if old.status = 'completed' then
    if new.status <> 'completed' then
      raise exception 'A completed recreation cannot be reopened.'
        using errcode = '23514';
    end if;

    -- A late save from another device must not move a finished attempt.
    new.current_step := old.current_step;
    new.completed_at := old.completed_at;
    return new;
  end if;

  if new.status = 'planned' and old.status <> 'planned' then
    raise exception 'A started recreation cannot go back to planned.'
      using errcode = '23514';
  end if;

  select count(*)
  into v_step_count
  from public.recipe_steps
  join public.recipes
    on recipes.id = recipe_steps.recipe_id
  where recipes.post_id = new.original_post_id;

  if new.status = 'completed' then
    -- The Recipe may have been shortened: finish on its last step.
    new.current_step := greatest(v_step_count, 1);
    new.completed_at := now();
  elsif new.current_step > v_step_count then
    raise exception 'This Recipe does not have that step.'
      using errcode = '23514';
  end if;

  new.started_at := coalesce(old.started_at, now());
  return new;
end;
$$;

revoke all on function public.enforce_recreation_progress()
  from public, anon, authenticated;

create trigger recreations_enforce_progress
before update of status, current_step on public.recreations
for each row
execute function public.enforce_recreation_progress();

commit;
