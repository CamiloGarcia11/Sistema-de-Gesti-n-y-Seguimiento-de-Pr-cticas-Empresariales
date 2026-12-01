export const dynamic = 'force-dynamic';

// ==============================================================================
// SIGETRAP - Controlador de Estado y Monitoreo de Integración UFPS (HU23)
// Endpoint:
//   - GET /api/v1/integracion/ufps/estado
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  getUfpsIntegrationService,
  UfpsIntegrationError,
} from '@/server/services/ufps-integration.service';
import { ApiResponse } from '@/types';

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const checkConnection = req.nextUrl.searchParams.get('checkConnection') === 'true';
    const service = getUfpsIntegrationService();

    const status = await service.getStatus(actor, { checkConnection });

    return NextResponse.json(
      {
        success: true,
        data: status,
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

    console.error('[API_GET_UFPS_STATUS_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error al consultar el estado de integración con el servidor UFPS',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
