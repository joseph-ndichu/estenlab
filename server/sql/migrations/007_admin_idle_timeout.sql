-- ---------------------------------------------------------------------------
-- 007_admin_idle_timeout.sql
--
--   * admin sessions remember when they were last used, so a session left
--     alone for 30 minutes ends (see src/admin/session.ts)
-- ---------------------------------------------------------------------------

alter table admin_sessions add column last_seen_at timestamptz not null default now();
