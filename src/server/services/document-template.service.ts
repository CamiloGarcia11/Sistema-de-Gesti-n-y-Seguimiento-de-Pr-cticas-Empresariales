import crypto from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import path from 'path';
import prisma from '@/lib/prisma';
import { DocumentTemplateDTO, PracticeStage, Role } from '@/types';

const MAX_FILE_SIZE = 15 * 1024 * 1024;
const ROLE_VALUES: Role[] = [
  'DIRECTOR_PROGRAMA',
  'ESTUDIANTE',
  'DOCENTE_PRACTICA',
  'TUTOR_EMPRESARIAL',
  'ADMIN',
];
const STAGE_VALUES: PracticeStage[] = ['INICIO', 'SEGUIMIENTO', 'CIERRE', 'GENERAL'];
const FILE_TYPES: Record<string, { mimeType: string; signature: (buffer: Buffer) => boolean }> = {
  '.pdf': {
    mimeType: 'application/pdf',
    signature: (buffer) => buffer.subarray(0, 5).toString('ascii') === '%PDF-',
  },
  '.doc': {
    mimeType: 'application/msword',
    signature: (buffer) => buffer.subarray(0, 8).toString('hex') === 'd0cf11e0a1b11ae1',
  },
  '.docx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    signature: (buffer) => buffer.subarray(0, 4).toString('hex') === '504b0304',
  },
  '.xlsx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    signature: (buffer) => buffer.subarray(0, 4).toString('hex') === '504b0304',
  },
};

type Actor = { id: string; role: Role } | null;
type TemplateMetadata = {
  code: string;
  title: string;
  description: string | null;
  category: string;
  stage: PracticeStage;
  version: string;
  allowedRoles: Role[];
  isPublic: boolean;
};
type SavedFile = {
  storagePath: string;
  storageProvider: 'LOCAL' | 'SUPABASE';
  originalName: string;
  fileSize: number;
  mimeType: string;
};

export class DocumentTemplateError extends Error {
  constructor(
    message: string,
    public readonly code: string = 'DOCUMENT_TEMPLATE_ERROR',
    public readonly statusCode: number = 422,
    public readonly field?: string
  ) {
    super(message);
    this.name = 'DocumentTemplateError';
  }
}

function assertAdmin(actor: Actor): void {
  if (!actor) {
    throw new DocumentTemplateError('Debe iniciar sesión para administrar plantillas.', 'UNAUTHORIZED', 401);
  }
  if (actor.role !== 'ADMIN') {
    throw new DocumentTemplateError('Solo un Administrador puede administrar formatos oficiales.', 'FORBIDDEN', 403);
  }
}

function canAccess(template: { isPublic: boolean; allowedRoles: Role[] }, actor: Actor): boolean {
  return template.isPublic || Boolean(actor && (actor.role === 'ADMIN' || template.allowedRoles.includes(actor.role)));
}

function mapTemplate(record: {
  id: string;
  code: string;
  title: string;
  description: string | null;
  category: string;
  stage: string;
  version: string;
  fileSize: number;
  mimeType: string;
  originalName: string;
  allowedRoles: Role[];
  isPublic: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}): DocumentTemplateDTO {
  return {
    id: record.id,
    code: record.code,
    title: record.title,
    description: record.description,
    category: record.category,
    stage: record.stage as PracticeStage,
    version: record.version,
    fileUrl: `/api/v1/plantillas/${record.id}/download`,
    fileSize: record.fileSize,
    mimeType: record.mimeType,
    originalName: record.originalName,
    allowedRoles: record.allowedRoles,
    isPublic: record.isPublic,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function readFormText(form: FormData, key: string, fallback?: string): string {
  const value = form.get(key);
  if (value === null && fallback !== undefined) return fallback;
  if (typeof value !== 'string') {
    throw new DocumentTemplateError(`El campo '${key}' es obligatorio.`, 'REQUIRED_FIELD', 422, key);
  }
  return value.trim();
}

function parseMetadata(form: FormData, fallback?: TemplateMetadata): TemplateMetadata {
  const code = readFormText(form, 'code', fallback?.code).toUpperCase();
  const title = readFormText(form, 'title', fallback?.title);
  const category = readFormText(form, 'category', fallback?.category);
  const description = readFormText(form, 'description', fallback?.description || '');
  const stage = readFormText(form, 'stage', fallback?.stage || 'GENERAL');
  const version = readFormText(form, 'version', fallback?.version);
  const rolesText = readFormText(
    form,
    'allowedRoles',
    JSON.stringify(fallback?.allowedRoles || [])
  );
  const publicText = readFormText(form, 'isPublic', String(fallback?.isPublic || false));

  if (!/^[A-Z0-9][A-Z0-9._-]{0,59}$/.test(code)) {
    throw new DocumentTemplateError('El código institucional solo admite letras, números, punto, guion y guion bajo.', 'INVALID_CODE', 422, 'code');
  }
  if (!title || title.length > 200) {
    throw new DocumentTemplateError('El nombre es obligatorio y no puede superar 200 caracteres.', 'INVALID_TITLE', 422, 'title');
  }
  if (!category || category.length > 100) {
    throw new DocumentTemplateError('La categoría es obligatoria y no puede superar 100 caracteres.', 'INVALID_CATEGORY', 422, 'category');
  }
  if (description.length > 2000) {
    throw new DocumentTemplateError('La descripción no puede superar 2000 caracteres.', 'INVALID_DESCRIPTION', 422, 'description');
  }
  if (!STAGE_VALUES.includes(stage as PracticeStage)) {
    throw new DocumentTemplateError('La etapa seleccionada no es válida.', 'INVALID_STAGE', 422, 'stage');
  }
  if (!/^v?\d+(?:\.\d+)*$/i.test(version) || version.length > 30) {
    throw new DocumentTemplateError('La versión debe tener formato numérico, por ejemplo 1.0 o v2.0.', 'INVALID_VERSION', 422, 'version');
  }

  let allowedRoles: unknown;
  try {
    allowedRoles = JSON.parse(rolesText);
  } catch {
    throw new DocumentTemplateError('La lista de roles autorizados no es válida.', 'INVALID_ROLES', 422, 'allowedRoles');
  }
  if (
    !Array.isArray(allowedRoles) ||
    allowedRoles.some((role) => typeof role !== 'string' || !ROLE_VALUES.includes(role as Role))
  ) {
    throw new DocumentTemplateError('Incluya únicamente roles válidos del sistema.', 'INVALID_ROLES', 422, 'allowedRoles');
  }
  if (publicText !== 'true' && publicText !== 'false') {
    throw new DocumentTemplateError('La visibilidad pública debe ser verdadera o falsa.', 'INVALID_VISIBILITY', 422, 'isPublic');
  }

  return {
    code,
    title,
    description: description || null,
    category,
    stage: stage as PracticeStage,
    version,
    allowedRoles: Array.from(new Set(allowedRoles as Role[])),
    isPublic: publicText === 'true',
  };
}

function compareVersions(left: string, right: string): number {
  const parts = (value: string) => value.replace(/^v/i, '').split('.').map(Number);
  const a = parts(left);
  const b = parts(right);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] || 0) - (b[index] || 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

async function getFileData(
  file: File
): Promise<{ buffer: Buffer; mimeType: string; extension: string }> {
  if (file.size < 1) {
    throw new DocumentTemplateError('El archivo está vacío.', 'EMPTY_FILE', 400, 'file');
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new DocumentTemplateError('El tamaño máximo permitido por archivo es 15 MB.', 'FILE_TOO_LARGE', 413, 'file');
  }

  const extension = path.extname(file.name).toLowerCase();
  const type = FILE_TYPES[extension];
  if (!type) {
    throw new DocumentTemplateError('Solo se permiten archivos PDF, DOC, DOCX o XLSX.', 'INVALID_FILE_TYPE', 422, 'file');
  }
  if (file.type && file.type !== type.mimeType) {
    throw new DocumentTemplateError('La extensión y el tipo MIME del archivo no coinciden.', 'INVALID_MIME_TYPE', 422, 'file');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!type.signature(buffer)) {
    throw new DocumentTemplateError('El contenido del archivo no corresponde a su extensión.', 'INVALID_FILE_CONTENT', 422, 'file');
  }
  return { buffer, mimeType: type.mimeType, extension };
}

function supabaseObjectUrl(baseUrl: string, bucket: string, objectPath: string): string {
  const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');
  return `${baseUrl.replace(/\/$/, '')}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;
}

async function saveFile(file: File): Promise<SavedFile> {
  const { buffer, mimeType, extension } = await getFileData(file);
  const objectName = `${crypto.randomUUID()}${extension}`;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET_DOCS || 'sigetrap-expedientes';

  if (supabaseUrl && serviceKey) {
    const storagePath = `plantillas/${objectName}`;
    const response = await fetch(supabaseObjectUrl(supabaseUrl, bucket, storagePath), {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': mimeType,
        'x-upsert': 'false',
      },
      body: new Uint8Array(buffer),
    });
    if (!response.ok) {
      throw new DocumentTemplateError('No fue posible guardar el archivo en el almacenamiento privado.', 'STORAGE_UPLOAD_FAILED', 502);
    }
    return {
      storagePath,
      storageProvider: 'SUPABASE',
      originalName: path.basename(file.name).slice(0, 255),
      fileSize: file.size,
      mimeType,
    };
  }

  const storagePath = objectName;
  const storageRoot = path.join(process.cwd(), '.storage', 'document-templates');
  await mkdir(storageRoot, { recursive: true });
  await writeFile(path.join(storageRoot, storagePath), buffer, { flag: 'wx' });
  return {
    storagePath,
    storageProvider: 'LOCAL',
    originalName: path.basename(file.name).slice(0, 255),
    fileSize: file.size,
    mimeType,
  };
}

async function removeStoredFile(file: SavedFile): Promise<void> {
  if (file.storageProvider === 'LOCAL') {
    const localPath = path.resolve(process.cwd(), '.storage', 'document-templates', file.storagePath);
    const root = path.resolve(process.cwd(), '.storage', 'document-templates') + path.sep;
    if (!localPath.startsWith(root)) {
      throw new Error('Rejected unsafe local template storage path during cleanup.');
    }
    await unlink(localPath);
    return;
  }
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new Error('Supabase credentials are unavailable while cleaning up the uploaded template.');
  }
  const bucket = process.env.SUPABASE_STORAGE_BUCKET_DOCS || 'sigetrap-expedientes';
  const response = await fetch(
    supabaseObjectUrl(supabaseUrl, bucket, file.storagePath),
    { method: 'DELETE', headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } }
  );
  if (!response.ok) throw new Error(`Supabase cleanup failed with status ${response.status}.`);
}

async function readStoredFile(record: {
  storagePath: string;
  storageProvider: string;
}): Promise<Uint8Array> {
  if (record.storageProvider === 'LOCAL') {
    const root = path.resolve(process.cwd(), '.storage', 'document-templates');
    const localPath = path.resolve(root, record.storagePath);
    if (!localPath.startsWith(root + path.sep)) {
      throw new DocumentTemplateError('La ruta almacenada del formato no es válida.', 'INVALID_STORAGE_PATH', 500);
    }
    return new Uint8Array(await readFile(localPath));
  }
  if (record.storageProvider !== 'SUPABASE') {
    throw new DocumentTemplateError('El proveedor de almacenamiento del formato no es válido.', 'INVALID_STORAGE_PROVIDER', 500);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw new DocumentTemplateError('El almacenamiento privado no está configurado.', 'STORAGE_CONFIGURATION_ERROR', 503);
  }
  const bucket = process.env.SUPABASE_STORAGE_BUCKET_DOCS || 'sigetrap-expedientes';
  const response = await fetch(supabaseObjectUrl(supabaseUrl, bucket, record.storagePath), {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
  });
  if (!response.ok) {
    throw new DocumentTemplateError('No fue posible descargar el archivo del almacenamiento privado.', 'STORAGE_DOWNLOAD_FAILED', 502);
  }
  return new Uint8Array(await response.arrayBuffer());
}

export class DocumentTemplateService {
  assertCanManage(actor: Actor): void {
    assertAdmin(actor);
  }

  async list(
    params: { category?: string; stage?: string; includeInactive?: boolean },
    actor: Actor
  ): Promise<DocumentTemplateDTO[]> {
    const isAdmin = actor?.role === 'ADMIN';
    const records = await prisma.documentTemplate.findMany({
      where: {
        ...(isAdmin && params.includeInactive ? {} : { isActive: true }),
        ...(params.category ? { category: params.category } : {}),
        ...(params.stage ? { stage: params.stage } : {}),
        ...(!isAdmin
          ? {
              OR: [
                { isPublic: true },
                ...(actor ? [{ allowedRoles: { has: actor.role } }] : []),
              ],
            }
          : {}),
      },
      orderBy: [{ stage: 'asc' }, { category: 'asc' }, { code: 'asc' }, { createdAt: 'desc' }],
    });
    return records.map(mapTemplate);
  }

  async create(form: FormData, actor: Actor): Promise<DocumentTemplateDTO> {
    assertAdmin(actor);
    const metadata = parseMetadata(form);
    const file = form.get('file');
    if (!(file instanceof File)) {
      throw new DocumentTemplateError('Debe seleccionar un archivo de plantilla.', 'FILE_MISSING', 400, 'file');
    }
    const current = await prisma.documentTemplate.findFirst({
      where: { code: metadata.code, isActive: true },
    });
    if (current && compareVersions(metadata.version, current.version) <= 0) {
      throw new DocumentTemplateError(
        `La nueva versión debe ser superior a la versión vigente (${current.version}).`,
        'VERSION_NOT_INCREMENTED',
        409,
        'version'
      );
    }

    const savedFile = await saveFile(file);
    try {
      const record = await prisma.$transaction(async (transaction) => {
        const latest = await transaction.documentTemplate.findFirst({
          where: { code: metadata.code, isActive: true },
        });
        if (latest && compareVersions(metadata.version, latest.version) <= 0) {
          throw new DocumentTemplateError(
            `La nueva versión debe ser superior a la versión vigente (${latest.version}).`,
            'VERSION_NOT_INCREMENTED',
            409,
            'version'
          );
        }
        await transaction.documentTemplate.updateMany({
          where: { code: metadata.code, isActive: true },
          data: { isActive: false },
        });
        const created = await transaction.documentTemplate.create({
          data: {
            ...metadata,
            fileUrl: '',
            storagePath: savedFile.storagePath,
            storageProvider: savedFile.storageProvider,
            originalName: savedFile.originalName,
            fileSize: savedFile.fileSize,
            mimeType: savedFile.mimeType,
          },
        });
        return transaction.documentTemplate.update({
          where: { id: created.id },
          data: { fileUrl: `/api/v1/plantillas/${created.id}/download` },
        });
      });
      return mapTemplate(record);
    } catch (error) {
      try {
        await removeStoredFile(savedFile);
      } catch (cleanupError) {
        console.error('[DocumentTemplateService] Uploaded file cleanup failed:', cleanupError);
      }
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        (error as { code?: unknown }).code === 'P2002'
      ) {
        throw new DocumentTemplateError(
          'Ya existe esa versión o se publicó otra versión del formato en paralelo.',
          'VERSION_CONFLICT',
          409,
          'version'
        );
      }
      throw error;
    }
  }

  async update(id: string, form: FormData, actor: Actor): Promise<DocumentTemplateDTO> {
    assertAdmin(actor);
    const current = await prisma.documentTemplate.findUnique({ where: { id } });
    if (!current) throw new DocumentTemplateError('No se encontró la plantilla solicitada.', 'TEMPLATE_NOT_FOUND', 404);
    if (!current.isActive) {
      throw new DocumentTemplateError('Las versiones históricas no se pueden editar; publique una versión nueva.', 'HISTORICAL_VERSION_LOCKED', 409);
    }

    const fallback: TemplateMetadata = {
      code: current.code,
      title: current.title,
      description: current.description,
      category: current.category,
      stage: current.stage as PracticeStage,
      version: current.version,
      allowedRoles: current.allowedRoles,
      isPublic: current.isPublic,
    };
    const metadata = parseMetadata(form, fallback);
    if (metadata.code !== current.code) {
      throw new DocumentTemplateError('El código institucional es inmutable; cree un formato nuevo para otro código.', 'CODE_IMMUTABLE', 422, 'code');
    }
    const fileValue = form.get('file');
    const uploadedFile = fileValue instanceof File && fileValue.size > 0 ? fileValue : null;
    if (!uploadedFile) {
      if (metadata.version !== current.version) {
        throw new DocumentTemplateError('Para cambiar la versión debe cargar el archivo actualizado.', 'FILE_REQUIRED_FOR_NEW_VERSION', 422, 'file');
      }
      const updated = await prisma.documentTemplate.update({
        where: { id },
        data: {
          title: metadata.title,
          description: metadata.description,
          category: metadata.category,
          stage: metadata.stage,
          allowedRoles: metadata.allowedRoles,
          isPublic: metadata.isPublic,
        },
      });
      return mapTemplate(updated);
    }

    if (compareVersions(metadata.version, current.version) <= 0) {
      throw new DocumentTemplateError(
        `La nueva versión debe ser superior a la versión vigente (${current.version}).`,
        'VERSION_NOT_INCREMENTED',
        409,
        'version'
      );
    }

    const replacementForm = new FormData();
    replacementForm.set('code', metadata.code);
    replacementForm.set('title', metadata.title);
    replacementForm.set('description', metadata.description || '');
    replacementForm.set('category', metadata.category);
    replacementForm.set('stage', metadata.stage);
    replacementForm.set('version', metadata.version);
    replacementForm.set('allowedRoles', JSON.stringify(metadata.allowedRoles));
    replacementForm.set('isPublic', String(metadata.isPublic));
    replacementForm.set('file', uploadedFile);
    return this.create(replacementForm, actor);
  }

  async deactivate(id: string, actor: Actor): Promise<DocumentTemplateDTO> {
    assertAdmin(actor);
    const current = await prisma.documentTemplate.findUnique({ where: { id } });
    if (!current) throw new DocumentTemplateError('No se encontró la plantilla solicitada.', 'TEMPLATE_NOT_FOUND', 404);
    if (!current.isActive) return mapTemplate(current);
    const updated = await prisma.documentTemplate.update({
      where: { id },
      data: { isActive: false },
    });
    return mapTemplate(updated);
  }

  async download(
    id: string,
    actor: Actor
  ): Promise<{ content: Uint8Array; mimeType: string; originalName: string }> {
    const template = await prisma.documentTemplate.findUnique({ where: { id } });
    if (!template || !template.isActive) {
      throw new DocumentTemplateError('El formato solicitado no existe o ya no está vigente.', 'TEMPLATE_NOT_FOUND', 404);
    }
    if (!canAccess(template, actor)) {
      throw new DocumentTemplateError('No tiene permiso para descargar este formato.', 'FORBIDDEN', 403);
    }
    return {
      content: await readStoredFile(template),
      mimeType: template.mimeType,
      originalName: template.originalName,
    };
  }
}

export const documentTemplateService = new DocumentTemplateService();
