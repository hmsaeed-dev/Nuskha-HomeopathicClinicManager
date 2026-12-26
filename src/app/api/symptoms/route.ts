import { NextRequest, connection } from 'next/server';
import { ApiError, handleApiError, jsonNoStore } from '@/lib/api/response';
import { listChapters, listSymptoms, searchSymptoms } from '@/services/medicine.service';

/** `?q=` searches, `?parent=` or `?chapter=` lists, and neither lists chapters. */
export async function GET(request: NextRequest) {
  await connection();
  try {
    const params = request.nextUrl.searchParams;
    const query = params.get('q');
    if (query !== null) return jsonNoStore(await searchSymptoms(query));

    const parent = params.get('parent');
    if (parent !== null) {
      const parentId = Number(parent);
      if (!Number.isInteger(parentId)) throw new ApiError(400, 'Invalid symptom.');
      return jsonNoStore(await listSymptoms({ parentId }));
    }

    const chapter = params.get('chapter');
    return jsonNoStore(chapter ? await listSymptoms({ chapter }) : await listChapters());
  } catch (error) {
    return handleApiError('GET /api/symptoms', error);
  }
}
