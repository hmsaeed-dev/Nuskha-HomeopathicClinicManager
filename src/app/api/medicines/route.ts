import { NextRequest, connection } from 'next/server';
import { handleApiError, jsonNoStore } from '@/lib/api/response';
import { prepareBooks } from '@/services/books';
import { listMedicines, searchMedicineText } from '@/services/medicine.service';

/** `?q=` searches Boericke's text; without it, every medicine is listed. */
export async function GET(request: NextRequest) {
  await connection();
  try {
    const query = request.nextUrl.searchParams.get('q');
    if (query !== null) return jsonNoStore(await searchMedicineText(query));
    const medicines = await listMedicines();
    prepareBooks();
    return jsonNoStore(medicines);
  } catch (error) {
    return handleApiError('GET /api/medicines', error);
  }
}
