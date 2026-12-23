-- ---------------------------------------------------------------------------
-- 003_admin.sql - the admin page: accounts, sign-in sessions, an audit log,
-- and where each report came from.
--
--   admins          who may sign in. Passwords are stored only as scrypt
--                   hashes (never the password itself).
--   admin_sessions  signed-in browsers. Only a SHA-256 hash of each session
--                   token is stored, so a database leak cannot be used to
--                   sign in.
--   admin_audit     what each admin did, and when (for investigating).
--   reports.source  'content' = from content/reports/*.json (db:seed keeps
--                   these in step with the files); 'admin' = uploaded on the
--                   admin page (db:seed never touches these).
-- ---------------------------------------------------------------------------

create table admins (
  id              serial primary key,
  username        text not null unique check (username ~ '^[a-z0-9._-]{3,40}$'),
  password_hash   text not null,
  failed_attempts integer not null default 0,
  locked_until    timestamptz,
  last_login_at   timestamptz,
  created_at      timestamptz not null default now()
);

create table admin_sessions (
  token_hash text primary key check (token_hash ~ '^[a-f0-9]{64}$'),
  admin_id   integer not null references admins (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index admin_sessions_expiry_idx on admin_sessions (expires_at);

create table admin_audit (
  id        bigserial primary key,
  admin_id  integer references admins (id) on delete set null,
  action    text not null check (length(action) between 1 and 60),
  detail    text not null default '' check (length(detail) <= 300),
  ip        text not null default '',
  at        timestamptz not null default now()
);

alter table reports add column source text not null default 'content' check (source in ('content', 'admin'));
