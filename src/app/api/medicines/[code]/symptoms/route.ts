import { NextRequest, connection } from 'next/server';
import { handleApiError, jsonNoStore } from '@/lib/api/response';
import { getStrongestSymptoms } from '@/services/medicine.service';

export async function GET(_request: NextRequest, context: { params: Promise<{ code: string }> }) {
  await connection();
  try {
    const { code } = await context.params;
    return jsonNoStore(await getStrongestSymptoms(code));
  } catch (error) {
    return handleApiError('GET /api/medicines/[code]/symptoms', error);
  }
}
