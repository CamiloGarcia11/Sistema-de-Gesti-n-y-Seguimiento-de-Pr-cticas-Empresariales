export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  getUniversityRepresentativeService,
  UniversityRepresentativeError,
} from '@/server/services/university-representative.service';
import { ApiResponse, UniversityRepresentativeInputDTO } from '@/types';

function isUniqueConflict(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: unknown }).code === 'P2002'
  );
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const { id } = await params;
    const body = (await req.json().catch(() => ({}))) as Partial<UniversityRepresentativeInputDTO>;
    const updated = await getUniversityRepresentativeService().update(id, body, actor);
    return NextResponse.json(
      {
        success: true,
        message: 'Representante UFPS actualizado; los convenios existentes conservan su snapshot histórico.',
        data: updated,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    if (error instanceof UniversityRepresentativeError) {
      return NextResponse.json(
        {
          success: false,
          error: { code: error.code, message: error.message, details: error.field ? { field: error.field } : undefined },
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode }
      );
    }
    if (isUniqueConflict(error)) {
      return NextResponse.json(
        {
          success: false,
          error: { code: 'PRIMARY_REPRESENTATIVE_CONFLICT', message: 'Ya existe otro representante principal activo.' },
          timestamp: new Date().toISOString(),
        },
        { status: 409 }
      );
    }
    console.error('[PATCH /api/v1/representantes-ufps/[id]] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'No fue posible actualizar el representante UFPS.' },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
