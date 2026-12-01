export const dynamic = 'force-dynamic';

// ==============================================================================
// SIGETRAP - Controlador de Sincronización de Directorio Docente UFPS (HU23)
// Endpoint:
//   - POST /api/v1/integracion/ufps/sincronizar-docentes
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  getUfpsIntegrationService,
  UfpsIntegrationError,
} from '@/server/services/ufps-integration.service';
import { ApiResponse } from '@/types';

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const body = await req.json().catch(() => ({}));
    const service = getUfpsIntegrationService();

    const result = await service.syncTeachers({
      program: body.program || body.programa,
      deactivateMissing: Boolean(body.deactivateMissing),
      triggerMode: 'MANUAL',
      actor,
      teachersOverride: Array.isArray(body.teachers) ? body.teachers : undefined,
    });

    return NextResponse.json(
      {
        success: true,
        message: result.message,
        data: result,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    if (error instanceof UfpsIntegrationError) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            details: error.details,
          },
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode }
      );
    }

    console.error('[API_POST_UFPS_SYNC_TEACHERS_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error interno al sincronizar docentes con el servidor UFPS',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
