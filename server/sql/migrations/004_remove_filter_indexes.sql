-- ---------------------------------------------------------------------------
-- 004_remove_filter_indexes.sql
--
-- The library's Type and Year filters were removed, so the two indexes that
-- served them (added in 002) are no longer needed.
-- ---------------------------------------------------------------------------

drop index if exists reports_type_idx;
drop index if exists reports_year_idx;
