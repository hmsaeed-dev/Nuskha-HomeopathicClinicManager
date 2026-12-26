import { connection } from 'next/server';
import { handleApiError, jsonNoStore } from '@/lib/api/response';
import { listMedicines } from '@/services/medicine.service';

export async function GET() {
  await connection();
  try {
    return jsonNoStore(await listMedicines());
  } catch (error) {
    return handleApiError('GET /api/medicines', error);
  }
}
