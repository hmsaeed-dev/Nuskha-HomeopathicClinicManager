-- Rules the app already follows, now also enforced by the database.
ALTER TABLE dbo.visits WITH CHECK
  ADD CONSTRAINT CK_visits_fee CHECK (fee >= 0),
      CONSTRAINT CK_visits_duration_days CHECK (duration_days BETWEEN 1 AND 365),
      CONSTRAINT CK_visits_token_no CHECK (token_no >= 1);
GO

ALTER TABLE dbo.prescriptions WITH CHECK
  ADD CONSTRAINT CK_prescriptions_vehicle CHECK (vehicle IN (N'Pills (Globules)', N'Drops (Water)', N'Powder (Packets)', N'Mother Tincture'));
GO

-- UQ_visits_date_token already covers the same columns.
DROP INDEX IF EXISTS IX_visits_clinic_date ON dbo.visits;
GO

-- No query looks up visits by fee status alone.
DROP INDEX IF EXISTS IX_visits_fee_status ON dbo.visits;
GO
