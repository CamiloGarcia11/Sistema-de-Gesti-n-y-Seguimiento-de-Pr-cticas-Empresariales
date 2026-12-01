// ==============================================================================
// SIGETRAP - Repositorio de Integración Académica UFPS (HU23)
// Gestiona homologación unívoca (RN01), preservación de trazabilidad local (RN02)
// y bitácora de auditoría en ufps_sync_logs (Criterio 4).
// ==============================================================================

import prisma from '@/lib/prisma';
import {
  UfpsSyncErrorDetail,
  UfpsSyncLogDTO,
  UfpsSyncStatus,
  UfpsSyncTriggerMode,
  UfpsSyncType,
} from '@/types';
import bcrypt from 'bcryptjs';

function mapSyncLogToDTO(record: any): UfpsSyncLogDTO {
  return {
    id: record.id,
    syncType: record.syncType as UfpsSyncType,
    triggerMode: record.triggerMode as UfpsSyncTriggerMode,
    academicPeriod: record.academicPeriod ?? null,
    status: record.status as UfpsSyncStatus,
    totalReceived: record.totalReceived ?? 0,
    createdCount: record.createdCount ?? 0,
    updatedCount: record.updatedCount ?? 0,
    skippedCount: record.skippedCount ?? 0,
    errorCount: record.errorCount ?? 0,
    eligibleCount: record.eligibleCount ?? 0,
    errorDetails: Array.isArray(record.errorDetails) ? record.errorDetails : [],
    summaryMetadata:
      record.summaryMetadata && typeof record.summaryMetadata === 'object'
        ? record.summaryMetadata
        : null,
    triggeredById: record.triggeredById ?? null,
    triggeredByName: record.triggeredBy?.name ?? null,
    startedAt:
      record.startedAt instanceof Date
        ? record.startedAt.toISOString()
        : String(record.startedAt),
    finishedAt: record.finishedAt
      ? record.finishedAt instanceof Date
        ? record.finishedAt.toISOString()
        : String(record.finishedAt)
      : null,
    durationMs: record.durationMs ?? null,
  };
}

export class UfpsIntegrationRepository {
  /**
   * RN01: Busca estudiante de forma unívoca por código estudiantil o documento
   */
  async findStudentForHomologation(params: {
    studentCode: string;
    documentType: string;
    documentNumber: string;
  }) {
    const cleanCode = params.studentCode.trim();
    const cleanDoc = params.documentNumber.trim();

    if (cleanCode) {
      const byCode = await prisma.user.findFirst({
        where: {
          studentCode: cleanCode,
          deletedAt: null,
        },
      });
      if (byCode) return byCode;
    }

    return prisma.user.findFirst({
      where: {
        documentNumber: cleanDoc,
        deletedAt: null,
      },
    });
  }

  /**
   * RN01: Busca docente de forma unívoca por número de documento o correo institucional
   */
  async findTeacherForHomologation(params: {
    documentType: string;
    documentNumber: string;
    email: string;
  }) {
    const byDoc = await prisma.user.findFirst({
      where: {
        documentNumber: params.documentNumber.trim(),
        deletedAt: null,
      },
    });
    if (byDoc) return byDoc;

    return prisma.user.findFirst({
      where: {
        email: params.email.trim().toLowerCase(),
        deletedAt: null,
      },
    });
  }

  /**
   * Actualiza o crea estudiante sincronizado desde UFPS.
   * RN02: Nunca altera registros en practicas, evaluaciones o informes históricos.
   */
  async upsertSynchronizedStudent(params: {
    existingUserId?: string;
    studentCode: string;
    documentType: string;
    documentNumber: string;
    name: string;
    email: string;
    phone?: string | null;
    program: string;
    academicPeriod: string;
    isEnrolledActive: boolean;
    approvedCredits: number;
    academicAverage: number;
    isPracticeEligible: boolean;
    syncedAt: Date;
  }): Promise<{ action: 'created' | 'updated'; userId: string }> {
    if (params.existingUserId) {
      await prisma.user.update({
        where: { id: params.existingUserId },
        data: {
          name: params.name,
          documentType: params.documentType,
          documentNumber: params.documentNumber,
          studentCode: params.studentCode,
          phone: params.phone ?? undefined,
          program: params.program,
          enrolledPeriod: params.academicPeriod,
          approvedCredits: params.approvedCredits,
          academicAverage: params.academicAverage,
          isPracticeEligible: params.isPracticeEligible,
          status: params.isEnrolledActive ? 'ACTIVO' : 'INACTIVO',
          isActive: params.isEnrolledActive,
          lastUfpsSyncAt: params.syncedAt,
          updatedAt: params.syncedAt,
        },
      });
      return { action: 'updated', userId: params.existingUserId };
    }

    const defaultPasswordHash = await bcrypt.hash(`UFPS-${params.documentNumber}-2026`, 10);
    const created = await prisma.user.create({
      data: {
        email: params.email.trim().toLowerCase(),
        passwordHash: defaultPasswordHash,
        name: params.name.trim(),
        documentType: params.documentType.trim(),
        documentNumber: params.documentNumber.trim(),
        phone: params.phone ?? null,
        role: 'ESTUDIANTE',
        status: params.isEnrolledActive ? 'ACTIVO' : 'INACTIVO',
        isActive: params.isEnrolledActive,
        studentCode: params.studentCode.trim(),
        approvedCredits: params.approvedCredits,
        academicAverage: params.academicAverage,
        enrolledPeriod: params.academicPeriod,
        isPracticeEligible: params.isPracticeEligible,
        program: params.program,
        lastUfpsSyncAt: params.syncedAt,
      },
    });
    return { action: 'created', userId: created.id };
  }

  /**
   * Actualiza o crea docente tutor del programa desde el directorio UFPS.
   * RN02: No altera prácticas asignadas ni evaluaciones históricas.
   */
  async upsertSynchronizedTeacher(params: {
    existingUserId?: string;
    documentType: string;
    documentNumber: string;
    name: string;
    email: string;
    phone?: string | null;
    program: string;
    specialty?: string | null;
    availableHours: number;
    isActive: boolean;
    syncedAt: Date;
  }): Promise<{ action: 'created' | 'updated'; userId: string }> {
    if (params.existingUserId) {
      await prisma.user.update({
        where: { id: params.existingUserId },
        data: {
          name: params.name,
          documentType: params.documentType,
          documentNumber: params.documentNumber,
          phone: params.phone ?? undefined,
          program: params.program,
          specialty: params.specialty ?? undefined,
          availableHours: params.availableHours,
          status: params.isActive ? 'ACTIVO' : 'INACTIVO',
          isActive: params.isActive,
          lastUfpsSyncAt: params.syncedAt,
          updatedAt: params.syncedAt,
        },
      });
      return { action: 'updated', userId: params.existingUserId };
    }

    const defaultPasswordHash = await bcrypt.hash(`UFPS-DOC-${params.documentNumber}`, 10);
    const created = await prisma.user.create({
      data: {
        email: params.email.trim().toLowerCase(),
        passwordHash: defaultPasswordHash,
        name: params.name.trim(),
        documentType: params.documentType.trim(),
        documentNumber: params.documentNumber.trim(),
        phone: params.phone ?? null,
        role: 'DOCENTE_PRACTICA',
        status: params.isActive ? 'ACTIVO' : 'INACTIVO',
        isActive: params.isActive,
        program: params.program,
        specialty: params.specialty ?? null,
        availableHours: params.availableHours,
        lastUfpsSyncAt: params.syncedAt,
      },
    });
    return { action: 'created', userId: created.id };
  }

  /**
   * Marca como INACTIVO a docentes del programa que ya no figuran activos en la nómina UFPS
   */
  async deactivateMissingTeachers(
    activeDocumentNumbers: string[],
    program: string
  ): Promise<number> {
    const result = await prisma.user.updateMany({
      where: {
        role: 'DOCENTE_PRACTICA',
        program,
        isActive: true,
        deletedAt: null,
        documentNumber: {
          notIn: activeDocumentNumbers,
        },
      },
      data: {
        status: 'INACTIVO',
        isActive: false,
        updatedAt: new Date(),
      },
    });
    return result.count;
  }

  /**
   * Registra un lote de sincronización en la bitácora ufps_sync_logs (Criterio 4)
   */
  async createSyncLog(params: {
    syncType: UfpsSyncType;
    triggerMode: UfpsSyncTriggerMode;
    academicPeriod?: string | null;
    status: UfpsSyncStatus;
    totalReceived: number;
    createdCount: number;
    updatedCount: number;
    skippedCount: number;
    errorCount: number;
    eligibleCount: number;
    errorDetails: UfpsSyncErrorDetail[];
    summaryMetadata?: Record<string, unknown> | null;
    triggeredById?: string | null;
    startedAt: Date;
    finishedAt: Date;
    durationMs: number;
  }): Promise<UfpsSyncLogDTO> {
    const created = await prisma.ufpsSyncLog.create({
      data: {
        syncType: params.syncType,
        triggerMode: params.triggerMode,
        academicPeriod: params.academicPeriod ?? null,
        status: params.status,
        totalReceived: params.totalReceived,
        createdCount: params.createdCount,
        updatedCount: params.updatedCount,
        skippedCount: params.skippedCount,
        errorCount: params.errorCount,
        eligibleCount: params.eligibleCount,
        errorDetails: params.errorDetails as any,
        summaryMetadata: (params.summaryMetadata ?? null) as any,
        triggeredById: params.triggeredById ?? null,
        startedAt: params.startedAt,
        finishedAt: params.finishedAt,
        durationMs: params.durationMs,
      },
      include: {
        triggeredBy: { select: { id: true, name: true } },
      },
    });

    return mapSyncLogToDTO(created);
  }

  async findLastSync(): Promise<UfpsSyncLogDTO | null> {
    const record = await prisma.ufpsSyncLog.findFirst({
      orderBy: { startedAt: 'desc' },
      include: { triggeredBy: { select: { id: true, name: true } } },
    });
    return record ? mapSyncLogToDTO(record) : null;
  }

  async findLastSuccessfulSync(): Promise<UfpsSyncLogDTO | null> {
    const record = await prisma.ufpsSyncLog.findFirst({
      where: { status: { in: ['EXITO', 'PARCIAL'] } },
      orderBy: { startedAt: 'desc' },
      include: { triggeredBy: { select: { id: true, name: true } } },
    });
    return record ? mapSyncLogToDTO(record) : null;
  }

  async findRecentLogs(limit: number = 15): Promise<UfpsSyncLogDTO[]> {
    const records = await prisma.ufpsSyncLog.findMany({
      orderBy: { startedAt: 'desc' },
      take: limit,
      include: { triggeredBy: { select: { id: true, name: true } } },
    });
    return records.map(mapSyncLogToDTO);
  }
}

export const ufpsIntegrationRepository = new UfpsIntegrationRepository();
