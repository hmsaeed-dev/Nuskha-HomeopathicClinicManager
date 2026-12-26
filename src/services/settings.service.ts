import { getPool, sql } from '@/db/pool';
import { CLINIC_CONFIG, ClinicConfig } from '@/config/clinic.config';

interface ClinicSettingsRow {
  name: string;
  doctor_name: string;
  subtitle: string;
  license_number: string | null;
  phone: string | null;
  address: string | null;
  currency: string;
  default_consultation_fee: number;
  default_course_days: number;
  session_timings: string;
  available_course_durations: string;
  timezone: string;
}

export interface SettingsPayload {
  clinicConfig: ClinicConfig;
  timezone: string;
}

function mapSettingsRow(row: ClinicSettingsRow): {
  clinicConfig: ClinicConfig;
  timezone: string;
} {
  let durations = CLINIC_CONFIG.availableCourseDurations;
  try {
    const parsed = JSON.parse(row.available_course_durations);
    if (Array.isArray(parsed) && parsed.length > 0) {
      durations = parsed.map(Number);
    }
  } catch {
    // fallback to default array
  }

  return {
    clinicConfig: {
      name: row.name,
      doctorName: row.doctor_name,
      subtitle: row.subtitle,
      licenseNumber: row.license_number ?? '',
      phone: row.phone ?? '',
      address: row.address ?? '',
      currency: row.currency,
      defaultConsultationFee: Number(row.default_consultation_fee),
      defaultCourseDays: row.default_course_days,
      sessionTimings: row.session_timings,
      availableCourseDurations: durations,
    },
    timezone: row.timezone || 'Asia/Karachi',
  };
}

export async function getSettings(): Promise<SettingsPayload> {
  const pool = await getPool();

  const settingsRes = await pool.request().query<ClinicSettingsRow>(
    `SELECT name, doctor_name, subtitle, license_number, phone, address,
            currency, default_consultation_fee, default_course_days,
            session_timings, available_course_durations, timezone
     FROM dbo.clinic_settings WHERE id = 1`
  );

  const mapped = settingsRes.recordset[0]
    ? mapSettingsRow(settingsRes.recordset[0])
    : { clinicConfig: CLINIC_CONFIG, timezone: 'Asia/Karachi' };

  return {
    clinicConfig: mapped.clinicConfig,
    timezone: mapped.timezone,
  };
}

export async function updateClinicSettings(
  updates: Partial<ClinicConfig>
): Promise<ClinicConfig> {
  const pool = await getPool();
  const current = await getSettings();
  const merged: ClinicConfig = { ...current.clinicConfig, ...updates };

  await pool
    .request()
    .input('name', sql.NVarChar(120), merged.name)
    .input('doctorName', sql.NVarChar(120), merged.doctorName)
    .input('subtitle', sql.NVarChar(200), merged.subtitle)
    .input('licenseNumber', sql.NVarChar(100), merged.licenseNumber ?? null)
    .input('phone', sql.NVarChar(40), merged.phone ?? null)
    .input('address', sql.NVarChar(250), merged.address ?? null)
    .input('currency', sql.NVarChar(20), merged.currency)
    .input('defaultFee', sql.Decimal(10, 2), merged.defaultConsultationFee)
    .input('defaultDays', sql.Int, merged.defaultCourseDays)
    .input('sessionTimings', sql.NVarChar(150), merged.sessionTimings)
    .input(
      'availableDurations',
      sql.NVarChar(100),
      JSON.stringify(merged.availableCourseDurations)
    )
    .query(`
      MERGE dbo.clinic_settings AS target
      USING (SELECT 1 AS id) AS src ON target.id = src.id
      WHEN MATCHED THEN
        UPDATE SET
          name = @name,
          doctor_name = @doctorName,
          subtitle = @subtitle,
          license_number = @licenseNumber,
          phone = @phone,
          address = @address,
          currency = @currency,
          default_consultation_fee = @defaultFee,
          default_course_days = @defaultDays,
          session_timings = @sessionTimings,
          available_course_durations = @availableDurations,
          updated_at = SYSDATETIMEOFFSET()
      WHEN NOT MATCHED THEN
        INSERT (
          id, name, doctor_name, subtitle, license_number, phone, address,
          currency, default_consultation_fee, default_course_days,
          session_timings, available_course_durations, timezone
        )
        VALUES (
          1, @name, @doctorName, @subtitle, @licenseNumber, @phone, @address,
          @currency, @defaultFee, @defaultDays,
          @sessionTimings, @availableDurations, N'Asia/Karachi'
        );
    `);

  return merged;
}

export async function resetSettingsToDefaults(): Promise<SettingsPayload> {
  const pool = await getPool();
  await pool
    .request()
    .input('name', sql.NVarChar(120), CLINIC_CONFIG.name)
    .input('doctorName', sql.NVarChar(120), CLINIC_CONFIG.doctorName)
    .input('subtitle', sql.NVarChar(200), CLINIC_CONFIG.subtitle)
    .input('licenseNumber', sql.NVarChar(100), CLINIC_CONFIG.licenseNumber ?? null)
    .input('phone', sql.NVarChar(40), CLINIC_CONFIG.phone ?? null)
    .input('address', sql.NVarChar(250), CLINIC_CONFIG.address ?? null)
    .input('currency', sql.NVarChar(20), CLINIC_CONFIG.currency)
    .input('defaultFee', sql.Decimal(10, 2), CLINIC_CONFIG.defaultConsultationFee)
    .input('defaultDays', sql.Int, CLINIC_CONFIG.defaultCourseDays)
    .input('sessionTimings', sql.NVarChar(150), CLINIC_CONFIG.sessionTimings)
    .input(
      'availableDurations',
      sql.NVarChar(100),
      JSON.stringify(CLINIC_CONFIG.availableCourseDurations)
    )
    .query(`
      UPDATE dbo.clinic_settings
      SET name = @name,
          doctor_name = @doctorName,
          subtitle = @subtitle,
          license_number = @licenseNumber,
          phone = @phone,
          address = @address,
          currency = @currency,
          default_consultation_fee = @defaultFee,
          default_course_days = @defaultDays,
          session_timings = @sessionTimings,
          available_course_durations = @availableDurations,
          updated_at = SYSDATETIMEOFFSET()
      WHERE id = 1;
    `);

  return getSettings();
}
