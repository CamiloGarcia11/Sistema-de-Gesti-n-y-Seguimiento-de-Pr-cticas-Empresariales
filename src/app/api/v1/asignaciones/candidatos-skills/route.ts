export const dynamic = 'force-dynamic';

// ==============================================================================
// SIGETRAP - Endpoint de Consulta de Candidatos y Perfiles de Skills (HU22)
// GET /api/v1/asignaciones/candidatos-skills
// Criterio 1: Visualización diferenciada de Hard Skills y Soft Skills
// RN02: Solo estudiantes elegibles sin empresa activa (por defecto)
// RN03: Indicador "Perfil por completar" si faltan hard/soft skills
// ==============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  getVisualAssignmentService,
  VisualAssignmentError,
} from '@/server/services/visual-assignment.service';
import { ApiResponse, VisualAssignmentCandidatesResponseDTO } from '@/types';

export async function GET(
  req: NextRequest
): Promise<NextResponse<ApiResponse<VisualAssignmentCandidatesResponseDTO>>> {
  try {
    const actor = getAuthenticatedUser(req);
    if (!actor) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message:
              'Debe iniciar sesión como Directora de Programa o miembro del Comité de Prácticas para consultar los candidatos elegibles.',
          },
          timestamp: new Date().toISOString(),
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || undefined;
    const technicalSkill =
      searchParams.get('technicalSkill') || searchParams.get('hardSkill') || undefined;
    const softSkill = searchParams.get('softSkill') || undefined;
    const profileStatus = searchParams.get('profileStatus') || undefined;
    const minAvgRaw = searchParams.get('minAverage');
    const minAverage =
      minAvgRaw !== null && minAvgRaw.trim() !== '' && !isNaN(Number(minAvgRaw))
        ? Number(minAvgRaw)
        : undefined;
    const includeAssigned = searchParams.get('includeAssigned') === 'true';

    const service = getVisualAssignmentService();
    const result = await service.getCandidatesWithSkills(
      {
        search,
        technicalSkill,
        softSkill,
        profileStatus,
        minAverage,
        includeAssigned,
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

    console.error('[API_GET_CANDIDATOS_SKILLS_ERROR]:', error);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Error interno al consultar los estudiantes elegibles y sus perfiles de skills.',
        },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
