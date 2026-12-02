export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';
import {
  DocumentTemplateError,
  documentTemplateService,
} from '@/server/services/document-template.service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
): Promise<NextResponse> {
  try {
    const actor = getAuthenticatedUser(req);
    const { id } = await params;
    const file = await documentTemplateService.download(id, actor);
    const asciiName = file.originalName.replace(/[^A-Za-z0-9._-]/g, '_') || 'formato';
    const encodedName = encodeURIComponent(file.originalName).replace(/['()*]/g, (character) =>
      `%${character.charCodeAt(0).toString(16).toUpperCase()}`
    );
    return new NextResponse(Buffer.from(file.content), {
      status: 200,
      headers: {
        'Content-Type': file.mimeType,
        'Content-Disposition': `attachment; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
        'Content-Length': String(file.content.byteLength),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error: unknown) {
    if (error instanceof DocumentTemplateError) {
      return NextResponse.json(
        {
          success: false,
          error: { code: error.code, message: error.message },
          timestamp: new Date().toISOString(),
        },
        { status: error.statusCode }
      );
    }
    console.error('[GET /api/v1/plantillas/[id]/download] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: { code: 'INTERNAL_SERVER_ERROR', message: 'No fue posible descargar el formato oficial.' },
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
