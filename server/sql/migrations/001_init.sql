-- ---------------------------------------------------------------------------
-- 001_init.sql - the research library, articles and the news engine.
--
-- Migrations run once each, in file-name order (`npm run db:migrate`).
-- Never edit a migration that has already run: add 002_<name>.sql instead.
-- The CHECK constraints mean bad data is refused by the database itself,
-- not only by our code.
-- ---------------------------------------------------------------------------

-- Practice areas (v1's data/categories.js), with their photographs.
create table categories (
  id                serial primary key,
  name              text not null unique check (length(name) between 1 and 80),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description       text not null default '',
  sort_order        integer not null default 0,
  photo_src         text,     -- JPEG fallback, e.g. assets/practice/x.jpg
  photo_webp        text,     -- full-size WebP
  photo_small       text,     -- small WebP for phones
  photo_width       integer check (photo_width > 0),
  photo_height      integer check (photo_height > 0),
  photo_small_width integer check (photo_small_width > 0),
  photo_alt         text
);

-- Reports in the library (v1's data/documents.js).
create table reports (
  id               serial primary key,
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null check (length(title) between 1 and 250),
  subtitle         text not null default '',
  abstract         text not null default '',
  author           text not null default 'Tessen Company',
  published_on     date not null,
  category_id      integer not null references categories (id) on delete restrict,
  document_type    text not null default 'Document',
  keywords         text[] not null default '{}',
  tools            text[] not null default '{}',
  -- Web path of the PDF, e.g. /documents/x.pdf. NULL while it is not ready.
  pdf_path         text check (pdf_path is null or pdf_path ~ '^/documents/[A-Za-z0-9._-]+\.pdf$'),
  is_sample        boolean not null default false,
  featured         boolean not null default false,
  download_allowed boolean not null default true,
  status           text not null default 'final' check (status in ('final', 'draft')),
  created_at       timestamptz not null default now()
);

create index reports_published_idx on reports (published_on desc, id desc);
create index reports_category_idx on reports (category_id, published_on desc);

-- A report's table of contents (v1's tableOfContents). `page` is optional:
-- when empty, the reader matches the title to the PDF's own bookmarks.
create table report_sections (
  report_id integer not null references reports (id) on delete cascade,
  position  integer not null check (position >= 0),
  title     text not null check (length(title) between 1 and 200),
  page      integer check (page is null or page >= 1),
  primary key (report_id, position)
);

-- Articles & Notes. Bodies are plain text (blank lines separate paragraphs)
-- and are never rendered as HTML.
create table articles (
  id           serial primary key,
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title        text not null check (length(title) between 1 and 250),
  summary      text not null default '',
  body         text not null default '',
  author       text not null default 'Tessen Company',
  published_on date not null,
  status       text not null default 'draft' check (status in ('draft', 'final')),
  created_at   timestamptz not null default now()
);

create index articles_published_idx on articles (published_on desc, id desc);

-- Our own stored copy of publisher headlines. No article bodies are stored.
create table news_items (
  id           bigserial primary key,
  -- A hash of the article link: the same story is stored only once.
  fingerprint  text not null unique check (fingerprint ~ '^[a-f0-9]{32}$'),
  title        text not null check (length(title) between 12 and 250),
  url          text not null check (url ~ '^https://'),
  source       text not null,          -- publisher name shown on the card
  publisher_id text not null,          -- id from server/src/news/sources.ts
  desk         text not null check (desk in ('cyber', 'tech')),
  region       text not null check (region in ('global', 'Kenya')),
  published_at timestamptz not null,
  -- The publisher's picture address. Never sent to visitors.
  image_url    text check (image_url is null or image_url ~ '^https://'),
  -- Our verified local copy, served from /api/news/image/<fingerprint>.
  image_file   text check (image_file is null or image_file ~ '^[a-f0-9]{32}\.(jpg|png|webp|gif|avif)$'),
  -- Set once we tried (and failed) to get a picture, so we do not retry forever.
  image_tried  boolean not null default false,
  fetched_at   timestamptz not null default now()
);

create index news_items_published_idx on news_items (published_at desc);
create index news_items_desk_idx on news_items (region, desk, published_at desc);

-- One row per publisher: when we last tried, last succeeded, and why it failed.
create table news_sources (
  publisher_id    text primary key,
  last_attempt_at timestamptz,
  last_success_at timestamptz,
  last_error      text
);
