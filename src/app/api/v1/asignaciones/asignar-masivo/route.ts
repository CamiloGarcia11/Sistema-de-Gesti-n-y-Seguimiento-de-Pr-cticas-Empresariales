export const dynamic = 'force-dynamic';

// ==============================================================================
// SIGETRAP - Endpoint Transaccional de Asignación Masiva de Practicantes (HU22)
// POST /api/v1/asignaciones/asignar-masivo
// Criterio 2: Asignación interactiva hacia empresa seleccionada
// Criterio 3 & RN01: Bloqueo estricto si se supera el cupo máximo de 3 practicantes
// Criterio 4: Formalización grupal en una única operación atómica
// RN02: Garantiza unicidad del estudiante por periodo académico
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  getVisualAssignmentService,
  VisualAssignmentError,
} from '@/server/services/visual-assignment.service';
import { ApiResponse, BulkVisualAssignmentResultDTO } from '@/types';

export async function POST(
  req: NextRequest
): Promise<NextResponse<ApiResponse<BulkVisualAssignmentResultDTO>>> {
  try {
    const actor = getAuthenticatedUser(req);
    if (!actor) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message:
              'Debe iniciar sesión como Directora de Programa o Administrador para confirmar asignaciones masivas.',
          },
          timestamp: new Date().toISOString(),
        },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const service = getVisualAssignmentService();
    const result = await service.assignStudentsBulk(body, actor);

    return NextResponse.json(
      {
        success: true,
        message: result.message,
        data: result,
        timestamp: new Date().toISOString(),
      },
      { status: 201 }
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

    console.error('[API_POST_ASIGNAR_MASIVO_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error interno al procesar la asignación masiva de practicantes.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
