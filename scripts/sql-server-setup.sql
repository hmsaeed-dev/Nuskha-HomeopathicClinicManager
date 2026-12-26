-- Run once on each clinic computer, from the Windows account that installed SQL Server:
--   sqlcmd -S localhost -E -C -i scripts\sql-server-setup.sql
-- Safe to run again. Change the numbers or name below if yours differ.

-- 1. Leave memory for Windows and Nuskha. Applies to every database on this SQL
--    Server. 1536 MB suits a computer with 8 GB; the Express edition uses about
--    1.4 GB at most by itself. To undo, set it back to 2147483647.
EXEC sys.sp_configure N'show advanced options', 1;
RECONFIGURE;
EXEC sys.sp_configure N'max server memory (MB)', 1536;
RECONFIGURE;
GO

-- 2. Stop the log growing without end. Nuskha restores from full backups, so it
--    does not need the full log. Skip this if you make your own log backups.
IF DB_ID(N'NuskhaDB') IS NOT NULL
  ALTER DATABASE [NuskhaDB] SET RECOVERY SIMPLE;
GO

SELECT
  (SELECT CAST(value_in_use AS INT) FROM sys.configurations WHERE name = N'max server memory (MB)') AS max_memory_mb,
  (SELECT recovery_model_desc FROM sys.databases WHERE name = N'NuskhaDB') AS nuskha_log_mode;
GO
