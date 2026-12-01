// ==============================================================================
// SIGETRAP - Servicio de Panel Interactivo de Asignación Visual (HU22)
// Historia de Usuario:
//   HU22 - Panel Interactivo de Asignación Visual (Skills Técnicas/Humanas y Cupo Máx. 3 por Empresa)
// Criterios de Aceptación:
//   - Criterio 1: Visualización diferenciada de Hard Skills y Soft Skills (nombre, código, promedio)
//   - Criterio 2: Deslizamiento / Asignación interactiva por empresa seleccionada
//   - Criterio 3: Regla de tope estricto de 3 practicantes por empresa (bloqueo + mensaje claro)
//   - Criterio 4: Asignación simultánea o múltiple controlada en una única operación atómica
// Reglas de Negocio:
//   - RN01: Límite de capacidad empresarial (máximo estricto 3 practicantes activos simultáneos)
//   - RN02: Estudiante elegible único (máximo 1 empresa activa por estudiante en el periodo)
//   - RN03: Completitud de perfiles ("Perfil por completar" si faltan hard/soft skills)
// ==============================================================================

import crypto from 'crypto';
import {
  VisualAssignmentRepository,
  visualAssignmentRepository,
  isPracticeActiveForQuota,
} from '@/server/repositories/visual-assignment.repository';
import {
  AuthenticatedUser,
  BulkVisualAssignmentRequestDTO,
  BulkVisualAssignmentResultDTO,
  CompanyAssignedInternDTO,
  CompanyQuotaItemDTO,
  CompanyQuotasFilterDTO,
  CompanyQuotasResponseDTO,
  MAX_PRACTICES_PER_COMPANY,
  PracticeStatus,
  VisualAssignmentCandidateDTO,
  VisualAssignmentCandidatesFilterDTO,
  VisualAssignmentCandidatesResponseDTO,
} from '@/types';

export class VisualAssignmentError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    code: string = 'VISUAL_ASSIGNMENT_ERROR',
    statusCode: number = 400,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'VisualAssignmentError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

function normalizeSkillArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item.length > 0)
    )
  );
}

/**
 * Evalúa la completitud del perfil de competencias del estudiante (RN03).
 * Si no tiene parametrizadas habilidades técnicas (hard skills) o humanas (soft skills),
 * retorna el indicador "Perfil por completar".
 */
export function evaluateStudentSkillCompleteness(profile?: {
  technicalSkills?: unknown;
  softSkills?: unknown;
  languages?: unknown;
} | null): {
  technicalSkills: string[];
  softSkills: string[];
  languages: string[];
  isProfileComplete: boolean;
  profileStatus: 'COMPLETO' | 'PERFIL_POR_COMPLETAR';
  profileIndicatorLabel: 'Perfil Completo' | 'Perfil por completar';
} {
  const technicalSkills = normalizeSkillArray(profile?.technicalSkills);
  const softSkills = normalizeSkillArray(profile?.softSkills);
  const languages = normalizeSkillArray(profile?.languages);

  const isProfileComplete = technicalSkills.length > 0 && softSkills.length > 0;

  return {
    technicalSkills,
    softSkills,
    languages,
    isProfileComplete,
    profileStatus: isProfileComplete ? 'COMPLETO' : 'PERFIL_POR_COMPLETAR',
    profileIndicatorLabel: isProfileComplete ? 'Perfil Completo' : 'Perfil por completar',
  };
}

export class VisualAssignmentService {
  constructor(
    private readonly repo: VisualAssignmentRepository = visualAssignmentRepository
  ) {}

  /**
   * GET /api/v1/asignaciones/candidatos-skills
   * Consulta estudiantes elegibles con sus perfiles técnicos (Hard Skills),
   * humanos (Soft Skills) e indicador de completitud (Criterio 1, RN02, RN03).
   */
  async getCandidatesWithSkills(
    filters: VisualAssignmentCandidatesFilterDTO = {},
    actor: AuthenticatedUser
  ): Promise<VisualAssignmentCandidatesResponseDTO> {
    if (
      actor.role !== 'DIRECTOR_PROGRAMA' &&
      actor.role !== 'ADMIN' &&
      actor.role !== 'DOCENTE_PRACTICA'
    ) {
      throw new VisualAssignmentError(
        'Acceso denegado: Únicamente la Dirección de Programa, Comité de Prácticas o Administrador pueden consultar el panel de candidatos y skills (HU22).',
        'FORBIDDEN_OPERATION',
        403
      );
    }

    const [rawStudents, academicPeriod] = await Promise.all([
      this.repo.findStudentsWithSkillProfilesAndPractices(),
      this.repo.getActiveAcademicPeriodCode(),
    ]);

    const mappedAll: VisualAssignmentCandidateDTO[] = rawStudents.map((st: any) => {
      const practices: any[] = Array.isArray(st.practicesAsStudent) ? st.practicesAsStudent : [];
      const activePractice = practices.find(isPracticeActiveForQuota) || null;
      const skillsEval = evaluateStudentSkillCompleteness(st.skillProfile);

      return {
        studentId: st.id,
        name: st.name || 'Estudiante Sin Nombre',
        email: st.email || '',
        studentCode: st.studentCode || null,
        documentNumber: st.documentNumber || null,
        academicAverage:
          typeof st.academicAverage === 'number' && !isNaN(st.academicAverage)
            ? Number(st.academicAverage.toFixed(2))
            : null,
        approvedCredits:
          typeof st.approvedCredits === 'number' && !isNaN(st.approvedCredits)
            ? st.approvedCredits
            : null,
        program: st.program || 'Ingeniería de Sistemas',
        technicalSkills: skillsEval.technicalSkills,
        softSkills: skillsEval.softSkills,
        languages: skillsEval.languages,
        isProfileComplete: skillsEval.isProfileComplete,
        profileStatus: skillsEval.profileStatus,
        profileIndicatorLabel: skillsEval.profileIndicatorLabel,
        isAlreadyAssigned: Boolean(activePractice),
        activePracticeId: activePractice?.id || null,
        activeCompanyId: activePractice?.companyId || null,
        activeCompanyName: activePractice?.company?.businessName || null,
      };
    });

    // RN02: Por defecto, solo se exponen estudiantes elegibles que NO tienen empresa activa
    const eligiblePool = filters.includeAssigned
      ? mappedAll
      : mappedAll.filter((c) => !c.isAlreadyAssigned);

    // Catálogo global de skills disponibles en el pool elegible
    const techSkillsSet = new Set<string>();
    const softSkillsSet = new Set<string>();
    for (const c of eligiblePool) {
      c.technicalSkills.forEach((s) => techSkillsSet.add(s));
      c.softSkills.forEach((s) => softSkillsSet.add(s));
    }

    // Aplicar filtros opcionales
    let filtered = [...eligiblePool];

    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.studentCode && c.studentCode.toLowerCase().includes(q)) ||
          c.email.toLowerCase().includes(q) ||
          c.technicalSkills.some((s) => s.toLowerCase().includes(q)) ||
          c.softSkills.some((s) => s.toLowerCase().includes(q))
      );
    }

    if (filters.technicalSkill && filters.technicalSkill.trim()) {
      const tk = filters.technicalSkill.trim().toLowerCase();
      filtered = filtered.filter((c) =>
        c.technicalSkills.some((s) => s.toLowerCase().includes(tk))
      );
    }

    if (filters.softSkill && filters.softSkill.trim()) {
      const sk = filters.softSkill.trim().toLowerCase();
      filtered = filtered.filter((c) =>
        c.softSkills.some((s) => s.toLowerCase().includes(sk))
      );
    }

    if (filters.profileStatus && filters.profileStatus !== 'TODOS') {
      const normStatus = filters.profileStatus.toUpperCase();
      if (normStatus === 'COMPLETO' || normStatus === 'PERFIL_POR_COMPLETAR') {
        filtered = filtered.filter((c) => c.profileStatus === normStatus);
      }
    }

    if (typeof filters.minAverage === 'number' && !isNaN(filters.minAverage)) {
      filtered = filtered.filter(
        (c) => c.academicAverage !== null && c.academicAverage >= filters.minAverage!
      );
    }

    const completeProfiles = eligiblePool.filter((c) => c.isProfileComplete).length;
    const incompleteProfiles = eligiblePool.length - completeProfiles;

    return {
      items: filtered,
      total: filtered.length,
      summary: {
        totalEligible: eligiblePool.length,
        completeProfiles,
        incompleteProfiles,
        availableTechnicalSkills: Array.from(techSkillsSet).sort(),
        availableSoftSkills: Array.from(softSkillsSet).sort(),
      },
      academicPeriod,
    };
  }

  /**
   * GET /api/v1/asignaciones/empresas-cupos
   * Consulta las empresas receptoras con contador de plazas ocupadas (X / 3)
   * y practicantes actualmente activos en cada empresa (RN01).
   */
  async getCompaniesWithQuotas(
    filters: CompanyQuotasFilterDTO = {},
    actor: AuthenticatedUser
  ): Promise<CompanyQuotasResponseDTO> {
    if (
      actor.role !== 'DIRECTOR_PROGRAMA' &&
      actor.role !== 'ADMIN' &&
      actor.role !== 'DOCENTE_PRACTICA'
    ) {
      throw new VisualAssignmentError(
        'Acceso denegado: No tiene permisos para consultar los cupos empresariales de asignación visual (HU22).',
        'FORBIDDEN_OPERATION',
        403
      );
    }

    const [rawCompanies, academicPeriod] = await Promise.all([
      this.repo.findCompaniesWithActivePractices(),
      this.repo.getActiveAcademicPeriodCode(),
    ]);

    const now = Date.now();
    const mappedAll: CompanyQuotaItemDTO[] = rawCompanies.map((company: any) => {
      const agreements: any[] = Array.isArray(company.agreements) ? company.agreements : [];
      const activeAgreement = agreements.find((ag) => {
        if (ag.status !== 'VIGENTE') return false;
        const end = ag.endDate ? new Date(ag.endDate).getTime() : null;
        return !end || end >= now;
      });

      const activePractices: any[] = Array.isArray(company.activePractices)
        ? company.activePractices
        : [];

      const assignedInterns: CompanyAssignedInternDTO[] = activePractices.map((pr: any) => {
        const st = pr.student || {};
        const skillsEval = evaluateStudentSkillCompleteness(st.skillProfile);
        return {
          practiceId: pr.id,
          studentId: pr.studentId,
          name: st.name || 'Practicante Asignado',
          email: st.email || '',
          studentCode: st.studentCode || null,
          academicAverage:
            typeof st.academicAverage === 'number' && !isNaN(st.academicAverage)
              ? Number(st.academicAverage.toFixed(2))
              : null,
          program: st.program || 'Ingeniería de Sistemas',
          currentStatus: pr.currentStatus || 'ASIGNADO_FORMALMENTE',
          technicalSkills: skillsEval.technicalSkills,
          softSkills: skillsEval.softSkills,
          languages: skillsEval.languages,
          isProfileComplete: skillsEval.isProfileComplete,
          profileIndicatorLabel: skillsEval.profileIndicatorLabel,
          assignedAt: pr.createdAt ? new Date(pr.createdAt).toISOString() : new Date().toISOString(),
        };
      });

      const occupiedSlots = assignedInterns.length;
      const availableSlots = Math.max(0, MAX_PRACTICES_PER_COMPANY - occupiedSlots);

      const availableVacancies = (Array.isArray(company.vacancies) ? company.vacancies : [])
        .filter((v: any) => v.status === 'PUBLICADA' || v.status === 'EN_SELECCION')
        .map((v: any) => ({
          id: v.id,
          title: v.title,
          requirements: v.requirements || '',
          vacanciesCount: Number(v.vacanciesCount) || 1,
        }));

      const availableTutors = (Array.isArray(company.tutors) ? company.tutors : []).map((t: any) => ({
        id: t.id,
        name: t.name,
        email: t.email,
      }));

      return {
        companyId: company.id,
        nit: company.nit || 'N/A',
        businessName: company.businessName || 'Empresa Receptora',
        city: company.city || 'Cúcuta',
        address: company.address || '',
        contactEmail: company.contactEmail || '',
        contactPhone: company.contactPhone || '',
        hasActiveAgreement: Boolean(activeAgreement),
        agreementNumber: activeAgreement?.agreementNumber || null,
        agreementEndDate: activeAgreement?.endDate
          ? new Date(activeAgreement.endDate).toISOString().split('T')[0]
          : null,
        occupiedSlots,
        maxSlots: MAX_PRACTICES_PER_COMPANY,
        availableSlots,
        quotaLabel: `${occupiedSlots} / ${MAX_PRACTICES_PER_COMPANY}`,
        isFull: occupiedSlots >= MAX_PRACTICES_PER_COMPANY,
        assignedInterns,
        availableVacancies,
        availableTutors,
      };
    });

    let filtered = [...mappedAll];

    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.businessName.toLowerCase().includes(q) ||
          c.nit.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
      );
    }

    if (filters.onlyAvailable) {
      filtered = filtered.filter((c) => !c.isFull);
    }

    if (filters.onlyWithActiveAgreement) {
      filtered = filtered.filter((c) => c.hasActiveAgreement);
    }

    const totalOccupiedSlots = mappedAll.reduce((acc, c) => acc + c.occupiedSlots, 0);
    const fullCompanies = mappedAll.filter((c) => c.isFull).length;

    return {
      items: filtered,
      total: filtered.length,
      maxInternsPerCompany: MAX_PRACTICES_PER_COMPANY,
      summary: {
        totalCompanies: mappedAll.length,
        companiesWithAvailableSlots: mappedAll.length - fullCompanies,
        fullCompanies,
        totalOccupiedSlots,
        totalCapacitySlots: mappedAll.length * MAX_PRACTICES_PER_COMPANY,
      },
      academicPeriod,
    };
  }

  /**
   * POST /api/v1/asignaciones/asignar-masivo
   * Endpoint transaccional atómico que valida el cupo estricto (<= 3 por empresa, RN01),
   * valida la unicidad del estudiante en el periodo (RN02) y formaliza la asignación
   * individual o grupal de los practicantes seleccionados (Criterios 2, 3 y 4).
   */
  async assignStudentsBulk(
    dto: BulkVisualAssignmentRequestDTO,
    actor: AuthenticatedUser
  ): Promise<BulkVisualAssignmentResultDTO> {
    // 1. Control RBAC estricto: Directora de Programa / Comité de Prácticas o Administrador
    if (actor.role !== 'DIRECTOR_PROGRAMA' && actor.role !== 'ADMIN') {
      throw new VisualAssignmentError(
        'Acceso denegado: Únicamente la Directora de Programa o el Comité de Prácticas (Administrador) está autorizado para confirmar asignaciones masivas de practicantes (HU22).',
        'FORBIDDEN_OPERATION',
        403
      );
    }

    const companyId = (dto.companyId || dto.empresaId || '').trim();
    if (!companyId) {
      throw new VisualAssignmentError(
        'Debe seleccionar una empresa receptora destino (companyId) para efectuar la asignación.',
        'COMPANY_ID_REQUIRED',
        400
      );
    }

    const rawStudentIds = Array.isArray(dto.studentIds)
      ? dto.studentIds
      : Array.isArray(dto.estudiantesIds)
      ? dto.estudiantesIds
      : [];

    const cleanedIds = rawStudentIds
      .map((id) => (typeof id === 'string' ? id.trim() : ''))
      .filter((id) => id.length > 0);

    if (cleanedIds.length === 0) {
      throw new VisualAssignmentError(
        'Debe seleccionar al menos un estudiante elegible para confirmar la asignación.',
        'STUDENT_IDS_REQUIRED',
        400
      );
    }

    // Validar duplicados explícitos dentro del mismo lote
    const uniqueStudentIds = Array.from(new Set(cleanedIds));
    if (uniqueStudentIds.length !== cleanedIds.length) {
      throw new VisualAssignmentError(
        'La solicitud contiene estudiantes duplicados en el mismo lote de asignación (RN02).',
        'DUPLICATE_STUDENTS_IN_BATCH',
        400
      );
    }

    // 2. Verificar existencia y estado activo de la empresa receptora
    const company = await this.repo.findCompanyByIdWithContext(companyId);
    if (!company || !company.isActive) {
      throw new VisualAssignmentError(
        `No se encontró una empresa receptora activa con el identificador '${companyId}'.`,
        'COMPANY_NOT_FOUND',
        404
      );
    }

    // 3. RN01 & Criterio 3: Regla estricta de tope máximo de 3 practicantes por empresa
    const occupiedSlotsBefore = Array.isArray(company.activePractices)
      ? company.activePractices.length
      : 0;
    const availableSlotsBefore = Math.max(0, MAX_PRACTICES_PER_COMPANY - occupiedSlotsBefore);

    if (occupiedSlotsBefore >= MAX_PRACTICES_PER_COMPANY) {
      throw new VisualAssignmentError(
        `Operación bloqueada (RN01): La empresa '${company.businessName}' ya ha alcanzado su capacidad máxima permitida (${occupiedSlotsBefore}/${MAX_PRACTICES_PER_COMPANY} practicantes activos). No es posible asignar más estudiantes.`,
        'COMPANY_QUOTA_EXCEEDED',
        409,
        {
          companyId: company.id,
          businessName: company.businessName,
          occupiedSlots: occupiedSlotsBefore,
          maxSlots: MAX_PRACTICES_PER_COMPANY,
          availableSlots: 0,
          requestedCount: uniqueStudentIds.length,
          rule: 'RN01',
        }
      );
    }

    if (occupiedSlotsBefore + uniqueStudentIds.length > MAX_PRACTICES_PER_COMPANY) {
      throw new VisualAssignmentError(
        `Operación bloqueada (RN01): La empresa '${company.businessName}' tiene actualmente ${occupiedSlotsBefore}/${MAX_PRACTICES_PER_COMPANY} practicantes activos (solo ${availableSlotsBefore} cupo(s) disponible(s)) y está intentando asignar ${uniqueStudentIds.length} estudiante(s). El límite máximo legal es de ${MAX_PRACTICES_PER_COMPANY} practicantes por empresa.`,
        'COMPANY_QUOTA_EXCEEDED',
        409,
        {
          companyId: company.id,
          businessName: company.businessName,
          occupiedSlots: occupiedSlotsBefore,
          maxSlots: MAX_PRACTICES_PER_COMPANY,
          availableSlots: availableSlotsBefore,
          requestedCount: uniqueStudentIds.length,
          rule: 'RN01',
        }
      );
    }

    // 4. Validar existencia, rol y elegibilidad única (RN02) de TODOS los estudiantes del lote
    const foundStudents = await this.repo.findStudentsByIdsWithContext(uniqueStudentIds);
    const studentById = new Map<string, any>();
    for (const st of foundStudents) {
      studentById.set(st.id, st);
    }

    const missingIds = uniqueStudentIds.filter((id) => !studentById.has(id));
    if (missingIds.length > 0) {
      throw new VisualAssignmentError(
        `No se encontraron los siguientes estudiantes en el sistema: ${missingIds.join(', ')}. La asignación grupal fue cancelada atómicamente.`,
        'STUDENTS_NOT_FOUND',
        404,
        { missingIds }
      );
    }

    for (const studentId of uniqueStudentIds) {
      const student = studentById.get(studentId);
      if (student.role !== 'ESTUDIANTE' || !student.isActive || student.status !== 'ACTIVO') {
        throw new VisualAssignmentError(
          `El usuario '${student.name || studentId}' no es un estudiante elegible activo. La asignación grupal fue cancelada atómicamente.`,
          'INVALID_STUDENT_CANDIDATE',
          400,
          { studentId }
        );
      }

      // RN02: Un estudiante solo puede figurar asignado activamente a una única empresa
      const practices: any[] = Array.isArray(student.practicesAsStudent)
        ? student.practicesAsStudent
        : [];
      const activePractice = practices.find(isPracticeActiveForQuota);
      if (activePractice) {
        throw new VisualAssignmentError(
          `Operación bloqueada (RN02): El estudiante '${student.name}' (${student.studentCode || student.email}) ya se encuentra asignado activamente a una empresa en el periodo lectivo actual. Ningún estudiante del lote fue asignado.`,
          'STUDENT_ALREADY_ASSIGNED',
          409,
          {
            studentId: student.id,
            studentName: student.name,
            activePracticeId: activePractice.id,
            activeCompanyId: activePractice.companyId,
            rule: 'RN02',
          }
        );
      }
    }

    // Resolver tutor empresarial y vacante por defecto si la empresa tiene registrados
    const resolvedTutorId =
      dto.tutorId ||
      (Array.isArray(company.tutors) && company.tutors.length > 0 ? company.tutors[0].id : null);
    const resolvedVacancyId =
      dto.vacancyId ||
      (Array.isArray(company.vacancies) && company.vacancies.length > 0
        ? company.vacancies.find((v: any) => v.status === 'PUBLICADA')?.id || company.vacancies[0].id
        : null);

    const batchId = `ASIG-${new Date().getFullYear()}-${crypto.randomUUID().substring(0, 8).toUpperCase()}`;
    const notes = (dto.notes || dto.observaciones || '').trim() || undefined;

    // 5. Ejecutar persistencia atómica (Criterio 4)
    try {
      const persistence = await this.repo.executeAtomicBulkAssignment({
        batchId,
        companyId: company.id,
        studentIds: uniqueStudentIds,
        directorId: actor.id,
        vacancyId: resolvedVacancyId,
        tutorId: resolvedTutorId,
        teacherId: dto.teacherId || null,
        notes,
      });

      const occupiedSlotsAfter = persistence.occupiedSlotsAfter;
      const availableSlotsAfter = Math.max(0, MAX_PRACTICES_PER_COMPANY - occupiedSlotsAfter);

      const assignedPractices = persistence.createdPractices.map((pr: any) => {
        const student = studentById.get(pr.studentId) || {};
        const skillsEval = evaluateStudentSkillCompleteness(student.skillProfile);
        return {
          practiceId: pr.id,
          studentId: pr.studentId,
          studentName: student.name || 'Estudiante Asignado',
          studentCode: student.studentCode || null,
          academicAverage:
            typeof student.academicAverage === 'number'
              ? Number(student.academicAverage.toFixed(2))
              : null,
          currentStatus: (pr.currentStatus || 'ASIGNADO_FORMALMENTE') as PracticeStatus,
          technicalSkills: skillsEval.technicalSkills,
          softSkills: skillsEval.softSkills,
          isProfileComplete: skillsEval.isProfileComplete,
          assignedAt: pr.createdAt
            ? new Date(pr.createdAt).toISOString()
            : new Date().toISOString(),
        };
      });

      return {
        batchId,
        company: {
          id: company.id,
          businessName: company.businessName,
          nit: company.nit,
          occupiedSlotsBefore: persistence.occupiedSlotsBefore,
          occupiedSlotsAfter,
          maxSlots: MAX_PRACTICES_PER_COMPANY,
          availableSlotsAfter,
          quotaLabel: `${occupiedSlotsAfter} / ${MAX_PRACTICES_PER_COMPANY}`,
          isFull: occupiedSlotsAfter >= MAX_PRACTICES_PER_COMPANY,
        },
        assignedCount: assignedPractices.length,
        assignedPractices,
        assignedBy: {
          id: actor.id,
          name: actor.name,
          email: actor.email,
          role: actor.role,
        },
        atomicTransaction: true,
        message:
          assignedPractices.length === 1
            ? `Se formalizó exitosamente la asignación de 1 practicante a '${company.businessName}' (Cupo actual: ${occupiedSlotsAfter}/${MAX_PRACTICES_PER_COMPANY}).`
            : `Asignación grupal atómica exitosa (${batchId}): Se formalizaron ${assignedPractices.length} practicantes en '${company.businessName}' (Cupo actual: ${occupiedSlotsAfter}/${MAX_PRACTICES_PER_COMPANY}).`,
      };
    } catch (error: any) {
      if (error instanceof VisualAssignmentError) throw error;

      // Traducir violaciones de trigger PostgreSQL RN01/RN02
      if (
        error?.code === 'COMPANY_QUOTA_EXCEEDED' ||
        error?.pgCode === '23514' ||
        String(error?.message || '').includes('chk_company_max_three_active_practices')
      ) {
        throw new VisualAssignmentError(
          `Operación bloqueada (RN01): La empresa '${company.businessName}' ha alcanzado su capacidad máxima permitida de ${MAX_PRACTICES_PER_COMPANY} practicantes activos simultáneos.`,
          'COMPANY_QUOTA_EXCEEDED',
          409,
          { companyId: company.id, maxSlots: MAX_PRACTICES_PER_COMPANY, rule: 'RN01' }
        );
      }

      if (
        error?.code === 'STUDENT_ALREADY_ASSIGNED' ||
        error?.code === 'P2002' ||
        String(error?.message || '').includes('uq_practices_active_student')
      ) {
        throw new VisualAssignmentError(
          'Operación bloqueada (RN02): Uno o más estudiantes seleccionados ya cuentan con una asignación activa en otra empresa. La transacción fue revertida atómicamente.',
          'STUDENT_ALREADY_ASSIGNED',
          409,
          { rule: 'RN02' }
        );
      }

      throw error;
    }
  }
}

let visualAssignmentServiceInstance: VisualAssignmentService = new VisualAssignmentService();

export function getVisualAssignmentService(): VisualAssignmentService {
  return visualAssignmentServiceInstance;
}

export function setVisualAssignmentServiceInstance(service: VisualAssignmentService): void {
  visualAssignmentServiceInstance = service;
}

export const visualAssignmentService = visualAssignmentServiceInstance;
