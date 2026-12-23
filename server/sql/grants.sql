-- ---------------------------------------------------------------------------
-- grants.sql - who may do what. Re-applied after every migration run, so a
-- new table can never be left with the wrong permissions.
--
--   tessen_v2_owner  owns the tables. Used only by setup, migrate and seed.
--   tessen_v2_app    the website/API. READ ONLY, and cannot see admin data.
--   tessen_v2_news   the news job. Reads and writes news rows only.
--   tessen_v2_admin  the admin page. Signs admins in, and adds, edits and
--                    removes reports. Cannot touch news or categories.
-- ---------------------------------------------------------------------------

-- Only our own accounts may connect to this database (other apps on the
-- same server, such as UCF, cannot).
do $$
begin
  execute format('revoke connect, temporary on database %I from public', current_database());
  execute format('grant connect on database %I to tessen_v2_app, tessen_v2_news, tessen_v2_admin', current_database());
end
$$;

-- Nobody but the owner may create objects in the schema.
revoke create on schema public from public;
grant usage on schema public to tessen_v2_app, tessen_v2_news, tessen_v2_admin;

-- The website reads the library and the stored news.
grant select on categories, reports, report_sections, articles, news_items, news_sources to tessen_v2_app;

-- The news job adds, prunes and (only) attaches pictures to news rows.
grant select, insert, delete on news_items to tessen_v2_news;
grant update (image_file, image_tried, image_url) on news_items to tessen_v2_news;
grant usage, select on sequence news_items_id_seq to tessen_v2_news;
grant select, insert, update on news_sources to tessen_v2_news;

-- The admin page.
grant select on categories to tessen_v2_admin;
grant select, insert, update, delete on reports, report_sections to tessen_v2_admin;
grant usage, select on sequence reports_id_seq to tessen_v2_admin;
grant select on admins to tessen_v2_admin;
grant update (failed_attempts, locked_until, last_login_at) on admins to tessen_v2_admin;
grant select, insert, delete on admin_sessions to tessen_v2_admin;
grant select, insert, update, delete on articles, article_images to tessen_v2_admin;
grant usage, select on sequence articles_id_seq, article_images_id_seq to tessen_v2_admin;
grant update (last_seen_at) on admin_sessions to tessen_v2_admin;
grant insert on admin_audit to tessen_v2_admin;
grant usage on sequence admin_audit_id_seq to tessen_v2_admin;
