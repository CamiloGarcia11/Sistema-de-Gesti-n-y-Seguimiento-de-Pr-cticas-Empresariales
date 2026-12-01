// ==============================================================================
// SIGETRAP - Servicio de Integración y Sincronización Académica con UFPS (HU23)
// Implementa:
//   - Criterio 1: Cliente HTTP TLS/HTTPS seguro con timeout y retries configurables
//   - Criterio 2: Sincronización estudiantil por periodo y cálculo de elegibilidad (>=100 créditos, >=3.0)
//   - Criterio 3: Actualización del directorio de docentes tutores activos
//   - Criterio 4: Bitácora de auditoría (ufps_sync_logs) y tolerancia a fallos
//   - RN01: Homologación unívoca por documento o código estudiantil (sin duplicados)
//   - RN02: Conservación de trazabilidad local (prácticas/evaluaciones intactas)
//   - RN03: Ejecución manual (rol ADMIN) y programada (inicio de periodo lectivo)
// ==============================================================================

import {
  UfpsIntegrationRepository,
  ufpsIntegrationRepository,
} from '@/server/repositories/ufps-integration.repository';
import {
  AuthenticatedUser,
  UfpsConnectionStatusDTO,
  UfpsIntegrationStatusResponseDTO,
  UfpsStudentPayload,
  UfpsSyncErrorDetail,
  UfpsSyncExecutionResultDTO,
  UfpsSyncLogDTO,
  UfpsSyncStatus,
  UfpsSyncTriggerMode,
  UfpsTeacherPayload,
} from '@/types';

export const MIN_PRACTICE_CREDITS = 100;
export const MIN_PRACTICE_AVERAGE = 3.0;
export const UFPS_DEFAULT_PROGRAM = 'Ingeniería de Sistemas';
export const UFPS_SEMESTER_SYNC_CRON_EXPRESSION = '0 2 1 1,7 *';

export interface UfpsClientConfig {
  apiUrl: string;
  apiKey: string;
  clientId: string;
  clientSecret: string;
  timeoutMs: number;
  maxRetries: number;
  retryDelayMs?: number;
}

export type UfpsHttpFetcher = (
  url: string,
  init: RequestInit & { signal?: AbortSignal }
) => Promise<Response>;

export class UfpsIntegrationError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(
    message: string,
    code: string = 'UFPS_INTEGRATION_ERROR',
    statusCode: number = 500,
    details?: unknown
  ) {
    super(message);
    this.name = 'UfpsIntegrationError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function loadUfpsClientConfigFromEnv(): UfpsClientConfig {
  const rawTimeout = Number(process.env.UFPS_API_TIMEOUT_MS || 10000);
  const rawRetries = Number(process.env.UFPS_API_MAX_RETRIES || 3);

  return {
    apiUrl: (process.env.UFPS_API_URL || '').trim(),
    apiKey: (process.env.UFPS_API_KEY || '').trim(),
    clientId: (process.env.UFPS_SERVICE_CLIENT_ID || '').trim(),
    clientSecret: (process.env.UFPS_SERVICE_SECRET || '').trim(),
    timeoutMs: Number.isFinite(rawTimeout) && rawTimeout > 0 ? rawTimeout : 10000,
    maxRetries: Number.isFinite(rawRetries) && rawRetries >= 1 ? rawRetries : 3,
    retryDelayMs: 250,
  };
}

function maskUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  } catch {
    return null;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class UfpsIntegrationService {
  private readonly config: UfpsClientConfig;
  private readonly fetcher: UfpsHttpFetcher;

  constructor(
    private repo: UfpsIntegrationRepository = ufpsIntegrationRepository,
    config?: Partial<UfpsClientConfig>,
    fetcher?: UfpsHttpFetcher
  ) {
    const envConfig = loadUfpsClientConfigFromEnv();
    this.config = {
      ...envConfig,
      ...config,
    };
    this.fetcher = fetcher || ((url, init) => fetch(url, init));
  }

  /**
   * Valida que la configuración institucional exista y use canal cifrado TLS/HTTPS (Criterio 1)
   */
  private assertSecureConfiguration(): URL {
    if (!this.config.apiUrl) {
      throw new UfpsIntegrationError(
        'La variable de entorno UFPS_API_URL no está configurada para conectar con el servidor central de la UFPS.',
        'UFPS_CONFIG_MISSING',
        503
      );
    }

    let parsed: URL;
    try {
      parsed = new URL(this.config.apiUrl);
    } catch {
      throw new UfpsIntegrationError(
        'La URL configurada en UFPS_API_URL no es válida.',
        'UFPS_INVALID_URL',
        400
      );
    }

    // Criterio 1: Exigir TLS/HTTPS para comunicación con el servidor institucional
    if (parsed.protocol !== 'https:') {
      throw new UfpsIntegrationError(
        `Canal inseguro rechazado (${parsed.protocol}). La integración con el servidor UFPS requiere protocolo cifrado HTTPS/TLS.`,
        'INSECURE_PROTOCOL_ERROR',
        400
      );
    }

    if (!this.config.apiKey || !this.config.clientId || !this.config.clientSecret) {
      throw new UfpsIntegrationError(
        'Credenciales institucionales incompletas (UFPS_API_KEY, UFPS_SERVICE_CLIENT_ID, UFPS_SERVICE_SECRET).',
        'UFPS_CREDENTIALS_MISSING',
        503
      );
    }

    return parsed;
  }

  /**
   * Cliente HTTP resiliente con timeout por petición y reintentos exponenciales (Criterio 1 & Criterio 4)
   */
  private async requestUfpsJson<T>(pathSuffix: string): Promise<T> {
    const baseUrl = this.assertSecureConfiguration();
    const normalizedBase = baseUrl.toString().replace(/\/+$/, '');
    const normalizedPath = pathSuffix.startsWith('/') ? pathSuffix : `/${pathSuffix}`;
    const targetUrl = `${normalizedBase}${normalizedPath}`;

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => controller.abort(), this.config.timeoutMs);

      try {
        const response = await this.fetcher(targetUrl, {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${this.config.apiKey}`,
            'X-Client-Id': this.config.clientId,
            'X-Client-Secret': this.config.clientSecret,
          },
          signal: controller.signal,
        });

        clearTimeout(timeoutHandle);

        if (response.status === 401 || response.status === 403) {
          throw new UfpsIntegrationError(
            `Autenticación rechazada por el servidor UFPS (HTTP ${response.status}). Verifique las credenciales institucionales.`,
            'UFPS_AUTH_FAILED',
            502
          );
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status} al consultar ${normalizedPath}`);
        }

        const json = await response.json();
        return json as T;
      } catch (err: unknown) {
        clearTimeout(timeoutHandle);
        if (err instanceof UfpsIntegrationError) {
          throw err;
        }
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt < this.config.maxRetries) {
          const delay = (this.config.retryDelayMs ?? 250) * attempt;
          await sleep(delay);
        }
      }
    }

    throw new UfpsIntegrationError(
      `No fue posible establecer comunicación con el servidor UFPS tras ${this.config.maxRetries} intento(s): ${lastError?.message || 'Error de red'}`,
      'UFPS_CONNECTION_FAILED',
      502,
      { attempts: this.config.maxRetries, cause: lastError?.message }
    );
  }

  /**
   * Criterio 1: Prueba de enlace y autenticación TLS/HTTPS con el servidor UFPS
   */
  async testConnection(actor?: AuthenticatedUser | null): Promise<UfpsConnectionStatusDTO> {
    const startedAt = new Date();
    let parsedUrl: URL | null = null;

    try {
      parsedUrl = this.assertSecureConfiguration();
      const healthData = await this.requestUfpsJson<{
        status?: string;
        version?: string;
        message?: string;
      }>('/health');

      const latencyMs = Date.now() - startedAt.getTime();
      const result: UfpsConnectionStatusDTO = {
        connected: true,
        protocol: parsedUrl.protocol.replace(':', '').toUpperCase(),
        tlsSecure: parsedUrl.protocol === 'https:',
        endpointHost: parsedUrl.host,
        configured: true,
        latencyMs,
        serverVersion: healthData?.version || '1.0',
        message:
          healthData?.message ||
          'Conexión TLS/HTTPS y autenticación institucional con el servidor UFPS verificadas exitosamente.',
        checkedAt: new Date().toISOString(),
      };

      await this.safeCreateSyncLog({
        syncType: 'CONEXION',
        triggerMode: 'MANUAL',
        status: 'EXITO',
        totalReceived: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errorCount: 0,
        eligibleCount: 0,
        errorDetails: [],
        summaryMetadata: { endpointHost: parsedUrl.host, latencyMs },
        triggeredById: actor?.id ?? null,
        startedAt,
        finishedAt: new Date(),
        durationMs: latencyMs,
      });

      return result;
    } catch (error: unknown) {
      const latencyMs = Date.now() - startedAt.getTime();
      const message =
        error instanceof Error ? error.message : 'Error desconocido al conectar con servidor UFPS';

      await this.safeCreateSyncLog({
        syncType: 'CONEXION',
        triggerMode: 'MANUAL',
        status: 'ERROR',
        totalReceived: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errorCount: 1,
        eligibleCount: 0,
        errorDetails: [{ identifier: 'UFPS_HEALTH', reason: message }],
        summaryMetadata: { endpointHost: parsedUrl?.host ?? null },
        triggeredById: actor?.id ?? null,
        startedAt,
        finishedAt: new Date(),
        durationMs: latencyMs,
      });

      return {
        connected: false,
        protocol: parsedUrl ? parsedUrl.protocol.replace(':', '').toUpperCase() : 'DESCONOCIDO',
        tlsSecure: parsedUrl ? parsedUrl.protocol === 'https:' : false,
        endpointHost: parsedUrl?.host ?? null,
        configured: Boolean(this.config.apiUrl && this.config.apiKey),
        latencyMs,
        serverVersion: null,
        message,
        checkedAt: new Date().toISOString(),
      };
    }
  }

  /**
   * Criterio 2 & RN01/RN02/RN03: Sincronización de estudiantes matriculados por periodo
   */
  async syncStudents(params: {
    academicPeriod?: string;
    triggerMode?: UfpsSyncTriggerMode;
    actor?: AuthenticatedUser | null;
    studentsOverride?: UfpsStudentPayload[];
  } = {}): Promise<UfpsSyncExecutionResultDTO> {
    const triggerMode: UfpsSyncTriggerMode = params.triggerMode || 'MANUAL';
    this.assertAuthorizedExecution(triggerMode, params.actor);

    const academicPeriod = (params.academicPeriod || '2026-1').trim();
    const startedAt = new Date();

    let rawStudents: UfpsStudentPayload[] = [];
    try {
      if (params.studentsOverride) {
        rawStudents = params.studentsOverride;
      } else {
        const response = await this.requestUfpsJson<
          UfpsStudentPayload[] | { data?: UfpsStudentPayload[]; estudiantes?: UfpsStudentPayload[] }
        >(`/estudiantes?periodo=${encodeURIComponent(academicPeriod)}`);
        rawStudents = Array.isArray(response)
          ? response
          : response.data || response.estudiantes || [];
      }
    } catch (error: unknown) {
      const finishedAt = new Date();
      const durationMs = finishedAt.getTime() - startedAt.getTime();
      const reason =
        error instanceof Error ? error.message : 'Fallo de comunicación con el servidor UFPS';

      const log = await this.safeCreateSyncLog({
        syncType: 'ESTUDIANTES',
        triggerMode,
        academicPeriod,
        status: 'ERROR',
        totalReceived: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errorCount: 1,
        eligibleCount: 0,
        errorDetails: [{ identifier: 'REMOTE_FETCH', reason }],
        summaryMetadata: { recoverable: true },
        triggeredById: params.actor?.id ?? null,
        startedAt,
        finishedAt,
        durationMs,
      });

      throw new UfpsIntegrationError(
        `Sincronización estudiantil abortada sin alterar datos locales (Criterio 4): ${reason}`,
        error instanceof UfpsIntegrationError ? error.code : 'UFPS_SYNC_FAILED',
        error instanceof UfpsIntegrationError ? error.statusCode : 502,
        { syncLogId: log?.id }
      );
    }

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    let eligibleCount = 0;
    const errors: UfpsSyncErrorDetail[] = [];

    for (const item of rawStudents) {
      const identifier = String(item?.studentCode || item?.documentNumber || 'SIN_IDENTIFICADOR');
      try {
        if (
          !item ||
          !item.studentCode?.trim() ||
          !item.documentNumber?.trim() ||
          !item.email?.trim() ||
          !item.name?.trim()
        ) {
          throw new Error('Registro incompleto: faltan studentCode, documentNumber, email o name.');
        }

        if (
          typeof item.approvedCredits !== 'number' ||
          item.approvedCredits < 0 ||
          typeof item.academicAverage !== 'number' ||
          item.academicAverage < 0 ||
          item.academicAverage > 5.0
        ) {
          throw new Error(
            `Datos académicos inconsistentes (créditos=${item.approvedCredits}, promedio=${item.academicAverage}).`
          );
        }

        const isEnrolledActive = Boolean(item.isEnrolledActive);
        const isPracticeEligible =
          isEnrolledActive &&
          item.approvedCredits >= MIN_PRACTICE_CREDITS &&
          item.academicAverage >= MIN_PRACTICE_AVERAGE;

        if (isPracticeEligible) {
          eligibleCount++;
        }

        // RN01: Homologación unívoca por código estudiantil o documento
        const existing = await this.repo.findStudentForHomologation({
          studentCode: item.studentCode,
          documentType: item.documentType || 'CC',
          documentNumber: item.documentNumber,
        });

        const res = await this.repo.upsertSynchronizedStudent({
          existingUserId: existing?.id,
          studentCode: item.studentCode.trim(),
          documentType: (item.documentType || 'CC').trim(),
          documentNumber: item.documentNumber.trim(),
          name: item.name.trim(),
          email: item.email.trim().toLowerCase(),
          phone: item.phone ?? null,
          program: (item.program || UFPS_DEFAULT_PROGRAM).trim(),
          academicPeriod: (item.academicPeriod || academicPeriod).trim(),
          isEnrolledActive,
          approvedCredits: Math.floor(item.approvedCredits),
          academicAverage: Number(item.academicAverage.toFixed(2)),
          isPracticeEligible,
          syncedAt: new Date(),
        });

        if (res.action === 'created') createdCount++;
        else updatedCount++;
      } catch (err: unknown) {
        skippedCount++;
        errors.push({
          identifier,
          reason: err instanceof Error ? err.message : 'Error procesando estudiante',
          rawRecord: item as unknown as Record<string, unknown>,
        });
      }
    }

    const finishedAt = new Date();
    const durationMs = finishedAt.getTime() - startedAt.getTime();
    const status: UfpsSyncStatus =
      errors.length === 0 ? 'EXITO' : createdCount + updatedCount > 0 ? 'PARCIAL' : 'ERROR';

    const log = await this.safeCreateSyncLog({
      syncType: 'ESTUDIANTES',
      triggerMode,
      academicPeriod,
      status,
      totalReceived: rawStudents.length,
      createdCount,
      updatedCount,
      skippedCount,
      errorCount: errors.length,
      eligibleCount,
      errorDetails: errors,
      summaryMetadata: { academicPeriod, minCredits: MIN_PRACTICE_CREDITS, minAverage: MIN_PRACTICE_AVERAGE },
      triggeredById: params.actor?.id ?? null,
      startedAt,
      finishedAt,
      durationMs,
    });

    return {
      syncLogId: log?.id || `sync-est-${Date.now()}`,
      syncType: 'ESTUDIANTES',
      triggerMode,
      academicPeriod,
      status,
      totalReceived: rawStudents.length,
      createdCount,
      updatedCount,
      skippedCount,
      errorCount: errors.length,
      eligibleCount,
      errors,
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs,
      message: `Sincronización estudiantil (${academicPeriod}) finalizada con estado ${status}: ${createdCount} creado(s), ${updatedCount} actualizado(s), ${eligibleCount} elegible(s) para práctica.`,
    };
  }

  /**
   * Criterio 3 & RN01/RN02/RN03: Actualización del directorio de docentes tutores activos
   */
  async syncTeachers(params: {
    program?: string;
    deactivateMissing?: boolean;
    triggerMode?: UfpsSyncTriggerMode;
    actor?: AuthenticatedUser | null;
    teachersOverride?: UfpsTeacherPayload[];
  } = {}): Promise<UfpsSyncExecutionResultDTO> {
    const triggerMode: UfpsSyncTriggerMode = params.triggerMode || 'MANUAL';
    this.assertAuthorizedExecution(triggerMode, params.actor);

    const program = (params.program || UFPS_DEFAULT_PROGRAM).trim();
    const startedAt = new Date();

    let rawTeachers: UfpsTeacherPayload[] = [];
    try {
      if (params.teachersOverride) {
        rawTeachers = params.teachersOverride;
      } else {
        const response = await this.requestUfpsJson<
          UfpsTeacherPayload[] | { data?: UfpsTeacherPayload[]; docentes?: UfpsTeacherPayload[] }
        >(`/docentes?programa=${encodeURIComponent(program)}`);
        rawTeachers = Array.isArray(response)
          ? response
          : response.data || response.docentes || [];
      }
    } catch (error: unknown) {
      const finishedAt = new Date();
      const durationMs = finishedAt.getTime() - startedAt.getTime();
      const reason =
        error instanceof Error ? error.message : 'Fallo de comunicación con el servidor UFPS';

      const log = await this.safeCreateSyncLog({
        syncType: 'DOCENTES',
        triggerMode,
        status: 'ERROR',
        totalReceived: 0,
        createdCount: 0,
        updatedCount: 0,
        skippedCount: 0,
        errorCount: 1,
        eligibleCount: 0,
        errorDetails: [{ identifier: 'REMOTE_FETCH', reason }],
        summaryMetadata: { program, recoverable: true },
        triggeredById: params.actor?.id ?? null,
        startedAt,
        finishedAt,
        durationMs,
      });

      throw new UfpsIntegrationError(
        `Sincronización docente abortada sin alterar datos locales (Criterio 4): ${reason}`,
        error instanceof UfpsIntegrationError ? error.code : 'UFPS_SYNC_FAILED',
        error instanceof UfpsIntegrationError ? error.statusCode : 502,
        { syncLogId: log?.id }
      );
    }

    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const errors: UfpsSyncErrorDetail[] = [];
    const activeDocumentNumbers: string[] = [];

    for (const item of rawTeachers) {
      const identifier = String(item?.documentNumber || item?.email || 'SIN_IDENTIFICADOR');
      try {
        if (!item || !item.documentNumber?.trim() || !item.email?.trim() || !item.name?.trim()) {
          throw new Error('Registro docente incompleto: faltan documentNumber, email o name.');
        }

        const existing = await this.repo.findTeacherForHomologation({
          documentType: item.documentType || 'CC',
          documentNumber: item.documentNumber,
          email: item.email,
        });

        const isActive = item.isActive !== false;
        if (isActive) {
          activeDocumentNumbers.push(item.documentNumber.trim());
        }

        const res = await this.repo.upsertSynchronizedTeacher({
          existingUserId: existing?.id,
          documentType: (item.documentType || 'CC').trim(),
          documentNumber: item.documentNumber.trim(),
          name: item.name.trim(),
          email: item.email.trim().toLowerCase(),
          phone: item.phone ?? null,
          program: (item.program || program).trim(),
          specialty: item.specialty ?? null,
          availableHours:
            typeof item.availableHours === 'number' && item.availableHours >= 0
              ? item.availableHours
              : 40,
          isActive,
          syncedAt: new Date(),
        });

        if (res.action === 'created') createdCount++;
        else updatedCount++;
      } catch (err: unknown) {
        skippedCount++;
        errors.push({
          identifier,
          reason: err instanceof Error ? err.message : 'Error procesando docente',
          rawRecord: item as unknown as Record<string, unknown>,
        });
      }
    }

    let deactivatedCount = 0;
    if (params.deactivateMissing && activeDocumentNumbers.length > 0 && errors.length === 0) {
      deactivatedCount = await this.repo.deactivateMissingTeachers(activeDocumentNumbers, program);
    }

    const finishedAt = new Date();
    const durationMs = finishedAt.getTime() - startedAt.getTime();
    const status: UfpsSyncStatus =
      errors.length === 0 ? 'EXITO' : createdCount + updatedCount > 0 ? 'PARCIAL' : 'ERROR';

    const log = await this.safeCreateSyncLog({
      syncType: 'DOCENTES',
      triggerMode,
      status,
      totalReceived: rawTeachers.length,
      createdCount,
      updatedCount,
      skippedCount,
      errorCount: errors.length,
      eligibleCount: activeDocumentNumbers.length,
      errorDetails: errors,
      summaryMetadata: { program, deactivatedCount },
      triggeredById: params.actor?.id ?? null,
      startedAt,
      finishedAt,
      durationMs,
    });

    return {
      syncLogId: log?.id || `sync-doc-${Date.now()}`,
      syncType: 'DOCENTES',
      triggerMode,
      academicPeriod: null,
      status,
      totalReceived: rawTeachers.length,
      createdCount,
      updatedCount,
      skippedCount,
      errorCount: errors.length,
      eligibleCount: activeDocumentNumbers.length,
      deactivatedCount,
      errors,
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs,
      message: `Sincronización de directorio docente finalizada con estado ${status}: ${createdCount} creado(s), ${updatedCount} actualizado(s), ${deactivatedCount} desactivado(s).`,
    };
  }

  /**
   * GET /api/v1/integracion/ufps/estado
   * Monitoreo del estado del servicio, configuración segura y último lote sincronizado
   */
  async getStatus(
    actor?: AuthenticatedUser | null,
    options?: { checkConnection?: boolean }
  ): Promise<UfpsIntegrationStatusResponseDTO> {
    if (!actor || !actor.id) {
      throw new UfpsIntegrationError(
        'Debe iniciar sesión para consultar el estado de integración UFPS',
        'UNAUTHORIZED',
        401
      );
    }

    if (actor.role !== 'ADMIN' && actor.role !== 'DIRECTOR_PROGRAMA') {
      throw new UfpsIntegrationError(
        'Acceso restringido: Solo ADMIN o DIRECTOR_PROGRAMA pueden monitorear la integración UFPS',
        'FORBIDDEN_OPERATION',
        403
      );
    }

    let lastSync: UfpsSyncLogDTO | null = null;
    let lastSuccessfulSync: UfpsSyncLogDTO | null = null;
    let recentLogs: UfpsSyncLogDTO[] = [];

    try {
      lastSync = await this.repo.findLastSync();
      lastSuccessfulSync = await this.repo.findLastSuccessfulSync();
      recentLogs = await this.repo.findRecentLogs(15);
    } catch {
      // Tolerancia si la tabla aún no existe en entornos locales aislados
    }

    let connectionCheck: UfpsConnectionStatusDTO | undefined;
    if (options?.checkConnection) {
      connectionCheck = await this.testConnection(actor);
    }

    const tlsSecure = this.config.apiUrl.startsWith('https://');
    const configured = Boolean(
      this.config.apiUrl &&
        this.config.apiKey &&
        this.config.clientId &&
        this.config.clientSecret
    );

    return {
      configured,
      tlsSecure,
      apiUrlMasked: maskUrl(this.config.apiUrl),
      timeoutMs: this.config.timeoutMs,
      maxRetries: this.config.maxRetries,
      cronExpression: UFPS_SEMESTER_SYNC_CRON_EXPRESSION,
      connectionCheck,
      lastSuccessfulSync,
      lastSync,
      recentLogs,
    };
  }

  /**
   * RN03: Ejecución manual solo permitida para rol ADMIN; ejecución programada permitida para worker batch
   */
  private assertAuthorizedExecution(
    triggerMode: UfpsSyncTriggerMode,
    actor?: AuthenticatedUser | null
  ): void {
    if (triggerMode === 'PROGRAMADA') {
      return;
    }

    if (!actor || !actor.id) {
      throw new UfpsIntegrationError(
        'Debe iniciar sesión como administrador para ejecutar la sincronización UFPS',
        'UNAUTHORIZED',
        401
      );
    }

    if (actor.role !== 'ADMIN') {
      throw new UfpsIntegrationError(
        'Acceso denegado: Solo los usuarios con rol ADMIN pueden disparar manualmente la sincronización con el servidor UFPS (RN03).',
        'FORBIDDEN_ADMIN_ONLY',
        403
      );
    }
  }

  private async safeCreateSyncLog(
    params: Parameters<UfpsIntegrationRepository['createSyncLog']>[0]
  ): Promise<UfpsSyncLogDTO | null> {
    try {
      return await this.repo.createSyncLog(params);
    } catch {
      return null;
    }
  }
}

let activeUfpsIntegrationService: UfpsIntegrationService = new UfpsIntegrationService();

export function getUfpsIntegrationService(): UfpsIntegrationService {
  return activeUfpsIntegrationService;
}

export function setUfpsIntegrationServiceInstance(instance: UfpsIntegrationService): void {
  activeUfpsIntegrationService = instance;
}
