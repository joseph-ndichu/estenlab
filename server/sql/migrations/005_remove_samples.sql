-- ---------------------------------------------------------------------------
-- 005_remove_samples.sql
--
-- The sample reports were removed; the library holds only real work now,
-- so the "is this a sample?" flag is no longer needed.
-- ---------------------------------------------------------------------------

alter table reports drop column if exists is_sample;
