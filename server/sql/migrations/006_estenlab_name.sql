-- ---------------------------------------------------------------------------
-- 006_estenlab_name.sql
--
--   * the company is now shown as "EstenLab": new default author, and the
--     reports and articles already stored under the old names follow
-- (Internal names - this database, its accounts - stay as they are.)
-- ---------------------------------------------------------------------------

alter table reports alter column author set default 'EstenLab';
alter table articles alter column author set default 'EstenLab';
update reports set author = 'EstenLab' where author in ('Tessen', 'Tessen Company');
update articles set author = 'EstenLab' where author in ('Tessen', 'Tessen Company');
