import { REGISTRATION_SYMPTOMS } from '@/constants/clinical';
import crypto from 'node:crypto';
import { getPool, sql } from '@/db/pool';
import {
  DispensingVehicle,
  FeeStatus,
  Gender,
  PastVisit,
  Patient,
  PrescriptionItem,
  ReactionType,
  RelationType,
} from '@/types';
import {
  formatClinicDisplayDate,
  formatLastVisitLabel,
  getClinicDateString,
} from '@/lib/clinicDate';
import { ApiError } from '@/lib/api/response';
import { REMEDY_ID_FOR_NAME } from '@/services/remedy.service';

interface PatientRow {
  id: number;
  public_id: string;
  mrn: string;
  full_name: string;
  relation_type: RelationType;
  relative_name: string;
  age: number;
  gender: Gender;
  phone: string;
  locality: string;
}

interface VisitRow {
  id: number;
  public_id: string;
  patient_id: number;
  clinic_date: Date;
  visited_at: Date;
  token_no: number;
  reaction: ReactionType;
  symptoms: string;
  duration_days: number | null;
  fee: number;
  fee_status: FeeStatus;
  edited_at: Date | null;
}

interface PrescriptionRow {
  id: number;
  public_id: string;
  visit_id: number;
  remedy: string;
  potency: string;
  vehicle: DispensingVehicle;
  dosage: string;
  is_repeat: boolean;
  sort_order: number;
}

function toIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

async function getClinicTimezone(executor: sql.ConnectionPool): Promise<string> {
  const res = await executor.request().query<{ timezone: string }>(
    'SELECT TOP 1 timezone FROM dbo.clinic_settings WHERE id = 1'
  );
  return res.recordset[0]?.timezone || 'Asia/Karachi';
}

function hydratePatients(
  patientRows: PatientRow[],
  visitRows: VisitRow[],
  prescriptionRows: PrescriptionRow[],
  timeZone: string
): Patient[] {
  const sortedPrescriptions = [...prescriptionRows].sort(
    (a, b) => a.visit_id - b.visit_id || a.sort_order - b.sort_order || a.id - b.id
  );
  const rxByVisitId = new Map<number, PrescriptionItem[]>();
  for (const r of sortedPrescriptions) {
    if (!rxByVisitId.has(r.visit_id)) rxByVisitId.set(r.visit_id, []);
    rxByVisitId.get(r.visit_id)!.push({
      id: r.public_id,
      remedy: r.remedy,
      potency: r.potency,
      vehicle: r.vehicle,
      dosage: r.dosage,
      isRepeat: Boolean(r.is_repeat),
    });
  }

  const todayClinicDate = getClinicDateString(new Date(), timeZone);
  const patientPublicIdById = new Map<number, string>();
  for (const p of patientRows) {
    patientPublicIdById.set(p.id, p.public_id);
  }

  const sortedVisits = [...visitRows].sort(
    (a, b) => b.visited_at.getTime() - a.visited_at.getTime() || b.id - a.id
  );
  const visitsByPatientId = new Map<number, { visits: PastVisit[]; latestClinicDate?: string }>();
  for (const v of sortedVisits) {
    if (!visitsByPatientId.has(v.patient_id)) {
      visitsByPatientId.set(v.patient_id, { visits: [] });
    }
    const bucket = visitsByPatientId.get(v.patient_id)!;
    const clinicDateStr = toIsoDateOnly(v.clinic_date);
    if (!bucket.latestClinicDate || clinicDateStr > bucket.latestClinicDate) {
      bucket.latestClinicDate = clinicDateStr;
    }

    bucket.visits.push({
      id: v.public_id,
      patientId: patientPublicIdById.get(v.patient_id) ?? '',
      clinicDate: clinicDateStr,
      date: formatClinicDisplayDate(clinicDateStr, timeZone),
      tokenNo: v.token_no,
      reaction: v.reaction,
      symptoms: v.symptoms,
      prescriptions: rxByVisitId.get(v.id) ?? [],
      durationDays: v.duration_days ?? undefined,
      fee: Number(v.fee),
      feeStatus: v.fee_status,
      editedAt: v.edited_at ? v.edited_at.toISOString() : undefined,
      awaitingConsultation:
        clinicDateStr === todayClinicDate &&
        v.symptoms === REGISTRATION_SYMPTOMS &&
        v.duration_days === null &&
        !rxByVisitId.has(v.id),
    });
  }

  return patientRows.map((p) => {
    const visitBucket = visitsByPatientId.get(p.id);
    const pastVisits = visitBucket?.visits ?? [];
    const lastVisitDate = visitBucket?.latestClinicDate
      ? formatLastVisitLabel(visitBucket.latestClinicDate, timeZone)
      : 'Today';

    return {
      id: p.public_id,
      mrn: p.mrn,
      fullName: p.full_name,
      relationType: p.relation_type,
      relativeName: p.relative_name,
      age: p.age,
      gender: p.gender,
      phone: p.phone,
      locality: p.locality,
      totalVisits: pastVisits.length,
      lastVisitClinicDate: visitBucket?.latestClinicDate,
      lastVisitDate,
      pastVisits,
    };
  });
}

function buildSearchWhereClause(
  searchQuery: string | undefined,
  alias: string
): { clause: string; param?: string } {
  const trimmed = searchQuery?.trim();
  if (!trimmed) {
    return { clause: `${alias}.archived_at IS NULL` };
  }

  return {
    clause: `
      ${alias}.archived_at IS NULL
      AND (
        ${alias}.full_name LIKE @q
        OR ${alias}.relative_name LIKE @q
        OR ${alias}.phone LIKE @q
        OR ${alias}.mrn LIKE @q
        OR ${alias}.locality LIKE @q
      )
    `,
    param: `%${trimmed}%`,
  };
}

function makeScopedRequest(
  pool: sql.ConnectionPool,
  searchParam?: string
): sql.Request {
  const req = pool.request();
  if (searchParam !== undefined) {
    req.input('q', sql.NVarChar(200), searchParam);
  }
  return req;
}

async function allocateNextDailyToken(
  tx: sql.Transaction,
  clinicDate: string
): Promise<number> {
  const tokenRes = await new sql.Request(tx)
    .input('clinicDate', sql.Date, clinicDate)
    .query<{ tokenNo: number }>(`
      MERGE dbo.daily_counters WITH (HOLDLOCK) AS target
      USING (SELECT @clinicDate AS clinic_date) AS src
        ON target.clinic_date = src.clinic_date
      WHEN MATCHED THEN
        UPDATE SET last_token_no = target.last_token_no + 1
      WHEN NOT MATCHED THEN
        INSERT (clinic_date, last_token_no)
        VALUES (src.clinic_date, 1)
      OUTPUT INSERTED.last_token_no AS tokenNo;
    `);
  return tokenRes.recordset[0].tokenNo;
}

export async function listPatientsWithMeta(searchQuery?: string): Promise<{
  patients: Patient[];
  todayCount: number;
}> {
  const pool = await getPool();
  const timeZone = await getClinicTimezone(pool);
  const todayClinicDate = getClinicDateString(new Date(), timeZone);
  const { clause: patientClause, param: searchParam } = buildSearchWhereClause(
    searchQuery,
    'p'
  );

  const patientsRes = await makeScopedRequest(pool, searchParam).query<PatientRow>(`
    SELECT p.id, p.public_id, p.mrn, p.full_name, p.relation_type, p.relative_name,
           p.age, p.gender, p.phone, p.locality
    FROM dbo.patients p
    WHERE ${patientClause}
    ORDER BY p.id DESC
  `);

  const todayCounterRes = await pool
    .request()
    .input('todayDate', sql.Date, todayClinicDate)
    .query<{ last_token_no: number }>(
      'SELECT last_token_no FROM dbo.daily_counters WHERE clinic_date = @todayDate'
    );

  const todayCount = todayCounterRes.recordset[0]?.last_token_no ?? 0;

  if (patientsRes.recordset.length === 0) {
    return { patients: [], todayCount };
  }

  const patientIdsJson = JSON.stringify(patientsRes.recordset.map((p) => p.id));

  const [visitsRes, prescriptionsRes] = await Promise.all([
    pool
      .request()
      .input('patientIds', sql.NVarChar(sql.MAX), patientIdsJson)
      .query<VisitRow>(`
        SELECT v.id, v.public_id, v.patient_id, v.clinic_date, v.visited_at, v.token_no,
               v.reaction, v.symptoms, v.duration_days, v.fee, v.fee_status, v.edited_at
        FROM dbo.visits v
        INNER JOIN OPENJSON(@patientIds) ids ON v.patient_id = CAST(ids.value AS INT)
      `),
    pool
      .request()
      .input('patientIds', sql.NVarChar(sql.MAX), patientIdsJson)
      .query<PrescriptionRow>(`
        SELECT rx.id, rx.public_id, rx.visit_id, rx.remedy, rx.potency, rx.vehicle, rx.dosage, rx.is_repeat, rx.sort_order
        FROM dbo.prescriptions rx
        INNER JOIN dbo.visits v ON v.id = rx.visit_id
        INNER JOIN OPENJSON(@patientIds) ids ON v.patient_id = CAST(ids.value AS INT)
        OPTION (LOOP JOIN)
      `),
  ]);

  const patients = hydratePatients(
    patientsRes.recordset,
    visitsRes.recordset,
    prescriptionsRes.recordset,
    timeZone
  );

  return { patients, todayCount };
}

export async function getPatientByPublicId(publicId: string): Promise<Patient> {
  const pool = await getPool();
  const timeZone = await getClinicTimezone(pool);

  const patientRes = await pool
    .request()
    .input('publicId', sql.NVarChar(50), publicId)
    .query<PatientRow>(`
      SELECT id, public_id, mrn, full_name, relation_type, relative_name,
             age, gender, phone, locality
      FROM dbo.patients
      WHERE public_id = @publicId AND archived_at IS NULL
    `);

  const patientRow = patientRes.recordset[0];
  if (!patientRow) {
    throw new ApiError(404, 'Patient not found.');
  }

  const [visitsRes, prescriptionsRes] = await Promise.all([
    pool
      .request()
      .input('patientId', sql.Int, patientRow.id)
      .query<VisitRow>(`
        SELECT id, public_id, patient_id, clinic_date, visited_at, token_no,
               reaction, symptoms, duration_days, fee, fee_status, edited_at
        FROM dbo.visits
        WHERE patient_id = @patientId
      `),
    pool
      .request()
      .input('patientId', sql.Int, patientRow.id)
      .query<PrescriptionRow>(`
        SELECT rx.id, rx.public_id, rx.visit_id, rx.remedy, rx.potency, rx.vehicle, rx.dosage, rx.is_repeat, rx.sort_order
        FROM dbo.prescriptions rx
        INNER JOIN dbo.visits v ON v.id = rx.visit_id
        WHERE v.patient_id = @patientId
        OPTION (LOOP JOIN)
      `),
  ]);

  return hydratePatients(
    [patientRow],
    visitsRes.recordset,
    prescriptionsRes.recordset,
    timeZone
  )[0];
}

export async function createPatient(input: {
  fullName: string;
  relationType: RelationType;
  relativeName: string;
  age: number;
  gender: Gender;
  phone: string;
  locality: string;
  initialFee?: number;
}): Promise<{ patient: Patient; todayCount: number }> {
  const pool = await getPool();
  const timeZone = await getClinicTimezone(pool);
  const now = new Date();
  const todayClinicDate = getClinicDateString(now, timeZone);
  const publicId = `p-${crypto.randomUUID().slice(0, 8)}`;

  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const seqRes = await new sql.Request(tx).query<{ nextNum: number }>(
      'SELECT NEXT VALUE FOR dbo.seq_patient_mrn AS nextNum'
    );
    const mrn = `NK-${seqRes.recordset[0].nextNum}`;

    const insertRes = await new sql.Request(tx)
      .input('publicId', sql.NVarChar(50), publicId)
      .input('mrn', sql.NVarChar(20), mrn)
      .input('fullName', sql.NVarChar(150), input.fullName)
      .input('relationType', sql.NVarChar(10), input.relationType)
      .input('relativeName', sql.NVarChar(150), input.relativeName)
      .input('age', sql.Int, input.age)
      .input('gender', sql.NVarChar(20), input.gender)
      .input('phone', sql.NVarChar(30), input.phone)
      .input('locality', sql.NVarChar(120), input.locality)
      .query<{ id: number }>(`
        INSERT INTO dbo.patients (
          public_id, mrn, full_name, relation_type, relative_name,
          age, gender, phone, locality
        )
        OUTPUT INSERTED.id
        VALUES (
          @publicId, @mrn, @fullName, @relationType, @relativeName,
          @age, @gender, @phone, @locality
        );
      `);

    const dbPatientId = insertRes.recordset[0].id;

    let todayCount: number;
    if (input.initialFee !== undefined) {
      const tokenNo = await allocateNextDailyToken(tx, todayClinicDate);
      const visitPublicId = `v-${crypto.randomUUID().slice(0, 8)}`;
      const feeStatus = input.initialFee > 0 ? 'Paid' : 'Free';

      await new sql.Request(tx)
        .input('publicId', sql.NVarChar(50), visitPublicId)
        .input('patientId', sql.Int, dbPatientId)
        .input('clinicDate', sql.Date, todayClinicDate)
        .input('visitedAt', sql.DateTimeOffset, now)
        .input('tokenNo', sql.Int, tokenNo)
        .input('reaction', sql.NVarChar(30), 'First Visit')
        .input('symptoms', sql.NVarChar(sql.MAX), REGISTRATION_SYMPTOMS)
        .input('fee', sql.Decimal(10, 2), input.initialFee)
        .input('feeStatus', sql.NVarChar(10), feeStatus)
        .query(`
          INSERT INTO dbo.visits (
            public_id, patient_id, clinic_date, visited_at, token_no,
            reaction, symptoms, fee, fee_status
          )
          VALUES (
            @publicId, @patientId, @clinicDate, @visitedAt, @tokenNo,
            @reaction, @symptoms, @fee, @feeStatus
          );
        `);

      todayCount = tokenNo;
    } else {
      const counterRes = await new sql.Request(tx)
        .input('todayDate', sql.Date, todayClinicDate)
        .query<{ last_token_no: number }>(
          'SELECT last_token_no FROM dbo.daily_counters WHERE clinic_date = @todayDate'
        );
      todayCount = counterRes.recordset[0]?.last_token_no ?? 0;
    }

    await tx.commit();
    const patient = await getPatientByPublicId(publicId);
    return { patient, todayCount };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function updatePatient(
  publicId: string,
  input: {
    fullName: string;
    relationType: RelationType;
    relativeName: string;
    age: number;
    gender: Gender;
    phone: string;
    locality: string;
  }
): Promise<Patient> {
  const pool = await getPool();
  const res = await pool
    .request()
    .input('publicId', sql.NVarChar(50), publicId)
    .input('fullName', sql.NVarChar(150), input.fullName)
    .input('relationType', sql.NVarChar(10), input.relationType)
    .input('relativeName', sql.NVarChar(150), input.relativeName)
    .input('age', sql.Int, input.age)
    .input('gender', sql.NVarChar(20), input.gender)
    .input('phone', sql.NVarChar(30), input.phone)
    .input('locality', sql.NVarChar(120), input.locality)
    .query(`
      UPDATE dbo.patients
      SET full_name = @fullName,
          relation_type = @relationType,
          relative_name = @relativeName,
          age = @age,
          gender = @gender,
          phone = @phone,
          locality = @locality,
          updated_at = SYSDATETIMEOFFSET()
      WHERE public_id = @publicId AND archived_at IS NULL;
    `);

  if (res.rowsAffected[0] === 0) {
    throw new ApiError(404, 'Patient not found.');
  }

  return getPatientByPublicId(publicId);
}

export async function archivePatient(publicId: string): Promise<void> {
  const pool = await getPool();
  const res = await pool
    .request()
    .input('publicId', sql.NVarChar(50), publicId)
    .query(`
      UPDATE dbo.patients
      SET archived_at = SYSDATETIMEOFFSET(),
          updated_at = SYSDATETIMEOFFSET()
      WHERE public_id = @publicId AND archived_at IS NULL;
    `);

  if (res.rowsAffected[0] === 0) {
    throw new ApiError(404, 'Patient not found.');
  }
}

export async function saveConsultation(
  patientPublicId: string,
  input: {
    reaction: ReactionType;
    symptoms: string;
    prescriptions: Array<{
      remedy: string;
      potency: string;
      vehicle: DispensingVehicle;
      dosage: string;
      isRepeat?: boolean;
    }>;
    durationDays?: number;
    fee: number;
    feeStatus: FeeStatus;
    idempotencyKey?: string;
  }
): Promise<{ visit: PastVisit; todayCount: number }> {
  const pool = await getPool();
  const timeZone = await getClinicTimezone(pool);
  const now = new Date();
  const clinicDate = getClinicDateString(now, timeZone);

  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    // 1. Verify active patient
    const patientRes = await new sql.Request(tx)
      .input('publicId', sql.NVarChar(50), patientPublicId)
      .query<{ id: number }>(
        'SELECT id FROM dbo.patients WHERE public_id = @publicId AND archived_at IS NULL'
      );

    const patientRow = patientRes.recordset[0];
    if (!patientRow) {
      throw new ApiError(404, 'Patient not found.');
    }

    // 2. Idempotency guard against double-submits (e.g., rapid Ctrl+Enter)
    if (input.idempotencyKey) {
      const existingRes = await new sql.Request(tx)
        .input('idemKey', sql.NVarChar(64), input.idempotencyKey)
        .query<VisitRow>(`
          SELECT id, public_id, patient_id, clinic_date, visited_at, token_no,
                 reaction, symptoms, duration_days, fee, fee_status, edited_at
          FROM dbo.visits
          WHERE idempotency_key = @idemKey
        `);

      if (existingRes.recordset[0]) {
        const existingVisit = existingRes.recordset[0];
        const rxRes = await new sql.Request(tx)
          .input('visitId', sql.Int, existingVisit.id)
          .query<PrescriptionRow>(
            'SELECT public_id, visit_id, remedy, potency, vehicle, dosage, is_repeat FROM dbo.prescriptions WHERE visit_id = @visitId ORDER BY sort_order ASC'
          );
        const counterRes = await new sql.Request(tx)
          .input('clinicDate', sql.Date, clinicDate)
          .query<{ last_token_no: number }>(
            'SELECT last_token_no FROM dbo.daily_counters WHERE clinic_date = @clinicDate'
          );

        await tx.commit();
        return {
          visit: {
            id: existingVisit.public_id,
            patientId: patientPublicId,
            clinicDate: toIsoDateOnly(existingVisit.clinic_date),
            date: formatClinicDisplayDate(toIsoDateOnly(existingVisit.clinic_date), timeZone),
            tokenNo: existingVisit.token_no,
            reaction: existingVisit.reaction,
            symptoms: existingVisit.symptoms,
            prescriptions: rxRes.recordset.map((r) => ({
              id: r.public_id,
              remedy: r.remedy,
              potency: r.potency,
              vehicle: r.vehicle,
              dosage: r.dosage,
              isRepeat: Boolean(r.is_repeat),
            })),
            durationDays: existingVisit.duration_days ?? undefined,
            fee: Number(existingVisit.fee),
            feeStatus: existingVisit.fee_status,
          },
          todayCount: counterRes.recordset[0]?.last_token_no ?? existingVisit.token_no,
        };
      }
    }

    // 3. A patient registered today already has a visit with a token and fee.
    // Complete that one so the token and fee are not counted twice.
    const openVisitRes = await new sql.Request(tx)
      .input('patientId', sql.Int, patientRow.id)
      .input('clinicDate', sql.Date, clinicDate)
      .input('registrationSymptoms', sql.NVarChar(100), REGISTRATION_SYMPTOMS)
      .query<{ id: number; public_id: string; token_no: number }>(`
        SELECT TOP 1 v.id, v.public_id, v.token_no
        FROM dbo.visits v WITH (UPDLOCK, HOLDLOCK)
        WHERE v.patient_id = @patientId
          AND v.clinic_date = @clinicDate
          AND v.symptoms = @registrationSymptoms
          AND v.duration_days IS NULL
          AND NOT EXISTS (SELECT 1 FROM dbo.prescriptions rx WHERE rx.visit_id = v.id)
        ORDER BY v.id DESC
      `);
    const openVisit = openVisitRes.recordset[0];

    const tokenNo = openVisit
      ? openVisit.token_no
      : await allocateNextDailyToken(tx, clinicDate);
    const visitPublicId =
      openVisit?.public_id ?? `v-${crypto.randomUUID().slice(0, 8)}`;

    // 4. Complete the registration visit, or insert a new one
    const visitRequest = new sql.Request(tx)
      .input('visitedAt', sql.DateTimeOffset, now)
      .input('reaction', sql.NVarChar(30), input.reaction)
      .input('symptoms', sql.NVarChar(sql.MAX), input.symptoms)
      .input('durationDays', sql.Int, input.durationDays ?? null)
      .input('fee', sql.Decimal(10, 2), input.fee)
      .input('feeStatus', sql.NVarChar(10), input.feeStatus)
      .input('idemKey', sql.NVarChar(64), input.idempotencyKey ?? null);

    let dbVisitId: number;
    if (openVisit) {
      await visitRequest.input('visitId', sql.Int, openVisit.id).query(`
        UPDATE dbo.visits
        SET visited_at = @visitedAt,
            reaction = @reaction,
            symptoms = @symptoms,
            duration_days = @durationDays,
            fee = @fee,
            fee_status = @feeStatus,
            idempotency_key = @idemKey
        WHERE id = @visitId;
      `);
      dbVisitId = openVisit.id;
    } else {
      const visitInsertRes = await visitRequest
        .input('publicId', sql.NVarChar(50), visitPublicId)
        .input('patientId', sql.Int, patientRow.id)
        .input('clinicDate', sql.Date, clinicDate)
        .input('tokenNo', sql.Int, tokenNo)
        .query<{ id: number }>(`
          INSERT INTO dbo.visits (
            public_id, patient_id, clinic_date, visited_at, token_no,
            reaction, symptoms, duration_days, fee, fee_status, idempotency_key
          )
          OUTPUT INSERTED.id
          VALUES (
            @publicId, @patientId, @clinicDate, @visitedAt, @tokenNo,
            @reaction, @symptoms, @durationDays, @fee, @feeStatus, @idemKey
          );
        `);
      dbVisitId = visitInsertRes.recordset[0].id;
    }

    // 5. Insert prescriptions
    const insertedRx: PrescriptionItem[] = [];
    for (let i = 0; i < input.prescriptions.length; i++) {
      const rx = input.prescriptions[i];
      const rxPublicId = `rx-${crypto.randomUUID().slice(0, 8)}`;
      await new sql.Request(tx)
        .input('publicId', sql.NVarChar(50), rxPublicId)
        .input('visitId', sql.Int, dbVisitId)
        .input('remedy', sql.NVarChar(150), rx.remedy)
        .input('potency', sql.NVarChar(50), rx.potency)
        .input('vehicle', sql.NVarChar(50), rx.vehicle)
        .input('dosage', sql.NVarChar(250), rx.dosage)
        .input('isRepeat', sql.Bit, rx.isRepeat ? 1 : 0)
        .input('sortOrder', sql.Int, i)
        .query(`
          INSERT INTO dbo.prescriptions (
            public_id, visit_id, remedy, remedy_id, potency, vehicle, dosage, is_repeat, sort_order
          )
          VALUES (
            @publicId, @visitId, @remedy, ${REMEDY_ID_FOR_NAME}, @potency, @vehicle, @dosage, @isRepeat, @sortOrder
          );
        `);

      insertedRx.push({
        id: rxPublicId,
        remedy: rx.remedy,
        potency: rx.potency,
        vehicle: rx.vehicle,
        dosage: rx.dosage,
        isRepeat: Boolean(rx.isRepeat),
      });
    }

    await new sql.Request(tx)
      .input('patientId', sql.Int, patientRow.id)
      .query('UPDATE dbo.patients SET updated_at = SYSDATETIMEOFFSET() WHERE id = @patientId');

    // Completing an earlier token must not lower the day's counter on screen.
    const counterRes = await new sql.Request(tx)
      .input('clinicDate', sql.Date, clinicDate)
      .query<{ last_token_no: number }>(
        'SELECT last_token_no FROM dbo.daily_counters WHERE clinic_date = @clinicDate'
      );

    await tx.commit();

    return {
      visit: {
        id: visitPublicId,
        patientId: patientPublicId,
        clinicDate,
        date: formatClinicDisplayDate(clinicDate, timeZone),
        tokenNo,
        reaction: input.reaction,
        symptoms: input.symptoms,
        prescriptions: insertedRx,
        durationDays: input.durationDays,
        fee: Number(input.fee),
        feeStatus: input.feeStatus,
      },
      todayCount: counterRes.recordset[0]?.last_token_no ?? tokenNo,
    };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}

export async function settlePatientDues(patientPublicId: string): Promise<{
  settledCount: number;
  patient: Patient;
}> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();

  try {
    const patientRes = await new sql.Request(tx)
      .input('publicId', sql.NVarChar(50), patientPublicId)
      .query<{ id: number }>(
        'SELECT id FROM dbo.patients WHERE public_id = @publicId AND archived_at IS NULL'
      );

    const patientRow = patientRes.recordset[0];
    if (!patientRow) {
      throw new ApiError(404, 'Patient not found.');
    }

    const updateRes = await new sql.Request(tx)
      .input('patientId', sql.Int, patientRow.id)
      .query(`
        UPDATE dbo.visits WITH (HOLDLOCK)
        SET fee_status = 'Paid',
            edited_at = SYSDATETIMEOFFSET()
        WHERE patient_id = @patientId AND fee_status = 'Due';
      `);

    const settledCount = updateRes.rowsAffected[0] ?? 0;
    await tx.commit();

    // Return the canonical patient so the client never has to guess derived
    // values or a server-generated editedAt timestamp.
    const patient = await getPatientByPublicId(patientPublicId);
    return { settledCount, patient };
  } catch (err) {
    await tx.rollback();
    throw err;
  }
}
