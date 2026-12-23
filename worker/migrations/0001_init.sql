-- EstenLab on Cloudflare D1 (SQLite). Same tables as the PostgreSQL version,
-- with lists (keywords, tools, tags) kept as JSON text and yes/no values as 0/1.

create table categories (
  id                integer primary key autoincrement,
  name              text not null unique,
  slug              text not null unique,
  description       text not null default '',
  sort_order        integer not null default 0,
  photo_src         text,
  photo_webp        text,
  photo_small       text,
  photo_width       integer,
  photo_height      integer,
  photo_small_width integer,
  photo_alt         text
);

create table reports (
  id               integer primary key autoincrement,
  slug             text not null unique,
  title            text not null,
  subtitle         text not null default '',
  abstract         text not null default '',
  author           text not null default 'EstenLab',
  published_on     text not null,                      -- YYYY-MM-DD
  category_id      integer not null references categories (id),
  document_type    text not null default 'Document',
  keywords         text not null default '[]',         -- JSON list
  tools            text not null default '[]',         -- JSON list
  pdf_path         text,                               -- /documents/<file>.pdf
  featured         integer not null default 0,
  download_allowed integer not null default 1,
  status           text not null default 'final' check (status in ('final', 'draft')),
  source           text not null default 'content',
  created_at       text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
create index reports_published_idx on reports (published_on desc, id desc);
create index reports_category_idx on reports (category_id, published_on desc);

create table report_sections (
  report_id integer not null references reports (id) on delete cascade,
  position  integer not null,
  title     text not null,
  page      integer,
  primary key (report_id, position)
);

create table articles (
  id           integer primary key autoincrement,
  slug         text not null unique,
  title        text not null,
  summary      text not null default '',
  body         text not null default '',
  author       text not null default 'EstenLab',
  published_on text not null,
  status       text not null default 'draft' check (status in ('draft', 'final')),
  type         text not null default 'long' check (type in ('tip', 'long')),
  tags         text not null default '[]',
  created_at   text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at   text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
create index articles_published_idx on articles (published_on desc, id desc);

create table news_items (
  id           integer primary key autoincrement,
  fingerprint  text not null unique,
  title        text not null,
  url          text not null,
  source       text not null,
  publisher_id text not null,
  desk         text not null check (desk in ('cyber', 'tech')),
  region       text not null check (region in ('global', 'Kenya')),
  published_at text not null,                          -- 2026-12-15T09:30:00Z
  image_url    text,                                   -- only set once checked
  image_tried  integer not null default 0,
  fetched_at   text not null default (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);
create index news_items_published_idx on news_items (published_at desc);
create index news_items_desk_idx on news_items (region, desk, published_at desc);

create table news_sources (
  publisher_id    text primary key,
  last_attempt_at text,
  last_success_at text,
  last_error      text
);
