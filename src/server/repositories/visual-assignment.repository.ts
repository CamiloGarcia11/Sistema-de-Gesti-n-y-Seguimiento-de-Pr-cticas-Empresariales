// ==============================================================================
// SIGETRAP - Repositorio de Asignación Visual de Practicantes (HU22)
// Gestiona:
//   - Consulta de estudiantes elegibles con perfiles de skills (student_skill_profiles)
//   - Consulta de empresas receptoras con conteo estricto de cupos activos (X / 3)
//   - Operación transaccional atómica de asignación masiva (RN01, RN02, Criterio 4)
// ==============================================================================

import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { MAX_PRACTICES_PER_COMPANY, PracticeStatus } from '@/types';

export const CLOSED_PRACTICE_STATUSES: readonly string[] = ['FINALIZADA', 'CERRADA'];

export function isPracticeActiveForQuota(practice: {
  isActive?: boolean | null;
  deletedAt?: Date | string | null;
  currentStatus?: string | null;
}): boolean {
  if (practice.isActive === false) return false;
  if (practice.deletedAt) return false;
  if (practice.currentStatus && CLOSED_PRACTICE_STATUSES.includes(practice.currentStatus)) {
    return false;
  }
  return true;
}

export interface AtomicBulkAssignmentInput {
  batchId: string;
  companyId: string;
  studentIds: string[];
  directorId: string;
  vacancyId?: string | null;
  tutorId?: string | null;
  teacherId?: string | null;
  notes?: string;
}

export interface AtomicBulkAssignmentPersistenceResult {
  createdPractices: any[];
  occupiedSlotsBefore: number;
  occupiedSlotsAfter: number;
}

export class VisualAssignmentRepository {
  /**
   * Obtiene todos los estudiantes activos del programa con su perfil de skills
   * (student_skill_profiles) y sus prácticas registradas para evaluar elegibilidad (RN02 y RN03).
   */
  async findStudentsWithSkillProfilesAndPractices(): Promise<any[]> {
    const students = await (prisma.user as any).findMany({
      where: {
        role: 'ESTUDIANTE',
        isActive: true,
        status: 'ACTIVO',
        deletedAt: null,
      },
      orderBy: [{ academicAverage: 'desc' }, { name: 'asc' }],
    });

    const [profiles, practices, companies] = await Promise.all([
      (prisma as any).studentSkillProfile?.findMany?.().catch(() => []) ?? [],
      (prisma.practice as any).findMany({
        where: { deletedAt: null },
      }),
      (prisma.company as any).findMany({
        where: { deletedAt: null },
      }),
    ]);

    const profileByUserId = new Map<string, any>();
    for (const p of Array.isArray(profiles) ? profiles : []) {
      if (p?.userId) profileByUserId.set(p.userId, p);
    }

    const companyById = new Map<string, any>();
    for (const c of Array.isArray(companies) ? companies : []) {
      if (c?.id) companyById.set(c.id, c);
    }

    const practicesByStudentId = new Map<string, any[]>();
    for (const pr of Array.isArray(practices) ? practices : []) {
      if (!pr?.studentId) continue;
      const list = practicesByStudentId.get(pr.studentId) || [];
      list.push({
        ...pr,
        company: companyById.get(pr.companyId) || null,
      });
      practicesByStudentId.set(pr.studentId, list);
    }

    return (Array.isArray(students) ? students : []).map((st: any) => ({
      ...st,
      skillProfile: profileByUserId.get(st.id) || null,
      practicesAsStudent: practicesByStudentId.get(st.id) || [],
    }));
  }

  /**
   * Obtiene todas las empresas receptoras activas con sus convenios, vacantes,
   * tutores y prácticas activas (incluyendo perfil de cada practicante asignado).
   */
  async findCompaniesWithActivePractices(): Promise<any[]> {
    const [companies, agreements, vacancies, practices, users, profiles] = await Promise.all([
      (prisma.company as any).findMany({
        where: { isActive: true, deletedAt: null },
        orderBy: { businessName: 'asc' },
      }),
      (prisma.agreement as any).findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
      (prisma.vacancy as any).findMany({
        where: { deletedAt: null },
      }),
      (prisma.practice as any).findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'asc' },
      }),
      (prisma.user as any).findMany({
        where: { deletedAt: null },
      }),
      (prisma as any).studentSkillProfile?.findMany?.().catch(() => []) ?? [],
    ]);

    const userById = new Map<string, any>();
    for (const u of Array.isArray(users) ? users : []) {
      if (u?.id) userById.set(u.id, u);
    }

    const profileByUserId = new Map<string, any>();
    for (const p of Array.isArray(profiles) ? profiles : []) {
      if (p?.userId) profileByUserId.set(p.userId, p);
    }

    const agreementsByCompany = new Map<string, any[]>();
    for (const ag of Array.isArray(agreements) ? agreements : []) {
      const list = agreementsByCompany.get(ag.companyId) || [];
      list.push(ag);
      agreementsByCompany.set(ag.companyId, list);
    }

    const vacanciesByCompany = new Map<string, any[]>();
    for (const vac of Array.isArray(vacancies) ? vacancies : []) {
      const list = vacanciesByCompany.get(vac.companyId) || [];
      list.push(vac);
      vacanciesByCompany.set(vac.companyId, list);
    }

    const tutorsByCompany = new Map<string, any[]>();
    for (const u of Array.isArray(users) ? users : []) {
      if (u.role === 'TUTOR_EMPRESARIAL' && u.companyId && u.isActive && u.status === 'ACTIVO') {
        const list = tutorsByCompany.get(u.companyId) || [];
        list.push(u);
        tutorsByCompany.set(u.companyId, list);
      }
    }

    const activePracticesByCompany = new Map<string, any[]>();
    for (const pr of Array.isArray(practices) ? practices : []) {
      if (!isPracticeActiveForQuota(pr)) continue;
      const student = userById.get(pr.studentId) || null;
      const skillProfile = student ? profileByUserId.get(student.id) || null : null;
      const list = activePracticesByCompany.get(pr.companyId) || [];
      list.push({
        ...pr,
        student: student ? { ...student, skillProfile } : null,
      });
      activePracticesByCompany.set(pr.companyId, list);
    }

    return (Array.isArray(companies) ? companies : []).map((company: any) => ({
      ...company,
      agreements: agreementsByCompany.get(company.id) || [],
      vacancies: vacanciesByCompany.get(company.id) || [],
      tutors: tutorsByCompany.get(company.id) || [],
      activePractices: activePracticesByCompany.get(company.id) || [],
    }));
  }

  /**
   * Busca una empresa activa con sus prácticas activas, convenios, vacantes y tutores.
   */
  async findCompanyByIdWithContext(companyId: string): Promise<any | null> {
    const company = await (prisma.company as any).findUnique({
      where: { id: companyId },
    });
    if (!company || company.deletedAt) return null;

    const [agreements, vacancies, practices, tutors] = await Promise.all([
      (prisma.agreement as any).findMany({
        where: { companyId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      }),
      (prisma.vacancy as any).findMany({
        where: { companyId, deletedAt: null },
      }),
      (prisma.practice as any).findMany({
        where: { companyId, deletedAt: null },
      }),
      (prisma.user as any).findMany({
        where: {
          companyId,
          role: 'TUTOR_EMPRESARIAL',
          isActive: true,
          status: 'ACTIVO',
          deletedAt: null,
        },
      }),
    ]);

    const activePractices = (Array.isArray(practices) ? practices : []).filter(isPracticeActiveForQuota);

    return {
      ...company,
      agreements: Array.isArray(agreements) ? agreements : [],
      vacancies: Array.isArray(vacancies) ? vacancies : [],
      tutors: Array.isArray(tutors) ? tutors : [],
      activePractices,
    };
  }

  /**
   * Obtiene los estudiantes indicados junto con sus perfiles y prácticas activas.
   */
  async findStudentsByIdsWithContext(studentIds: string[]): Promise<any[]> {
    if (!studentIds.length) return [];

    const [students, practices, profiles] = await Promise.all([
      (prisma.user as any).findMany({
        where: { id: { in: studentIds }, deletedAt: null },
      }),
      (prisma.practice as any).findMany({
        where: { studentId: { in: studentIds }, deletedAt: null },
      }),
      (prisma as any).studentSkillProfile?.findMany?.({
        where: { userId: { in: studentIds } },
      }).catch(() => []) ?? [],
    ]);

    const profileByUserId = new Map<string, any>();
    for (const p of Array.isArray(profiles) ? profiles : []) {
      if (p?.userId) profileByUserId.set(p.userId, p);
    }

    const practicesByStudent = new Map<string, any[]>();
    for (const pr of Array.isArray(practices) ? practices : []) {
      const list = practicesByStudent.get(pr.studentId) || [];
      list.push(pr);
      practicesByStudent.set(pr.studentId, list);
    }

    return (Array.isArray(students) ? students : []).map((st: any) => ({
      ...st,
      skillProfile: profileByUserId.get(st.id) || null,
      practicesAsStudent: practicesByStudent.get(st.id) || [],
    }));
  }

  /**
   * Consulta el código del periodo académico activo actual.
   */
  async getActiveAcademicPeriodCode(): Promise<string | null> {
    try {
      const activePeriod = await (prisma as any).academicPeriod?.findFirst?.({
        where: { activo: true, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
      return activePeriod?.codigo || activePeriod?.code || '2026-2';
    } catch {
      return '2026-2';
    }
  }

  /**
   * Criterio 4, RN01 y RN02:
   * Ejecuta la asignación grupal (1 a 3 estudiantes) de forma estrictamente atómica.
   * Re-verifica dentro de la transacción que COUNT(practices) + lote <= 3 y que
   * ningún estudiante posea otra práctica activa; ante cualquier fallo, revierte todo el lote.
   */
  async executeAtomicBulkAssignment(
    input: AtomicBulkAssignmentInput
  ): Promise<AtomicBulkAssignmentPersistenceResult> {
    return prisma.$transaction(async (tx: any) => {
      // 1. Re-verificación transaccional de RN01: COUNT(practices) <= 3
      const existingCompanyPractices = await tx.practice.findMany({
        where: { companyId: input.companyId, deletedAt: null },
      });
      const activeCompanyPractices = (
        Array.isArray(existingCompanyPractices) ? existingCompanyPractices : []
      ).filter(isPracticeActiveForQuota);

      const occupiedSlotsBefore = activeCompanyPractices.length;
      if (occupiedSlotsBefore + input.studentIds.length > MAX_PRACTICES_PER_COMPANY) {
        const err: any = new Error(
          `RN01: La empresa superaría el límite máximo estricto de ${MAX_PRACTICES_PER_COMPANY} practicantes activos.`
        );
        err.code = 'COMPANY_QUOTA_EXCEEDED';
        err.occupiedSlotsBefore = occupiedSlotsBefore;
        throw err;
      }

      // 2. Re-verificación transaccional de RN02: ningún estudiante puede tener práctica activa
      const existingStudentPractices = await tx.practice.findMany({
        where: { studentId: { in: input.studentIds }, deletedAt: null },
      });
      const activeConflict = (
        Array.isArray(existingStudentPractices) ? existingStudentPractices : []
      ).find(isPracticeActiveForQuota);

      if (activeConflict) {
        const err: any = new Error(
          `RN02: El estudiante '${activeConflict.studentId}' ya se encuentra asignado activamente a otra empresa.`
        );
        err.code = 'STUDENT_ALREADY_ASSIGNED';
        err.studentId = activeConflict.studentId;
        throw err;
      }

      // 3. Crear todas las asignaciones de forma atómica con compensación en caso de fallo parcial
      const createdPractices: any[] = [];
      const createdIds: string[] = [];
      const now = new Date();

      try {
        for (const studentId of input.studentIds) {
          const practiceId = crypto.randomUUID();
          const created = await tx.practice.create({
            data: {
              id: practiceId,
              studentId,
              companyId: input.companyId,
              vacancyId: input.vacancyId || null,
              tutorId: input.tutorId || null,
              teacherId: input.teacherId || null,
              directorId: input.directorId,
              currentStatus: 'ASIGNADO_FORMALMENTE' as PracticeStatus,
              startDate: now,
              totalHoursRequired: 320,
              totalHoursCompleted: 0,
              isActive: true,
            },
          });

          createdIds.push(created.id);

          // Auditoría inmutable en practice_status_history
          await tx.practiceStatusHistory.create({
            data: {
              practiceId: created.id,
              fromStatus: 'ASPIRANTE',
              toStatus: 'ASIGNADO_FORMALMENTE',
              changedByUserId: input.directorId,
              notes:
                input.notes ||
                `Asignación visual masiva (HU22 - Lote ${input.batchId}). Cupo empresarial validado (<= ${MAX_PRACTICES_PER_COMPANY}).`,
              metadata: {
                caseOfUse: 'HU22',
                action: 'VISUAL_BULK_ASSIGNMENT',
                batchId: input.batchId,
                companyId: input.companyId,
                batchSize: input.studentIds.length,
                assignedAt: now.toISOString(),
              },
            },
          });

          createdPractices.push(created);
        }
      } catch (err) {
        // Compensación explícita para adaptador REST sin ROLLBACK SQL nativo
        for (const createdId of createdIds) {
          try {
            await tx.practiceStatusHistory.deleteMany({ where: { practiceId: createdId } });
            await tx.practice.delete({ where: { id: createdId } });
          } catch {
            // ignorar fallo de limpieza secundaria
          }
        }
        throw err;
      }

      return {
        createdPractices,
        occupiedSlotsBefore,
        occupiedSlotsAfter: occupiedSlotsBefore + createdPractices.length,
      };
    });
  }
}

export const visualAssignmentRepository = new VisualAssignmentRepository();
