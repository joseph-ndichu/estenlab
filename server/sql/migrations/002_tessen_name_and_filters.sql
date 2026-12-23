-- ---------------------------------------------------------------------------
-- 002_tessen_name_and_filters.sql
--
--   * the company is now shown as "Tessen": new default author
--   * indexes for the library's filters (document type, year), so they stay
--     fast as the number of reports grows
-- ---------------------------------------------------------------------------

alter table reports alter column author set default 'Tessen';
alter table articles alter column author set default 'Tessen';
update reports set author = 'Tessen' where author = 'Tessen Company';
update articles set author = 'Tessen' where author = 'Tessen Company';

create index if not exists reports_type_idx on reports (document_type, published_on desc);
create index if not exists reports_year_idx on reports ((extract(year from published_on)), published_on desc);
