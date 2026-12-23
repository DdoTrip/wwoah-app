-- Security and integrity tests for Recreate attempts (migrations 001 and 011).
-- Local only: `supabase test db`. Everything runs in one rolled-back
-- transaction, so no test data is left behind.

begin;

create extension if not exists pgtap with schema extensions;

select plan(26);

-- Fixtures: creator A publishes a tutorial with a 3-step Recipe, a post
-- without Recipe and a draft with Recipe; C is a private creator; B recreates.

insert into auth.users (id, email)
values
  ('11111111-1111-4111-8111-111111111111', 'creator.a@test.local'),
  ('22222222-2222-4222-8222-222222222222', 'viewer.b@test.local'),
  ('33333333-3333-4333-8333-333333333333', 'private.c@test.local');

update public.profiles set is_private = true
where id = '33333333-3333-4333-8333-333333333333';

insert into storage.objects (bucket_id, name)
values
  ('post-videos', '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4'),
  ('post-videos', '22222222-2222-4222-8222-222222222222/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.mp4'),
  ('post-videos', '33333333-3333-4333-8333-333333333333/cccccccc-cccc-4ccc-8ccc-cccccccccccc.mp4');

insert into public.posts (id, author_id, video_path, is_published)
values
  ('aaaaaaaa-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4', true),
  ('aaaaaaaa-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111',
   '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4', true),
  ('aaaaaaaa-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111',
   '11111111-1111-4111-8111-111111111111/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4', false),
  ('bbbbbbbb-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222',
   '22222222-2222-4222-8222-222222222222/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.mp4', true),
  ('cccccccc-0000-4000-8000-000000000001', '33333333-3333-4333-8333-333333333333',
   '33333333-3333-4333-8333-333333333333/cccccccc-cccc-4ccc-8ccc-cccccccccccc.mp4', true);

insert into public.recipes (id, post_id)
values
  ('dddddddd-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001'),
  ('dddddddd-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000003'),
  ('dddddddd-0000-4000-8000-000000000004', 'cccccccc-0000-4000-8000-000000000001');

insert into public.recipe_steps (recipe_id, position, instruction)
values
  ('dddddddd-0000-4000-8000-000000000001', 1, 'Prep'),
  ('dddddddd-0000-4000-8000-000000000001', 2, 'Base'),
  ('dddddddd-0000-4000-8000-000000000001', 3, 'Lips'),
  ('dddddddd-0000-4000-8000-000000000003', 1, 'Draft step'),
  ('dddddddd-0000-4000-8000-000000000004', 1, 'Private step');

-- ------------------------------------------------------------
-- Guest
-- ------------------------------------------------------------

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id)
     values ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '42501', null,
  'a guest cannot start a recreation'
);

-- ------------------------------------------------------------
-- Viewer B starts
-- ------------------------------------------------------------

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

select lives_ok(
  $$ insert into public.recreations (user_id, original_post_id)
     values ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  'a signed-in user can start a recreation'
);

select results_eq(
  $$ select status, current_step::integer, started_at = now(), completed_at is null, result_post_id is null
     from public.recreations
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  $$ values ('in_progress'::text, 1, true, true, true) $$,
  'a new attempt is in progress on step 1 and dated by the server'
);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id)
     values ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23505', null,
  'one attempt per person and tutorial'
);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id)
     values ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '42501', null,
  'nobody can start a recreation for someone else'
);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id)
     values ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000002') $$,
  '42501', null,
  'a post without Recipe cannot be recreated'
);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id)
     values ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000003') $$,
  '42501', null,
  'someone else''s draft cannot be recreated'
);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id)
     values ('22222222-2222-4222-8222-222222222222', 'cccccccc-0000-4000-8000-000000000001') $$,
  '42501', null,
  'a private creator''s post cannot be recreated without following'
);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id, started_at)
     values ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000001', now() - interval '1 year') $$,
  '42501', null,
  'a client cannot choose started_at'
);

select throws_ok(
  $$ insert into public.recreations (user_id, original_post_id, status)
     values ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-0000-4000-8000-000000000001', 'completed') $$,
  '42501', null,
  'a client cannot start an attempt already completed'
);

-- ------------------------------------------------------------
-- Progress
-- ------------------------------------------------------------

select lives_ok(
  $$ update public.recreations set current_step = 2
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'the step can be saved'
);

select throws_ok(
  $$ update public.recreations set current_step = 4
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '23514', 'This Recipe does not have that step.',
  'a step beyond the Recipe is rejected'
);

select throws_ok(
  $$ update public.recreations set current_step = 0
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '23514', null,
  'steps start at 1'
);

select throws_ok(
  $$ update public.recreations set status = 'planned'
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '23514', null,
  'a started attempt cannot go back to planned'
);

select throws_ok(
  $$ update public.recreations set completed_at = now() - interval '1 year'
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null,
  'a client cannot write completed_at'
);

select throws_ok(
  $$ update public.recreations set result_post_id = 'bbbbbbbb-0000-4000-8000-000000000001'
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null,
  'linking a Result is closed until Day 10'
);

select throws_ok(
  $$ update public.recreations set original_post_id = 'aaaaaaaa-0000-4000-8000-000000000002'
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '42501', null,
  'an attempt cannot be moved to another tutorial'
);

-- ------------------------------------------------------------
-- The tutorial's creator
-- ------------------------------------------------------------

select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

select is(
  (select count(*)::integer from public.recreations
   where user_id = '22222222-2222-4222-8222-222222222222'),
  0,
  'an attempt without a published Result is private to its owner'
);

update public.recreations set current_step = 3
where user_id = '22222222-2222-4222-8222-222222222222';

delete from public.recreations
where user_id = '22222222-2222-4222-8222-222222222222';

reset role;

select is(
  (select current_step::integer from public.recreations
   where user_id = '22222222-2222-4222-8222-222222222222'),
  2,
  'nobody else can move or delete an attempt'
);

-- ------------------------------------------------------------
-- Completion
-- ------------------------------------------------------------

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);

select lives_ok(
  $$ update public.recreations set status = 'completed'
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'an attempt can be completed'
);

select results_eq(
  $$ select status, current_step::integer, completed_at = now()
     from public.recreations
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  $$ values ('completed'::text, 3, true) $$,
  'completing lands on the last step and is dated by the server'
);

select throws_ok(
  $$ update public.recreations set status = 'in_progress'
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  '23514', 'A completed recreation cannot be reopened.',
  'a completed attempt cannot be reopened'
);

select lives_ok(
  $$ update public.recreations set current_step = 1
     where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001' $$,
  'a late step save on a completed attempt is accepted'
);

select is(
  (select current_step::integer from public.recreations
   where original_post_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  3,
  'and it does not move the finished attempt'
);

-- ------------------------------------------------------------
-- Deleting a Result keeps the attempt
-- ------------------------------------------------------------

reset role;

update public.recreations set result_post_id = 'bbbbbbbb-0000-4000-8000-000000000001'
where user_id = '22222222-2222-4222-8222-222222222222';

select lives_ok(
  $$ delete from public.posts where id = 'bbbbbbbb-0000-4000-8000-000000000001' $$,
  'a linked Result can be deleted'
);

select results_eq(
  $$ select status, result_post_id is null from public.recreations
     where user_id = '22222222-2222-4222-8222-222222222222' $$,
  $$ values ('completed'::text, true) $$,
  'the attempt goes back to completed without a Result'
);

select * from finish();

rollback;
