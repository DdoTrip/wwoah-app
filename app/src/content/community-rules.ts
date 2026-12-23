/**
 * The Community rules a person accepts when creating an account. Their text
 * is in src/i18n/locales, in `rules.json`, and says the same in every language.
 *
 * Changing what they say needs a new version: the date is stored with each
 * acceptance (migration 017), so keep the old text in the history.
 */

export const RULES_VERSION = "2026-12-21";

/** Keep aligned with rules_acceptances (migration 021) and the web's waitlist. */
export const MIN_AGE = 16;
