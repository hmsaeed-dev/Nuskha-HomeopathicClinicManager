-- Visits no longer have doctor's notes. Observations are kept in "symptoms".
ALTER TABLE dbo.visits
  DROP COLUMN doctor_notes;
