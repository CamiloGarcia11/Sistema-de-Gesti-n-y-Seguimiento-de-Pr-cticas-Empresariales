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

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const params = new URL(req.url).searchParams;
    const items = await getUniversityRepresentativeService().list(
      {
        includeInactive: params.get('includeInactive') === 'true',
        search: params.get('search') || undefined,
      },
      actor
    );
    return NextResponse.json(
      { success: true, data: { items, total: items.length }, timestamp: new Date().toISOString() },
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
    console.error('[GET /api/v1/representantes-ufps] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'No fue posible consultar el catálogo de representantes UFPS.' },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const body = (await req.json().catch(() => ({}))) as UniversityRepresentativeInputDTO;
    const created = await getUniversityRepresentativeService().create(body, actor);
    return NextResponse.json(
      {
        success: true,
        message: 'Representante UFPS registrado en el catálogo histórico.',
        data: created,
        timestamp: new Date().toISOString(),
      },
      { status: 201 }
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
    console.error('[POST /api/v1/representantes-ufps] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'No fue posible registrar el representante UFPS.' },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
