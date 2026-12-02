import {
  AuthenticatedUser,
  UniversityRepresentativeDTO,
  UniversityRepresentativeInputDTO,
} from '@/types';
import {
  UniversityRepresentativeRepository,
  universityRepresentativeRepository,
  RepresentativeData,
} from '@/server/repositories/university-representative.repository';

export class UniversityRepresentativeError extends Error {
  constructor(
    message: string,
    public readonly code: string = 'UNIVERSITY_REPRESENTATIVE_ERROR',
    public readonly statusCode: number = 422,
    public readonly field?: string
  ) {
    super(message);
    this.name = 'UniversityRepresentativeError';
  }
}

type RepresentativeRecord = {
  id: string;
  fullName: string;
  documentType: string;
  documentNumber: string;
  positionTitle: string;
  resolutionNumber: string;
  supportDocumentUrl: string;
  isActive: boolean;
  isPrimary: boolean;
  startDate: Date;
  endDate: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function mapRepresentative(record: RepresentativeRecord): UniversityRepresentativeDTO {
  return {
    id: record.id,
    fullName: record.fullName,
    documentType: record.documentType,
    documentNumber: record.documentNumber,
    positionTitle: record.positionTitle,
    resolutionNumber: record.resolutionNumber,
    supportDocumentUrl: record.supportDocumentUrl,
    isActive: record.isActive,
    isPrimary: record.isPrimary,
    startDate: new Date(record.startDate).toISOString(),
    endDate: record.endDate ? new Date(record.endDate).toISOString() : null,
    createdAt: new Date(record.createdAt).toISOString(),
    updatedAt: new Date(record.updatedAt).toISOString(),
  };
}

function assertManager(actor?: AuthenticatedUser | null): AuthenticatedUser {
  if (!actor?.id) {
    throw new UniversityRepresentativeError(
      'Debe iniciar sesión para gestionar representantes UFPS.',
      'UNAUTHORIZED',
      401
    );
  }
  if (actor.role !== 'DIRECTOR_PROGRAMA' && actor.role !== 'ADMIN') {
    throw new UniversityRepresentativeError(
      'Solo el Director de Programa o un Administrador puede consultar y gestionar representantes UFPS.',
      'FORBIDDEN_OPERATION',
      403
    );
  }
  return actor;
}

function requiredText(
  value: unknown,
  field: string,
  label: string,
  maxLength: number
): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new UniversityRepresentativeError(`${label} es obligatorio.`, 'REQUIRED_FIELD', 422, field);
  }
  const clean = value.trim();
  if (clean.length > maxLength) {
    throw new UniversityRepresentativeError(
      `${label} no puede superar ${maxLength} caracteres.`,
      'INVALID_FIELD',
      422,
      field
    );
  }
  return clean;
}

function parseDate(value: unknown, field: string, label: string, optional = false): Date | null {
  if ((value === null || value === undefined || value === '') && optional) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) {
    throw new UniversityRepresentativeError(`${label} no es válida.`, 'INVALID_DATE', 422, field);
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function parseSupportDocument(value: unknown): string {
  const url = requiredText(value, 'supportDocumentUrl', 'El documento de soporte', 2048);
  if (!/^https?:\/\/\S+$/i.test(url) && !/^\/uploads\/\S+$/i.test(url)) {
    throw new UniversityRepresentativeError(
      'El soporte debe ser una URL HTTP/HTTPS o una ruta de archivo bajo /uploads/.',
      'INVALID_SUPPORT_DOCUMENT',
      422,
      'supportDocumentUrl'
    );
  }
  return url;
}

function parseBoolean(value: unknown, field: string, label: string, defaultValue: boolean): boolean {
  if (value === undefined) return defaultValue;
  if (typeof value !== 'boolean') {
    throw new UniversityRepresentativeError(`${label} debe ser verdadero o falso.`, 'INVALID_FIELD', 422, field);
  }
  return value;
}

function assertValidPeriod(startDate: Date, endDate: Date | null): void {
  if (endDate && endDate < startDate) {
    throw new UniversityRepresentativeError(
      'La fecha fin de vigencia no puede ser anterior a la fecha de inicio.',
      'INVALID_DATE_RANGE',
      422,
      'endDate'
    );
  }
}

function assertInputObject(value: unknown): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new UniversityRepresentativeError(
      'El cuerpo de la solicitud debe ser un objeto JSON.',
      'INVALID_REQUEST_BODY',
      400
    );
  }
}

function textChanged(value: unknown, current: string): boolean {
  return value !== undefined && (typeof value !== 'string' || value.trim() !== current);
}

function assertPrimaryIsCurrent(
  isPrimary: boolean,
  isActive: boolean,
  startDate: Date,
  endDate: Date | null
): void {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (isPrimary && (!isActive || startDate > today || (endDate && endDate < today))) {
    throw new UniversityRepresentativeError(
      'El representante principal debe estar activo y dentro de su periodo de vigencia actual.',
      'PRIMARY_REPRESENTATIVE_NOT_CURRENT',
      422,
      'isPrimary'
    );
  }
}

function parseCreateInput(input: UniversityRepresentativeInputDTO) {
  const startDate = parseDate(input.startDate, 'startDate', 'La fecha de inicio')!;
  const endDate = parseDate(input.endDate, 'endDate', 'La fecha fin', true);
  const isActive = parseBoolean(input.isActive, 'isActive', 'El estado activo', true);
  const isPrimary = parseBoolean(input.isPrimary, 'isPrimary', 'El indicador de representante principal', false);
  assertValidPeriod(startDate, endDate);
  assertPrimaryIsCurrent(isPrimary, isActive, startDate, endDate);

  return {
    fullName: requiredText(input.fullName, 'fullName', 'El nombre completo', 200),
    documentType: requiredText(input.documentType, 'documentType', 'El tipo de documento', 30),
    documentNumber: requiredText(input.documentNumber, 'documentNumber', 'El número de documento', 50),
    positionTitle: requiredText(input.positionTitle, 'positionTitle', 'El cargo', 200),
    resolutionNumber: requiredText(input.resolutionNumber, 'resolutionNumber', 'El acto de designación', 100),
    supportDocumentUrl: parseSupportDocument(input.supportDocumentUrl),
    isActive,
    isPrimary,
    startDate,
    endDate,
  };
}

export class UniversityRepresentativeService {
  constructor(
    private readonly repository: UniversityRepresentativeRepository = universityRepresentativeRepository
  ) {}

  async list(
    params: { includeInactive?: boolean; search?: string } = {},
    actor?: AuthenticatedUser | null
  ): Promise<UniversityRepresentativeDTO[]> {
    assertManager(actor);
    const records = await this.repository.findMany({
      includeInactive: params.includeInactive,
      search: params.search?.trim() || undefined,
    });
    return records.map((record) => mapRepresentative(record as RepresentativeRecord));
  }

  async create(
    input: UniversityRepresentativeInputDTO,
    actor?: AuthenticatedUser | null
  ): Promise<UniversityRepresentativeDTO> {
    assertManager(actor);
    assertInputObject(input);
    const created = await this.repository.create(parseCreateInput(input));
    return mapRepresentative(created as RepresentativeRecord);
  }

  async update(
    id: string,
    input: Partial<UniversityRepresentativeInputDTO>,
    actor?: AuthenticatedUser | null
  ): Promise<UniversityRepresentativeDTO> {
    assertManager(actor);
    assertInputObject(input);
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new UniversityRepresentativeError(
        'No se encontró el representante UFPS solicitado.',
        'REPRESENTATIVE_NOT_FOUND',
        404
      );
    }

    const updatesIdentity =
      textChanged(input.fullName, existing.fullName) ||
      textChanged(input.documentType, existing.documentType) ||
      textChanged(input.documentNumber, existing.documentNumber) ||
      textChanged(input.positionTitle, existing.positionTitle) ||
      textChanged(input.resolutionNumber, existing.resolutionNumber) ||
      textChanged(input.supportDocumentUrl, existing.supportDocumentUrl);
    if (updatesIdentity && (await this.repository.hasAgreements(id))) {
      throw new UniversityRepresentativeError(
        'Este representante ya está vinculado a convenios. Registre una nueva versión para preservar el historial.',
        'REPRESENTATIVE_VERSION_REQUIRED',
        409
      );
    }

    const data: Partial<RepresentativeData> = {};
    if (input.fullName !== undefined) data.fullName = requiredText(input.fullName, 'fullName', 'El nombre completo', 200);
    if (input.documentType !== undefined) data.documentType = requiredText(input.documentType, 'documentType', 'El tipo de documento', 30);
    if (input.documentNumber !== undefined) data.documentNumber = requiredText(input.documentNumber, 'documentNumber', 'El número de documento', 50);
    if (input.positionTitle !== undefined) data.positionTitle = requiredText(input.positionTitle, 'positionTitle', 'El cargo', 200);
    if (input.resolutionNumber !== undefined) data.resolutionNumber = requiredText(input.resolutionNumber, 'resolutionNumber', 'El acto de designación', 100);
    if (input.supportDocumentUrl !== undefined) data.supportDocumentUrl = parseSupportDocument(input.supportDocumentUrl);
    if (input.startDate !== undefined) data.startDate = parseDate(input.startDate, 'startDate', 'La fecha de inicio') ?? undefined;
    if (input.endDate !== undefined) data.endDate = parseDate(input.endDate, 'endDate', 'La fecha fin', true);
    if (input.isActive !== undefined) data.isActive = parseBoolean(input.isActive, 'isActive', 'El estado activo', false);
    if (input.isPrimary !== undefined) {
      data.isPrimary = parseBoolean(input.isPrimary, 'isPrimary', 'El indicador de representante principal', false);
    }

    const startDate = (data.startDate as Date | undefined) || existing.startDate;
    const endDate =
      data.endDate === undefined ? existing.endDate : (data.endDate as Date | null);
    const isActive = data.isActive === undefined ? existing.isActive : Boolean(data.isActive);
    const isPrimary = !isActive
      ? false
      : data.isPrimary === undefined
        ? existing.isPrimary
        : Boolean(data.isPrimary);
    assertValidPeriod(startDate, endDate);
    assertPrimaryIsCurrent(isPrimary, isActive, startDate, endDate);

    if (data.isActive === false) data.isPrimary = false;
    const updated = await this.repository.update(id, data);
    return mapRepresentative(updated as RepresentativeRecord);
  }
}

export const universityRepresentativeService = new UniversityRepresentativeService();

export function getUniversityRepresentativeService(): UniversityRepresentativeService {
  return universityRepresentativeService;
}
