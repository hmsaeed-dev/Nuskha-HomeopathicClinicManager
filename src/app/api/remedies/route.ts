import { connection } from 'next/server';
import { handleApiError, jsonNoStore } from '@/lib/api/response';
import { listRemedies } from '@/services/remedy.service';

export async function GET() {
  await connection();
  try {
    return jsonNoStore({ remedies: await listRemedies() }, 200);
  } catch (error) {
    return handleApiError('GET /api/remedies', error);
  }
}
