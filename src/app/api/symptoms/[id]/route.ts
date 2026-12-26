import { NextRequest, connection } from 'next/server';
import { ApiError, handleApiError, jsonNoStore } from '@/lib/api/response';
import { getSymptom } from '@/services/medicine.service';

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  await connection();
  try {
    const id = Number((await context.params).id);
    if (!Number.isInteger(id)) throw new ApiError(400, 'Invalid symptom.');
    return jsonNoStore(await getSymptom(id));
  } catch (error) {
    return handleApiError('GET /api/symptoms/[id]', error);
  }
}
