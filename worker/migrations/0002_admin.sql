-- Admin accounts, sessions, uploads, audit log and article pictures for the
-- Cloudflare deployment. The password hash is stage two of a two-stage
-- PBKDF2 check (see worker/src/admin/passwords.ts).

create table admin_users (
  id              integer primary key autoincrement,
  username        text not null unique,
  password_hash   text not null,
  failed_attempts integer not null default 0,
  locked_until    text,
  last_login_at   text,
  created_at      text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

create table admin_sessions (
  token_hash          text primary key, -- sha-256 hex of the cookie token
  admin_id            integer not null references admin_users (id) on delete cascade,
  created_at          text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  last_seen_at        text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  absolute_expires_at text not null
);
create index admin_sessions_admin_idx on admin_sessions (admin_id);

-- Uploads waiting for the admin to publish (PDF bytes live in R2).
create table admin_uploads (
  id         text primary key, -- uuid, also the R2 object name
  kind       text not null check (kind in ('pdf')),
  size       integer not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
create index admin_uploads_created_idx on admin_uploads (created_at);

-- What each admin did (who, what, when, from where).
create table admin_audit (
  id     integer primary key autoincrement,
  actor  text not null default 'unknown',
  action text not null,
  detail text not null default '',
  ip     text not null default '',
  at     text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

-- Article pictures (the bytes live in R2 under article-images/<file>).
-- Pictures join an article when it is published; orphans are swept after a day.
create table article_images (
  file       text primary key, -- <32 hex>.<ext>, also the R2 object name
  name       text not null default 'picture',
  article_id integer references articles (id) on delete set null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
create index article_images_article_idx on article_images (article_id);
create index article_images_orphan_idx on article_images (created_at);
