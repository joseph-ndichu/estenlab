-- ---------------------------------------------------------------------------
-- 008_articles_admin.sql
--
--   * articles are managed on the admin page (an uploaded Markdown file and
--     its pictures), like reports, instead of living in the code
--   * articles gain a kind (quick tip or long read), tags and an edit time;
--     `body` holds the Markdown text, with its pictures pointing at
--     /article-images/<file>
--   * article_images: the picture files that belong to each article, so
--     deleting an article also deletes its pictures
-- ---------------------------------------------------------------------------

alter table articles add column type text not null default 'long' check (type in ('tip', 'long'));
alter table articles add column tags text[] not null default '{}';
alter table articles add column updated_at timestamptz not null default now();

-- Articles left over from v1's retired Articles section stay hidden (as
-- drafts) until an admin looks at them on the admin page.
update articles set status = 'draft';

create table article_images (
  id          serial primary key,
  article_id  integer references articles (id) on delete cascade, -- null until the article is saved
  file        text not null unique check (file ~ '^[a-f0-9]{32}\.webp$'),
  name        text not null check (length(name) between 1 and 120), -- the name it was uploaded with
  created_at  timestamptz not null default now()
);

create index article_images_article_idx on article_images (article_id);
