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
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'No fue posible actualizar la plantilla oficial.' },
      timestamp: new Date().toISOString(),
    },
    { status: 500 }
  );
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    documentTemplateService.assertCanManage(actor);
    const { id } = await params;
    const formData = await req.formData().catch(() => {
      throw new DocumentTemplateError('La solicitud multipart no es válida.', 'INVALID_MULTIPART_BODY', 400);
    });
    const file = formData.get('file');
    const isReplacement = file instanceof File && file.size > 0;
    const data = await documentTemplateService.update(id, formData, actor);
    return NextResponse.json(
      {
        success: true,
        message: isReplacement
          ? 'Nueva versión publicada; la anterior quedó archivada.'
          : 'Metadatos actualizados; el histórico de versiones se conserva.',
        data,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    return errorResponse(error, 'PUT /api/v1/plantillas/[id]');
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse<ApiResponse>> {
  try {
    const actor = getAuthenticatedUser(req);
    const { id } = await params;
    const data = await documentTemplateService.deactivate(id, actor);
    return NextResponse.json(
      {
        success: true,
        message: 'Formato deshabilitado lógicamente; su registro histórico se conserva.',
        data,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch (error: unknown) {
    return errorResponse(error, 'DELETE /api/v1/plantillas/[id]');
  }
}
