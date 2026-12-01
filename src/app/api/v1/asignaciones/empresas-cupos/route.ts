export const dynamic = 'force-dynamic';

// ==============================================================================
// SIGETRAP - Endpoint de Consulta de Empresas y Cupos Activos (HU22)
// GET /api/v1/asignaciones/empresas-cupos
// Retorna cada empresa receptora con su contador estricto de plazas ocupadas (X / 3)
// y el listado de practicantes actualmente activos en la misma (RN01).
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  getVisualAssignmentService,
  VisualAssignmentError,
} from '@/server/services/visual-assignment.service';
import { ApiResponse, CompanyQuotasResponseDTO } from '@/types';

export async function GET(
  req: NextRequest
): Promise<NextResponse<ApiResponse<CompanyQuotasResponseDTO>>> {
  try {
    const actor = getAuthenticatedUser(req);
    if (!actor) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message:
              'Debe iniciar sesión como Directora de Programa o miembro del Comité de Prácticas para consultar los cupos empresariales.',
          },
          timestamp: new Date().toISOString(),
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || undefined;
    const onlyAvailable = searchParams.get('onlyAvailable') === 'true';
    const onlyWithActiveAgreement = searchParams.get('onlyWithActiveAgreement') === 'true';

    const service = getVisualAssignmentService();
    const result = await service.getCompaniesWithQuotas(
      {
        search,
        onlyAvailable,
        onlyWithActiveAgreement,
      },
      actor
    );

    return NextResponse.json(
      {
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    if (error instanceof VisualAssignmentError) {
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

    console.error('[API_GET_EMPRESAS_CUPOS_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error interno al consultar los cupos de las empresas receptoras.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
