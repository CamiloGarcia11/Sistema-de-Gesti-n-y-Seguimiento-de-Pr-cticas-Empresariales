export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  DocumentTemplateError,
  documentTemplateService,
} from '@/server/services/document-template.service';
import { ApiResponse } from '@/types';

function errorResponse(error: unknown, operation: string): NextResponse<ApiResponse> {
  if (error instanceof DocumentTemplateError) {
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
  console.error(`[${operation}] Error:`, error);
  return NextResponse.json(
    {
      success: false,
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'No fue posible procesar el repositorio de formatos.' },
      timestamp: new Date().toISOString(),
    },
    { status: 500 }
  );
}

export async function GET(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const params = new URL(req.url).searchParams;
    const items = await documentTemplateService.list(
      {
        category: params.get('category') || undefined,
        stage: params.get('stage') || undefined,
        includeInactive: params.get('includeInactive') === 'true',
      },
      actor
    );
    return NextResponse.json(
      {
        success: true,
        data: { items, total: items.length },
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    return errorResponse(error, 'GET /api/v1/plantillas');
  }
}

export async function POST(req: NextRequest): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    documentTemplateService.assertCanManage(actor);
    const formData = await req.formData().catch(() => {
      throw new DocumentTemplateError('La solicitud multipart no es válida.', 'INVALID_MULTIPART_BODY', 400);
    });
    const data = await documentTemplateService.create(formData, actor);
    return NextResponse.json(
      {
        success: true,
        message: 'Formato oficial publicado y disponible según los permisos configurados.',
        data,
        timestamp: new Date().toISOString(),
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return errorResponse(error, 'POST /api/v1/plantillas');
  }
}
