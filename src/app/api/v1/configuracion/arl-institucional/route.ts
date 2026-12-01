export const dynamic = 'force-dynamic';

// ==============================================================================
// SIGETRAP - Controlador de Parametrización Institucional de ARL (HU17)
// Endpoints:
//   - GET /api/v1/configuracion/arl-institucional (Consulta póliza activa UFPS)
//   - PUT /api/v1/configuracion/arl-institucional (Actualiza póliza maestra - Solo ADMIN)
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  getInstitutionalArlService,
  InstitutionalArlError,
} from '@/server/services/institutional-arl.service';
import { ApiResponse } from '@/types';

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const service = getInstitutionalArlService();
    const data = await service.getConfiguration(actor);

    return NextResponse.json(
      {
        success: true,
        data,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    if (error instanceof InstitutionalArlError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            details: error.field ? { field: error.field } : undefined,
          },
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode }
      );
    }

    console.error('[API_GET_ARL_INSTITUCIONAL_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error al consultar la configuración institucional de ARL',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const body = await req.json().catch(() => ({}));
    const service = getInstitutionalArlService();
    const data = await service.updateConfiguration(body, actor);

    return NextResponse.json(
      {
        success: true,
        message: 'Configuración institucional de ARL actualizada exitosamente. Aplicará a las nuevas prácticas formalizadas en adelante.',
        data,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    if (error instanceof InstitutionalArlError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            details: error.field ? { field: error.field } : undefined,
          },
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode }
      );
    }

    console.error('[API_PUT_ARL_INSTITUCIONAL_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error interno al actualizar la configuración institucional de ARL',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
