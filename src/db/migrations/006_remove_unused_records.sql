-- No screen shows or uses any of this. A visit's "symptoms" hold the complaint.
DROP TABLE IF EXISTS dbo.chief_complaints;
DROP TABLE IF EXISTS dbo.severity_history;
DROP TABLE IF EXISTS dbo.dosage_macros;
GO

ALTER TABLE dbo.patients
  DROP COLUMN tracked_complaint, overall_relief;
GO

ALTER TABLE dbo.clinic_settings
  DROP COLUMN session_timings;
GO
