// ==============================================================================
// SIGETRAP - Definiciones de Tipos Globales y DTOs de Dominio
// ==============================================================================

export type UserStatus = 'ACTIVO' | 'INACTIVO' | 'PENDIENTE' | 'BLOQUEADO';

export type Role =
  | 'DIRECTOR_PROGRAMA'
  | 'ESTUDIANTE'
  | 'DOCENTE_PRACTICA'
  | 'TUTOR_EMPRESARIAL'
  | 'ADMIN';

export type AgreementStatus =
  | 'BORRADOR'
  | 'EN_TRAMITE'
  | 'PENDIENTE_JURIDICA_UFPS'
  | 'OBSERVADO_JURIDICA'
  | 'APROBADO_JURIDICA'
  | 'VIGENTE'
  | 'VENCIDO'
  | 'CANCELADO';

export type AgreementPrerequisiteDocumentType =
  | 'BORRADOR_MINUTA'
  | 'REPRESENTANTE_DIRECTIVA'
  | 'ANTECEDENTES_LEGALES';

export const REQUIRED_AGREEMENT_PREREQUISITES: readonly AgreementPrerequisiteDocumentType[] = [
  'BORRADOR_MINUTA',
  'REPRESENTANTE_DIRECTIVA',
  'ANTECEDENTES_LEGALES',
] as const;

export type AgreementPrerequisiteVerificationStatus =
  | 'PENDIENTE'
  | 'VERIFICADO'
  | 'OBSERVADO';

export type JuridicaDecisionType = 'APROBADO' | 'DEVUELTO';

export type VacancyStatus =
  | 'BORRADOR'
  | 'PUBLICADA'
  | 'EN_SELECCION'
  | 'CUBIERTA'
  | 'CANCELADA';

export type PostulacionEstadoDomain =
  | 'Pendiente'
  | 'En Revisión'
  | 'Preseleccionado'
  | 'Aceptado'
  | 'Rechazado';

export const DOMAIN_APPLICATION_STATUSES: readonly PostulacionEstadoDomain[] = [
  'Pendiente',
  'En Revisión',
  'Preseleccionado',
  'Aceptado',
  'Rechazado',
] as const;

export type ApplicationStatus =
  | 'POSTULADO'
  | 'PRESENTADO'
  | 'PENDIENTE'
  | 'EN_REVISION'
  | 'PRESELECCIONADO'
  | 'ACEPTADO'
  | 'RECHAZADO'
  | 'CANCELADO'
  | PostulacionEstadoDomain;

export type PracticaFormativaEstadoDomain =
  | 'En Trámite'
  | 'Formalizada'
  | 'En Curso'
  | 'Finalizada'
  | 'Cancelada';

export const DOMAIN_PRACTICE_FORMALIZATION_STATUSES: readonly PracticaFormativaEstadoDomain[] = [
  'En Trámite',
  'Formalizada',
  'En Curso',
  'Finalizada',
  'Cancelada',
] as const;

export type PlanTrabajoEstadoDomain =
  | 'Pendiente'
  | 'En Revisión'
  | 'Aprobado'
  | 'Rechazado';

export type PracticeStatus =
  | 'ASPIRANTE'
  | 'POSTULADO'
  | 'PRESENTADO_A_EMPRESA'
  | 'REUBICACION_PENDIENTE'
  | 'EN_TRASLADO_EMPRESARIAL'
  | 'ACEPTADO_ARL_PENDIENTE'
  | 'ASIGNADO_FORMALMENTE'
  | 'PLAN_EN_REVISION'
  | 'PRACTICA_EN_EJECUCION'
  | 'EVALUACION_PENDIENTE'
  | 'FINALIZADA'
  | 'CERRADA';

export type WorkPlanStatus =
  | 'BORRADOR'
  | 'EN_REVISION'
  | 'APROBADO_TUTOR'
  | 'APROBADO_DOCENTE'
  | 'APROBADO_DUAL'
  | 'RECHAZADO';

export type ReportType = 'INICIAL' | 'PARCIAL' | 'FINAL';
export type ReportStatus = 'PENDIENTE' | 'ENTREGADO' | 'APROBADO' | 'DEVUELTO_CORRECCIONES';
export type EvaluationType = 'PARCIAL_TUTOR' | 'FINAL_TUTOR' | 'FINAL_DOCENTE';

// ------------------------------------------------------------------------------
// Sesión y Token JWT
// ------------------------------------------------------------------------------

export interface UserJwtPayload {
  userId: string;
  email: string;
  role: Role;
  name: string;
  status: UserStatus;
  tokenVersion: number;
  companyId?: string | null;
  studentCode?: string | null;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
  name: string;
  status: UserStatus;
  tokenVersion: number;
  companyId?: string | null;
  studentCode?: string | null;
}

// ------------------------------------------------------------------------------
// DTOs de Gestión de Usuarios (HU01)
// ------------------------------------------------------------------------------

export interface CreateUserDTO {
  email: string;
  password: string;
  name: string;
  documentType?: string;
  documentNumber: string;
  phone?: string;
  role: Role;
  studentCode?: string;
  academicAverage?: number;
  approvedCredits?: number;
  program?: string;
  companyId?: string;
  status?: UserStatus;
}

export interface EnableUserByDocumentDTO {
  documentNumber: string;
  documentType?: string;
  email: string;
  name?: string;
  password?: string;
  role?: Role;
  studentCode?: string;
  academicAverage?: number;
  approvedCredits?: number;
  phone?: string;
}

export interface VerifyUserIdentityDTO {
  documentNumber: string;
  email?: string;
}

export interface UserResponseDTO {
  id: string;
  email: string;
  name: string;
  documentType: string;
  documentNumber: string;
  phone: string | null;
  role: Role;
  status: UserStatus;
  isActive: boolean;
  studentCode: string | null;
  academicAverage?: number | null;
  approvedCredits?: number | null;
  program: string;
  companyId: string | null;
  company?: {
    id: string;
    businessName: string;
    nit: string;
  } | null;
  activePractice?: {
    id: string;
    currentStatus: PracticeStatus;
    transferStatus?: string | null;
    estadoDomain?: PracticaFormativaEstadoDomain;
    academicPeriod?: string | null;
    companyId?: string | null;
    companyName?: string | null;
    vacancyTitle?: string | null;
    teacherId?: string | null;
    teacherName?: string | null;
    teacherEmail?: string | null;
    tutorId?: string | null;
    tutorName?: string | null;
    tutorEmail?: string | null;
    tutorCargo?: string | null;
    workPlanId?: string | null;
    workPlanStatus?: string | null;
    startDate?: Date | string | null;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserFilterDTO {
  role?: Role;
  status?: UserStatus;
  search?: string;
  page?: number;
  limit?: number;
}

export interface DeactivateUserResponseDTO {
  id: string;
  email: string;
  name: string;
  status: UserStatus;
  isActive: boolean;
  message: string;
  deactivatedAt: Date;
}

// ------------------------------------------------------------------------------
// DTOs de Gestión y Radicación de Empresas Receptoras (HU07)
// ------------------------------------------------------------------------------

export interface CreateCompanyDTO {
  nit: string;
  businessName: string;
  legalRepresentative: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  city: string;
  isActive?: boolean;
}

export interface UpdateCompanyDTO {
  businessName?: string;
  legalRepresentative?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  city?: string;
  isActive?: boolean;
}

export interface CompanyResponseDTO {
  id: string;
  nit: string;
  businessName: string;
  legalRepresentative: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  city: string;
  isActive: boolean;
  agreementsCount?: number;
  activeAgreement?: {
    id: string;
    agreementNumber: string;
    status: AgreementStatus;
    startDate: Date;
    endDate: Date;
    documentUrl?: string | null;
  } | null;
  latestAgreement?: {
    id: string;
    agreementNumber: string;
    status: AgreementStatus;
    startDate: Date;
    endDate: Date;
    documentUrl?: string | null;
    juridicaRadicadoNumber?: string | null;
    juridicaApprovalDate?: Date | null;
  } | null;
  tutorsCount?: number;
  practicesCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CompanyFilterDTO {
  search?: string;
  city?: string;
  isActive?: boolean;
  page?: number;
  limit?: number;
}

export interface VerifyNitDTO {
  nit: string;
}

// ------------------------------------------------------------------------------
// DTOs de Máquina de Estados y Transiciones
// ------------------------------------------------------------------------------

export interface TransitionPracticeRequestDTO {
  toStatus: PracticeStatus;
  notes?: string;
  arlSupportUrl?: string; // Requerido para pasar a ASIGNADO_FORMALMENTE (RN-06)
  presentationLetterUrl?: string; // Para PRESENTADO_A_EMPRESA (RN-02)
  rejectionReason?: string; // Para REUBICACION_PENDIENTE
  metadata?: Record<string, unknown>;
}

export interface WorkPlanApprovalDTO {
  approved: boolean;
  feedback?: string;
}

export interface TransitionResult {
  success: boolean;
  practiceId: string;
  previousStatus: PracticeStatus;
  currentStatus: PracticeStatus;
  transitionTimestamp: Date;
  message: string;
}

// ------------------------------------------------------------------------------
// DTOs de Postulación de Estudiantes a Vacantes y Elegibilidad
// ------------------------------------------------------------------------------

export interface StudentEligibilityDTO {
  isEligible: boolean;
  studentId: string;
  studentName: string;
  studentCode: string | null;
  approvedCredits: number | null;
  academicAverage: number | null;
  requiredCredits: number;
  minimumAverage: number;
  hasActivePractice: boolean;
  activePracticeStatus?: PracticeStatus | null;
  reasons: string[];
  program: string;
  planName: string | null;
  planSource: 'PLAN_DE_ESTUDIOS' | 'VALORES_POR_DEFECTO';
  missingCredits: number;
  checkedAt: string;
}

export interface VacancyResponseDTO {
  id: string;
  companyId: string;
  title: string;
  description: string;
  requirements: string;
  program: string;
  academicPeriod: string | null;
  vacanciesCount: number;
  status: VacancyStatus;
  startDate?: Date | null;
  endDate?: Date | null;
  company: {
    id: string;
    businessName: string;
    nit: string;
    city: string;
    hasActiveAgreement: boolean;
    agreementNumber?: string | null;
  };
  applicationsCount: number;
  availableSlots: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface VacancyFilterDTO {
  search?: string;
  city?: string;
  status?: VacancyStatus;
  program?: string;
  academicPeriod?: string;
  companyId?: string;
  page?: number;
  limit?: number;
}

export interface CreateVacancyDTO {
  companyId?: string;
  title: string;
  description: string;
  requirements: string;
  program?: string;
  academicPeriod?: string;
  vacanciesCount: number;
  status?: VacancyStatus;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
}

export interface UpdateVacancyDTO {
  title?: string;
  description?: string;
  requirements?: string;
  program?: string;
  academicPeriod?: string;
  vacanciesCount?: number;
  status?: VacancyStatus;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
}

export interface ApplyVacancyDTO {
  vacancyId: string;
  cvUrl: string; // Hoja de vida (PDF / Enlace)
  notes?: string;
}

export interface ApplicationResponseDTO {
  id: string;
  vacancyId: string;
  studentId: string;
  status: ApplicationStatus;
  cvUrl: string | null;
  presentationLetterUrl?: string | null;
  rejectionReason?: string | null;
  practiceId?: string | null;
  practiceStatus?: PracticeStatus | null;
  vacancy?: {
    id: string;
    title: string;
    description?: string;
    requirements?: string;
    company: {
      id: string;
      businessName: string;
      city: string;
    };
  };
  student?: {
    id: string;
    name: string;
    email: string;
    studentCode: string | null;
    academicAverage?: number | null;
    approvedCredits?: number | null;
  };
  updatedById?: string | null;
  updatedBy?: {
    id: string;
    name: string;
    email: string;
    role: Role;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateApplicationStatusDTO {
  status?: string;
  estado?: string;
  notes?: string;
  rejectionReason?: string;
}

export interface ApplicationStatusUpdateResultDTO {
  id: string;
  vacancyId: string;
  studentId: string;
  previousStatus: string;
  newStatus: string;
  status: ApplicationStatus;
  updatedAt: Date;
  updatedById: string;
  updatedByName?: string;
  rejectionReason?: string | null;
  practiceId?: string | null;
  practiceStatus?: PracticeStatus | null;
  message: string;
}

// ------------------------------------------------------------------------------
// DTOs de Vinculación de Tutores Empresariales (HU09 / CU09)
// ------------------------------------------------------------------------------

export type TutorEstadoDomain = 'Activo' | 'Inactivo';

export interface CreateCompanyTutorDTO {
  // Campos en español (Dominio CU09) y en inglés (API estándar)
  nombre?: string;
  name?: string;
  cargo?: string;
  position?: string;
  correo?: string;
  correoInstitucional?: string;
  email?: string;
  documento?: string;
  documentNumber?: string;
  tipoDocumento?: string;
  documentType?: string;
  telefono?: string;
  phone?: string;
  empresaId?: string;
  companyId?: string;
  password?: string;
}

export interface CompanyTutorResponseDTO {
  id: string;
  usuarioId: string;
  userId: string;
  empresaId: string;
  companyId: string;
  nombre: string;
  name: string;
  cargo: string;
  position: string;
  correo: string;
  email: string;
  tipoDocumento: string;
  documentType: string;
  documento: string;
  documentNumber: string;
  telefono: string | null;
  phone: string | null;
  role: Role;
  estado: TutorEstadoDomain;
  status: TutorEstadoDomain;
  userStatus: UserStatus;
  isActive: boolean;
  company?: {
    id: string;
    businessName: string;
    nit: string;
    city?: string;
    isActive: boolean;
  } | null;
  assignedPracticesCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CompanyTutorFilterDTO {
  companyId?: string;
  empresaId?: string;
  onlyActive?: boolean;
  search?: string;
}

export interface AssignPracticeEvaluatorDTO {
  tutorId?: string;
  supervisorId?: string;
  evaluadorId?: string;
  teacherId?: string;
  docenteId?: string;
  notes?: string;
}

export interface PracticeEvaluatorAssignmentResultDTO {
  practiceId: string;
  studentId: string;
  companyId: string;
  tutorId: string;
  tutor: {
    id: string;
    name: string;
    nombre: string;
    cargo: string;
    position: string;
    email: string;
    correo: string;
    documentNumber: string;
    documento: string;
    estado: TutorEstadoDomain;
  };
  teacherId?: string | null;
  currentStatus: PracticeStatus;
  updatedAt: Date;
  message: string;
}

// ------------------------------------------------------------------------------
// DTOs de Formalización de la Práctica Empresarial (HU13 / CU13)
// ------------------------------------------------------------------------------

export interface WorkPlanFormalizationInputDTO {
  id?: string;
  status?: string;
  estado?: string;
  objectives?: string;
  objetivos?: string;
  methodology?: string;
  metodologia?: string;
  schedule?: unknown;
  cronograma?: unknown;
  documentUrl?: string;
  documentoUrl?: string;
  tutorApproved?: boolean;
  aprobadoTutorExterno?: boolean;
  teacherApproved?: boolean;
  aprobadoTutorDocente?: boolean;
  feedback?: string;
}

export interface FormalizePracticeDTO {
  // Identificador de práctica existente (si aplica)
  practiceId?: string;
  practicaId?: string;
  id?: string;

  // Estudiante (fk_practica_estudiante)
  studentId?: string;
  estudianteId?: string;

  // Empresa receptora
  companyId?: string;
  empresaId?: string;
  vacancyId?: string;
  plazaId?: string;

  // Tutor docente asignado (fk_practica_docente -> docentes_tutores)
  teacherId?: string | null;
  docenteTutorId?: string | null;
  tutorDocenteId?: string | null;
  docenteId?: string | null;

  // Tutor externo vinculado (fk_practica_tutor_ext -> tutores_empresariales)
  tutorId?: string | null;
  tutorExternoId?: string | null;
  tutorEmpresarialId?: string | null;

  // Plan de trabajo aprobado (fk_practica_plan_trabajo -> planes_trabajo)
  workPlanId?: string | null;
  planTrabajoId?: string | null;
  workPlanStatus?: string | null;
  estadoPlanTrabajo?: string | null;
  workPlan?: WorkPlanFormalizationInputDTO | null;
  planTrabajo?: WorkPlanFormalizationInputDTO | null;

  // Periodo lectivo vigente (uq_estudiante_practica_periodo)
  academicPeriod?: string;
  periodoLectivo?: string;
  periodo?: string;

  // Estado de la práctica formativa (chk_estado_practica)
  estado?: string;
  status?: string;

  // Fechas, horas y soportes
  startDate?: string | Date;
  fechaInicio?: string | Date;
  endDate?: string | Date;
  fechaFin?: string | Date;
  totalHoursRequired?: number;
  horasRequeridas?: number;
  arlSupportUrl?: string;
  presentationLetterUrl?: string;
  notes?: string;
  observaciones?: string;

  // HU17: Cobertura ARL institucional predeterminada o excepción empresa receptora
  arlCoverageMode?: ArlCoverageMode;
  arlEntityName?: string;
  arlPolicyNumber?: string;
  arlNitTomador?: string;
  arlSettingId?: string;
}

export interface FormalizePracticeResponseDTO {
  id: string;
  practiceId: string;
  estudianteId: string;
  studentId: string;
  empresaId: string;
  companyId: string;
  docenteTutorId: string;
  teacherId: string;
  tutorExternoId: string;
  tutorId: string;
  planTrabajoId: string;
  workPlanId: string;
  coordinadorId: string;
  directorId: string;
  periodoLectivo: string;
  academicPeriod: string;
  estado: PracticaFormativaEstadoDomain;
  status: PracticaFormativaEstadoDomain;
  currentStatus: PracticeStatus;
  fechaInicio: Date;
  startDate: Date;
  fechaFin: Date | null;
  endDate: Date | null;
  fechaFormalizacion: Date;
  formalizedAt: Date;
  horasRequeridas: number;
  totalHoursRequired: number;
  student?: {
    id: string;
    name: string;
    nombre: string;
    email: string;
    studentCode?: string | null;
    documentNumber?: string;
    program?: string;
  };
  teacher?: {
    id: string;
    name: string;
    nombre: string;
    email: string;
    correo: string;
  };
  tutor?: {
    id: string;
    name: string;
    nombre: string;
    email: string;
    correo: string;
    cargo?: string;
  };
  workPlan?: {
    id: string;
    estado: PlanTrabajoEstadoDomain;
    status: WorkPlanStatus;
    objectives: string;
    methodology: string;
    tutorApproved: boolean;
    teacherApproved: boolean;
  };
  company?: {
    id: string;
    businessName: string;
    razonSocial: string;
    nit: string;
  };
  isNew: boolean;
  arlCoverage?: {
    mode: ArlCoverageMode;
    entityName: string;
    policyNumber: string | null;
    nitTomador: string | null;
    settingId: string | null;
    isInstitutionalDefault: boolean;
  };
  message: string;
  createdAt: Date;
  updatedAt: Date;
}

// ------------------------------------------------------------------------------
// Estructuras de Respuesta API Estandarizadas
// ------------------------------------------------------------------------------

export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
}

// ------------------------------------------------------------------------------
// DTOs y Dominio de Seguimiento y Control de Prácticas (CU14: Entrega de Informes de Avance y Bitácoras)
// ------------------------------------------------------------------------------

export type InformeEstadoDomain =
  | 'Borrador'
  | 'Radicado'
  | 'En Revisión'
  | 'Aprobado'
  | 'Rechazado';

export const DOMAIN_INFORME_STATUSES: InformeEstadoDomain[] = [
  'Borrador',
  'Radicado',
  'En Revisión',
  'Aprobado',
  'Rechazado',
];

// Estados de práctica activos para radicación (Criterio 1 y Criterio 3)
export const ACTIVE_PRACTICE_STATUSES = [
  'ASIGNADO_FORMALMENTE',
  'PRACTICA_EN_EJECUCION',
  'ACEPTADO_ARL_PENDIENTE',
  'Formalizada',
  'En Curso',
] as const;

// Estados de práctica no activos (Criterio 3)
export const INACTIVE_PRACTICE_STATUSES = [
  'ASPIRANTE',
  'POSTULADO',
  'PRESENTADO_A_EMPRESA',
  'REUBICACION_PENDIENTE',
  'PLAN_EN_REVISION',
  'EVALUACION_PENDIENTE',
  'FINALIZADA',
  'CERRADA',
  'CANCELADO',
  'Finalizada',
  'Cancelada',
  'En Trámite',
] as const;

export interface RadicarInformeDTO {
  practicaId?: string;
  practiceId?: string;
  horasEjecutadas?: number;
  horas_ejecutadas?: number;
  horas?: number;
  descripcionActividades?: string;
  descripcion_actividades?: string;
  actividades?: string;
  tipo?: string;
  estado?: string;
  periodoInicio?: string | Date;
  periodoFin?: string | Date;
  documentUrl?: string;
  documento_url?: string;
  archivosAdjuntos?: Array<{
    nombreArchivo: string;
    urlArchivo: string;
    tipoMime?: string;
    tamanoBytes?: number;
  }>;
  observaciones?: string;
}

export interface AttachmentDTO {
  id: string;
  entidadTipo: string;
  entidadId: string;
  nombreArchivo: string;
  urlArchivo: string;
  tipoMime?: string | null;
  tamanoBytes?: number | string | bigint | null;
  createdAt: Date | string;
}

export interface FollowUpLogDTO {
  id: string;
  informeId?: string | null;
  practicaId: string;
  estudianteId: string;
  fechaActividad: Date | string;
  descripcionActividades: string;
  horasEjecutadas: number;
  observaciones?: string | null;
  createdAt: Date | string;
}

export interface AdvanceReportResponseDTO {
  id: string;
  practicaId: string;
  estudianteId: string;
  tipo: string;
  estado: InformeEstadoDomain;
  horasEjecutadas: number;
  descripcionActividades: string;
  periodoInicio?: Date | string | null;
  periodoFin?: Date | string | null;
  fechaEntrega: Date | string;
  revisadoPorId?: string | null;
  observaciones?: string | null;
  revisadoAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  bitacora?: FollowUpLogDTO;
  bitacoras?: FollowUpLogDTO[];
  archivos?: AttachmentDTO[];
  practice?: {
    id: string;
    currentStatus: string;
    totalHoursRequired: number;
    totalHoursCompleted: number;
  };
}

export interface RadicarInformeResultDTO {
  informe: AdvanceReportResponseDTO;
  bitacora: FollowUpLogDTO;
  horasReportadas: number;
  totalHorasAcumuladas: number;
  fechaEntrega: Date | string;
  mensaje: string;
}


// ------------------------------------------------------------------------------
// DTOs y Dominio de Apertura y Configuración de Periodos Lectivos (HU05 / CU02)
// Entidad BD: periodos_academicos (Restricción SQL: chk_fechas_periodo)
// ------------------------------------------------------------------------------

export type PeriodoAcademicoEstadoDomain =
  | 'Abierto'
  | 'En Configuración'
  | 'Cerrado';

export const DOMAIN_ACADEMIC_PERIOD_STATUSES: readonly PeriodoAcademicoEstadoDomain[] = [
  'Abierto',
  'En Configuración',
  'Cerrado',
] as const;

export interface CreateAcademicPeriodDTO {
  // Campos en español (Dominio HU05 / CU02) y en inglés (API estándar)
  codigo?: string;
  code?: string;
  periodo?: string;
  nombre?: string;
  name?: string;
  descripcion?: string;
  description?: string;

  // Fechas de vigencia del periodo lectivo (chk_fechas_periodo: fecha_fin > fecha_inicio)
  fecha_inicio?: string | Date;
  fechaInicio?: string | Date;
  startDate?: string | Date;

  fecha_fin?: string | Date;
  fechaFin?: string | Date;
  endDate?: string | Date;

  // Ventana temporal para convocatorias (opcional)
  fecha_inicio_convocatorias?: string | Date | null;
  fechaInicioConvocatorias?: string | Date | null;
  vacanciesStartDate?: string | Date | null;

  fecha_fin_convocatorias?: string | Date | null;
  fechaFinConvocatorias?: string | Date | null;
  vacanciesEndDate?: string | Date | null;

  // Ventana temporal para informes (opcional)
  fecha_inicio_informes?: string | Date | null;
  fechaInicioInformes?: string | Date | null;
  reportsStartDate?: string | Date | null;

  fecha_fin_informes?: string | Date | null;
  fechaFinInformes?: string | Date | null;
  reportsEndDate?: string | Date | null;

  // Estado y vigencia
  estado?: string;
  status?: string;
  activo?: boolean;
  isActive?: boolean;
}

export interface UpdateAcademicPeriodDTO {
  codigo?: string;
  code?: string;
  nombre?: string;
  name?: string;
  descripcion?: string | null;
  description?: string | null;

  fecha_inicio?: string | Date;
  fechaInicio?: string | Date;
  startDate?: string | Date;

  fecha_fin?: string | Date;
  fechaFin?: string | Date;
  endDate?: string | Date;

  fecha_inicio_convocatorias?: string | Date | null;
  fechaInicioConvocatorias?: string | Date | null;
  vacanciesStartDate?: string | Date | null;

  fecha_fin_convocatorias?: string | Date | null;
  fechaFinConvocatorias?: string | Date | null;
  vacanciesEndDate?: string | Date | null;

  fecha_inicio_informes?: string | Date | null;
  fechaInicioInformes?: string | Date | null;
  reportsStartDate?: string | Date | null;

  fecha_fin_informes?: string | Date | null;
  fechaFinInformes?: string | Date | null;
  reportsEndDate?: string | Date | null;

  estado?: string;
  status?: string;
  activo?: boolean;
  isActive?: boolean;
}

export interface AcademicPeriodResponseDTO {
  id: string;
  codigo: string;
  code: string;
  nombre: string;
  name: string;
  descripcion: string | null;
  description: string | null;
  fecha_inicio: Date;
  fechaInicio: Date;
  startDate: Date;
  fecha_fin: Date;
  fechaFin: Date;
  endDate: Date;
  fecha_inicio_convocatorias: Date | null;
  fechaInicioConvocatorias: Date | null;
  vacanciesStartDate: Date | null;
  fecha_fin_convocatorias: Date | null;
  fechaFinConvocatorias: Date | null;
  vacanciesEndDate: Date | null;
  fecha_inicio_informes: Date | null;
  fechaInicioInformes: Date | null;
  reportsStartDate: Date | null;
  fecha_fin_informes: Date | null;
  fechaFinInformes: Date | null;
  reportsEndDate: Date | null;
  estado: PeriodoAcademicoEstadoDomain;
  status: PeriodoAcademicoEstadoDomain;
  activo: boolean;
  isActive: boolean;
  enVigencia: boolean;
  isCurrentlyValid: boolean;
  creadoPorId: string | null;
  createdById: string | null;
  createdBy?: {
    id: string;
    name: string;
    email: string;
    role?: Role;
  } | null;
  createdAt: Date;
  updatedAt: Date;
  message?: string;
}

export interface AcademicPeriodFilterDTO {
  search?: string;
  estado?: string;
  status?: string;
  activo?: boolean;
  isActive?: boolean;
  onlyVigente?: boolean;
  page?: number;
  limit?: number;
}


// ==============================================================================
// DTOs de Liquidación y Cierre Académico de Prácticas
// Módulo: Liquidación y Cierre de Práctica Formativa
// ==============================================================================

export type LiquidationApprovalStatus = 'APROBADO' | 'REPROBADO';

export interface EvaluationBreakdownItem {
  type: string;
  label: string;
  weightPercentage: number;
  score: number | null;
  weightedScore: number | null;
  evaluatorName: string | null;
  evaluatorRole: string | null;
  isCompleted: boolean;
  qualitativeComments?: string | null;
  date?: Date | string | null;
}

export interface HoursBreakdownItem {
  weightPercentage: number;
  requiredHours: number;
  completedHours: number;
  isCompleted: boolean;
  score: number;
  weightedScore: number;
}

export interface LiquidationPrerequisiteItem {
  code: string;
  title: string;
  description: string;
  isMet: boolean;
  details?: string;
}

export interface LiquidationSummaryDTO {
  practiceId: string;
  student: {
    id: string;
    name: string;
    email: string;
    studentCode: string | null;
    program: string;
    documentNumber: string | null;
  };
  company: {
    id: string;
    businessName: string;
    nit: string;
  };
  teacher: {
    id: string;
    name: string;
    email: string;
  } | null;
  tutor: {
    id: string;
    name: string;
    email: string;
  } | null;
  vacancyTitle: string | null;
  periodName: string | null;
  currentStatus: string;
  isAlreadyLiquidated: boolean;
  liquidationDate?: Date | string | null;
  actaNumber?: string | null;
  evaluationsBreakdown: EvaluationBreakdownItem[];
  hoursBreakdown: HoursBreakdownItem;
  cumulativeFinalScore: number;
  approvalStatus: LiquidationApprovalStatus;
  prerequisites: LiquidationPrerequisiteItem[];
  isLiquidable: boolean;
  missingRequirements: string[];
}

export interface LiquidarPracticaDTO {
  observations?: string;
  academicResolutionNumber?: string;
  forceGrade?: number;
}

export interface LiquidationResultDTO {
  practiceId: string;
  studentId: string;
  studentName: string;
  finalScore: number;
  approvalStatus: LiquidationApprovalStatus;
  actaNumber: string;
  liquidationDate: Date | string;
  liquidatedBy: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  message: string;
  actaDownloadUrl: string;
  curriculumTransferred: boolean;
  notificationsSent: {
    student: boolean;
    tutor: boolean;
    teacher: boolean;
  };
}

// ==============================================================================
// DTOs de Monitoreo y Alertas Automáticas de ARL Estudiante
// Reglas de Negocio: RN01 (Chequeo Diario), RN02 (Pendiente de Revisión), RN03 (Inactividad Labores Presenciales)
// ==============================================================================

export type ArlStatus =
  | 'VIGENTE'
  | 'PROXIMO_A_VENCER'
  | 'VENCIDO'
  | 'SIN_AFILIACION'
  | 'PENDIENTE_REVISION';

export type ArlSemaphoreLabel =
  | 'Vigente'
  | 'Próximo a vencer'
  | 'Vencido'
  | 'Sin Afiliación'
  | 'Pendiente de revisión';

export type ArlAlertSeverity = 'CRITICA' | 'ALTA' | 'PREVENTIVA' | 'INFORMATIVA' | 'NINGUNA';

export type ArlAlertType =
  | 'FALTA_AFILIACION_PRE_INICIO'
  | 'PROXIMO_VENCIMIENTO_15_DIAS'
  | 'PROXIMO_VENCIMIENTO_5_DIAS'
  | 'ARL_VENCIDA'
  | 'PENDIENTE_VALIDACION'
  | 'SIN_ALERTA';

export interface ArlNotificationPayload {
  recipientEmail: string;
  recipientRole: 'ESTUDIANTE' | 'DIRECTOR_PROGRAMA';
  subject: string;
  templateType: 'PREVENTIVE_RENEWAL' | 'CRITICAL_EXPIRATION_OR_MISSING';
  htmlBody: string;
  textBody: string;
  sentAt: string;
}

export interface ArlStudentAlertItemDTO {
  practiceId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentCode: string | null;
  documentNumber: string | null;
  program: string;
  companyId: string;
  companyName: string;
  companyNit: string | null;
  practiceStatus: string;
  startDate: string | null;
  arlStatus: ArlStatus;
  arlSemaphoreLabel: ArlSemaphoreLabel;
  arlSupportUrl: string | null;
  arlExpirationDate: string | null;
  arlValidatedAt: string | null;
  arlValidatedById: string | null;
  arlPolicyNumber: string | null;
  arlEntityName: string | null;
  arlRejectionReason: string | null;
  daysUntilExpiration: number | null;
  businessDaysUntilStart: number | null;
  hasActiveAlert: boolean;
  alertType: ArlAlertType;
  alertSeverity: ArlAlertSeverity;
  alertTitle: string;
  alertMessage: string;
  studentBannerMessage: string | null;
  coordinatorAlertMessage: string | null;
  isBlockedFromReports: boolean;
  enabledForInPersonWork: boolean;
  notificationsTriggered: ArlNotificationPayload[];
}

export interface ArlAlertsFilterDTO {
  status?: ArlStatus | ArlSemaphoreLabel | string;
  onlyActiveAlerts?: boolean;
  studentId?: string;
  search?: string;
}

export interface ArlAlertsQueryResultDTO {
  items: ArlStudentAlertItemDTO[];
  total: number;
  summary: {
    totalEvaluated: number;
    vigente: number;
    proximoAVencer: number;
    vencido: number;
    sinAfiliacion: number;
    pendienteRevision: number;
    activeAlertsCount: number;
    blockedStudentsCount: number;
    enabledForInPersonCount: number;
  };
  evaluatedAt: string;
  cronSchedule: string;
}

export interface UploadArlDocumentDTO {
  practiceId?: string;
  arlSupportUrl?: string;
  documentUrl?: string;
  expirationDate: string | Date;
  policyNumber?: string;
  arlEntityName?: string;
  arlCoverageMode?: ArlCoverageMode;
  observations?: string;
}

export interface UploadArlDocumentResultDTO {
  studentId: string;
  practiceId: string;
  arlStatus: ArlStatus;
  arlSemaphoreLabel: ArlSemaphoreLabel;
  arlSupportUrl: string;
  arlExpirationDate: string;
  arlPolicyNumber: string | null;
  arlEntityName: string | null;
  arlCoverageMode?: ArlCoverageMode;
  enabledForInPersonWork: boolean;
  isBlockedFromReports: boolean;
  message: string;
  updatedAt: string;
}

export interface ValidateArlDocumentDTO {
  practiceId?: string;
  approved: boolean;
  expirationDate?: string | Date;
  rejectionReason?: string;
  observations?: string;
}

export interface ValidateArlDocumentResultDTO {
  studentId: string;
  practiceId: string;
  approved: boolean;
  arlStatus: ArlStatus;
  arlSemaphoreLabel: ArlSemaphoreLabel;
  arlSupportUrl: string | null;
  arlExpirationDate: string | null;
  arlValidatedAt: string | null;
  arlValidatedById: string | null;
  arlRejectionReason: string | null;
  enabledForInPersonWork: boolean;
  isBlockedFromReports: boolean;
  message: string;
}

export interface ArlDailyCheckSummaryDTO {
  jobName: string;
  cronExpression: string;
  executedAt: string;
  totalPracticesEvaluated: number;
  alertsGenerated: number;
  expiredBlockedCount: number;
  preventivePreStartCount: number;
  upcomingExpirationCount: number;
  pendingReviewCount: number;
  emailsSentCount: number;
  notifications: ArlNotificationPayload[];
  items: ArlStudentAlertItemDTO[];
}

// ==============================================================================
// HU20: Protocolo de Traslado y Reubicación de Practicante por Ausencia de Tutor Empresarial
// Reglas de Negocio: RN01 (Preservación de horas), RN02 (UFPS como último recurso), RN03 (Nueva ARL / Notificación)
// ==============================================================================

export type PracticeTransferReasonCode = 'AUSENCIA_TUTOR_EMPRESARIAL';

export type PracticeTransferStatus =
  | 'EN_TRASLADO_EMPRESARIAL'
  | 'CONGELADA'
  | 'TRASLADO_COMPLETADO';

export interface PracticeCutoffReportDTO {
  id: string;
  code: string;
  practiceId: string;
  studentId: string;
  studentName: string;
  studentCode: string | null;
  sourceCompanyId: string;
  sourceCompanyName: string;
  sourceCompanyNit: string;
  reasonCode: PracticeTransferReasonCode;
  justification: string;
  hoursAccumulated: number;
  requiredHours: number;
  remainingHours: number;
  previousReportsCount: number;
  generatedAt: string;
  generatedBy: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  summary: string;
}

export interface PracticeTransferRecordDTO {
  id: string;
  practiceId: string;
  sourceCompanyId: string;
  targetCompanyId: string | null;
  reasonCode: PracticeTransferReasonCode | string;
  justification: string | null;
  hoursTransferred: number;
  approvedById: string;
  createdAt: Date | string;
  sourceCompany?: {
    id: string;
    businessName: string;
    nit: string;
  };
  targetCompany?: {
    id: string;
    businessName: string;
    nit: string;
    isUfpsContingency?: boolean;
  } | null;
  approvedBy?: {
    id: string;
    name: string;
    email: string;
    role?: Role;
  };
}

export interface RequestPracticeTransferDTO {
  reasonCode?: PracticeTransferReasonCode | string;
  causa?: string;
  motivo?: string;
  justification?: string;
  justificacion?: string;
  observaciones?: string;
  companyNotifiedInability?: boolean;
  tutorRenouncedWithoutReplacement?: boolean;
  cutoffHoursOverride?: number;
}

export interface RequestPracticeTransferResultDTO {
  transfer: PracticeTransferRecordDTO;
  practiceId: string;
  studentId: string;
  studentName: string;
  previousStatus: PracticeStatus;
  currentStatus: PracticeStatus;
  transferStatus: PracticeTransferStatus;
  isFrozen: boolean;
  reasonCode: PracticeTransferReasonCode;
  hoursAccumulatedAtCutoff: number;
  cutoffReport: PracticeCutoffReportDTO;
  message: string;
}

export interface CompatibleTransferVacancyItemDTO {
  id: string;
  title: string;
  description: string;
  requirements: string;
  program: string;
  vacanciesCount: number;
  availableSlots: number;
  matchedSkills: string[];
  compatibilityScore: number;
}

export interface CompatibleTransferCompanyItemDTO {
  companyId: string;
  businessName: string;
  nit: string;
  city: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  hasActiveAgreement: boolean;
  agreementNumber: string | null;
  agreementEndDate: string | null;
  isUfpsContingency: boolean;
  priorityLevel: 'PRIORIDAD_SECTOR_PRODUCTIVO' | 'ULTIMA_INSTANCIA_UFPS';
  priorityRank: number;
  matchedSkills: string[];
  compatibilityScore: number;
  availableSlotsTotal: number;
  vacancies: CompatibleTransferVacancyItemDTO[];
  availableTutors: Array<{
    id: string;
    name: string;
    email: string;
    cargo: string;
  }>;
  requiresUfpsJustificationWarning: boolean;
  ufpsWarningMessage: string | null;
}

export interface CompatibleTransferCompaniesResultDTO {
  practiceId: string;
  studentId: string;
  studentName: string;
  studentProgram: string;
  studentSkills: string[];
  currentStatus: PracticeStatus;
  transferStatus: string | null;
  hoursToTransfer: number;
  sourceCompany: {
    id: string;
    businessName: string;
    nit: string;
  };
  items: CompatibleTransferCompanyItemDTO[];
  total: number;
  externalOptionsCount: number;
  hasUfpsFallbackOption: boolean;
}

export interface ConfirmPracticeTransferDTO {
  targetCompanyId?: string;
  empresaDestinoId?: string;
  companyId?: string;
  targetTutorId?: string;
  tutorId?: string;
  nuevoTutorId?: string;
  tutorEmpresarialId?: string;
  targetVacancyId?: string;
  vacancyId?: string;
  plazaId?: string;
  justification?: string;
  justificacion?: string;
  ufpsJustification?: string;
  confirmUfpsLastResort?: boolean;
  confirmarUltimaInstanciaUfps?: boolean;
  arlSupportUrl?: string;
  observations?: string;
  observaciones?: string;
}

export interface TransferNotificationItemDTO {
  recipientType: 'ESTUDIANTE' | 'NUEVA_EMPRESA' | 'DOCENTE_TUTOR';
  recipientName: string;
  recipientEmail: string;
  subject: string;
  message: string;
  sentAt: string;
}

export interface ConfirmPracticeTransferResultDTO {
  transfer: PracticeTransferRecordDTO;
  practiceId: string;
  student: {
    id: string;
    name: string;
    email: string;
    studentCode: string | null;
  };
  sourceCompany: {
    id: string;
    businessName: string;
    nit: string;
  };
  targetCompany: {
    id: string;
    businessName: string;
    nit: string;
    isUfpsContingency: boolean;
  };
  newTutor: {
    id: string;
    name: string;
    email: string;
    cargo: string;
  };
  teacher: {
    id: string;
    name: string;
    email: string;
  } | null;
  previousStatus: PracticeStatus;
  currentStatus: PracticeStatus;
  transferStatus: PracticeTransferStatus;
  hoursPreserved: {
    hoursTransferredFromOrigin: number;
    totalHoursCompleted: number;
    totalHoursRequired: number;
    remainingHoursToComplete: number;
    previousReportsPreservedCount: number;
    previousLogsPreservedCount: number;
  };
  arlReevaluation: {
    previousArlValidatedAt: string | null;
    newArlStatus: ArlStatus;
    arlSemaphoreLabel: ArlSemaphoreLabel;
    requiresNewFacilityCoverageValidation: boolean;
    isUfpsCampusCoverage: boolean;
    coverageNote: string;
  };
  ufpsContingencyApplied: boolean;
  ufpsWarningConfirmed: boolean;
  ufpsJustification: string | null;
  notificationsSent: {
    student: boolean;
    newCompany: boolean;
    teacher: boolean;
    items: TransferNotificationItemDTO[];
  };
  message: string;
}

// ==============================================================================
// HU22: Panel Interactivo de Asignación Visual (Skills Técnicas/Humanas y Cupo Máx. 3 por Empresa)
// Entidad BD: student_skill_profiles
// Reglas de Negocio:
//   - RN01: Límite estricto de capacidad empresarial (COUNT(practices) <= 3 por company_id activo)
//   - RN02: Estudiante elegible único (un estudiante solo puede tener una empresa activa por periodo)
//   - RN03: Completitud de perfiles (etiqueta "Perfil por completar" cuando faltan hard/soft skills)
// ==============================================================================

export const MAX_PRACTICES_PER_COMPANY = 3;

export type StudentProfileCompletenessStatus = 'COMPLETO' | 'PERFIL_POR_COMPLETAR';

export interface StudentSkillProfileDTO {
  id?: string;
  userId: string;
  technicalSkills: string[];
  softSkills: string[];
  languages: string[];
  updatedAt?: Date | string;
}

export interface VisualAssignmentCandidateDTO {
  studentId: string;
  name: string;
  email: string;
  studentCode: string | null;
  documentNumber: string | null;
  academicAverage: number | null;
  approvedCredits: number | null;
  program: string;
  technicalSkills: string[];
  softSkills: string[];
  languages: string[];
  isProfileComplete: boolean;
  profileStatus: StudentProfileCompletenessStatus;
  profileIndicatorLabel: 'Perfil Completo' | 'Perfil por completar';
  isAlreadyAssigned: boolean;
  activePracticeId: string | null;
  activeCompanyId: string | null;
  activeCompanyName: string | null;
}

export interface VisualAssignmentCandidatesFilterDTO {
  search?: string;
  technicalSkill?: string;
  softSkill?: string;
  profileStatus?: StudentProfileCompletenessStatus | 'TODOS' | string;
  minAverage?: number;
  includeAssigned?: boolean;
}

export interface VisualAssignmentCandidatesResponseDTO {
  items: VisualAssignmentCandidateDTO[];
  total: number;
  summary: {
    totalEligible: number;
    completeProfiles: number;
    incompleteProfiles: number;
    availableTechnicalSkills: string[];
    availableSoftSkills: string[];
  };
  academicPeriod: string | null;
}

export interface CompanyAssignedInternDTO {
  practiceId: string;
  studentId: string;
  name: string;
  email: string;
  studentCode: string | null;
  academicAverage: number | null;
  program: string;
  currentStatus: PracticeStatus | string;
  technicalSkills: string[];
  softSkills: string[];
  languages: string[];
  isProfileComplete: boolean;
  profileIndicatorLabel: 'Perfil Completo' | 'Perfil por completar';
  assignedAt: string;
}

export interface CompanyQuotaItemDTO {
  companyId: string;
  nit: string;
  businessName: string;
  city: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  hasActiveAgreement: boolean;
  agreementNumber: string | null;
  agreementEndDate: string | null;
  occupiedSlots: number;
  maxSlots: number;
  availableSlots: number;
  quotaLabel: string;
  isFull: boolean;
  assignedInterns: CompanyAssignedInternDTO[];
  availableVacancies: Array<{
    id: string;
    title: string;
    requirements: string;
    vacanciesCount: number;
  }>;
  availableTutors: Array<{
    id: string;
    name: string;
    email: string;
  }>;
}

export interface CompanyQuotasFilterDTO {
  search?: string;
  onlyAvailable?: boolean;
  onlyWithActiveAgreement?: boolean;
}

export interface CompanyQuotasResponseDTO {
  items: CompanyQuotaItemDTO[];
  total: number;
  maxInternsPerCompany: number;
  summary: {
    totalCompanies: number;
    companiesWithAvailableSlots: number;
    fullCompanies: number;
    totalOccupiedSlots: number;
    totalCapacitySlots: number;
  };
  academicPeriod: string | null;
}

export interface BulkVisualAssignmentRequestDTO {
  companyId?: string;
  empresaId?: string;
  studentIds?: string[];
  estudiantesIds?: string[];
  vacancyId?: string | null;
  tutorId?: string | null;
  teacherId?: string | null;
  notes?: string;
  observaciones?: string;
}

export interface BulkVisualAssignmentCreatedItemDTO {
  practiceId: string;
  studentId: string;
  studentName: string;
  studentCode: string | null;
  academicAverage: number | null;
  currentStatus: PracticeStatus;
  technicalSkills: string[];
  softSkills: string[];
  isProfileComplete: boolean;
  assignedAt: string;
}

export interface BulkVisualAssignmentResultDTO {
  batchId: string;
  company: {
    id: string;
    businessName: string;
    nit: string;
    occupiedSlotsBefore: number;
    occupiedSlotsAfter: number;
    maxSlots: number;
    availableSlotsAfter: number;
    quotaLabel: string;
    isFull: boolean;
  };
  assignedCount: number;
  assignedPractices: BulkVisualAssignmentCreatedItemDTO[];
  assignedBy: {
    id: string;
    name: string;
    email: string;
    role: Role;
  };
  atomicTransaction: boolean;
  message: string;
}

// ==============================================================================
// HU23: INTEGRACIÓN Y SINCRONIZACIÓN SEMESTRAL CON SERVIDOR CENTRAL UFPS
// ==============================================================================

export type UfpsSyncType = 'CONEXION' | 'ESTUDIANTES' | 'DOCENTES' | 'COMPLETA';
export type UfpsSyncTriggerMode = 'MANUAL' | 'PROGRAMADA';
export type UfpsSyncStatus = 'EXITO' | 'PARCIAL' | 'ERROR';

export interface UfpsStudentPayload {
  studentCode: string;
  documentType: string;
  documentNumber: string;
  name: string;
  email: string;
  phone?: string | null;
  program?: string;
  academicPeriod: string;
  isEnrolledActive: boolean;
  approvedCredits: number;
  academicAverage: number;
}

export interface UfpsTeacherPayload {
  documentType: string;
  documentNumber: string;
  name: string;
  email: string;
  phone?: string | null;
  program?: string;
  specialty?: string | null;
  availableHours?: number;
  isActive: boolean;
}

export interface UfpsSyncErrorDetail {
  identifier: string;
  reason: string;
  rawRecord?: Record<string, unknown>;
}

export interface UfpsSyncLogDTO {
  id: string;
  syncType: UfpsSyncType;
  triggerMode: UfpsSyncTriggerMode;
  academicPeriod: string | null;
  status: UfpsSyncStatus;
  totalReceived: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  eligibleCount: number;
  errorDetails: UfpsSyncErrorDetail[];
  summaryMetadata: Record<string, unknown> | null;
  triggeredById: string | null;
  triggeredByName?: string | null;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
}

export interface UfpsConnectionStatusDTO {
  connected: boolean;
  protocol: string;
  tlsSecure: boolean;
  endpointHost: string | null;
  configured: boolean;
  latencyMs: number;
  serverVersion?: string | null;
  message: string;
  checkedAt: string;
}

export interface UfpsSyncExecutionResultDTO {
  syncLogId: string;
  syncType: UfpsSyncType;
  triggerMode: UfpsSyncTriggerMode;
  academicPeriod: string | null;
  status: UfpsSyncStatus;
  totalReceived: number;
  createdCount: number;
  updatedCount: number;
  skippedCount: number;
  errorCount: number;
  eligibleCount: number;
  deactivatedCount?: number;
  errors: UfpsSyncErrorDetail[];
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  message: string;
}

export interface UfpsIntegrationStatusResponseDTO {
  configured: boolean;
  tlsSecure: boolean;
  apiUrlMasked: string | null;
  timeoutMs: number;
  maxRetries: number;
  cronExpression: string;
  connectionCheck?: UfpsConnectionStatusDTO;
  lastSuccessfulSync: UfpsSyncLogDTO | null;
  lastSync: UfpsSyncLogDTO | null;
  recentLogs: UfpsSyncLogDTO[];
}

// ==============================================================================
// HU17: PARAMETRIZACIÓN INSTITUCIONAL DE ARL PREDETERMINADA (POSITIVA UFPS)
// ==============================================================================

export type ArlCoverageMode = 'INSTITUCIONAL_UFPS' | 'EMPRESA_RECEPTORA';

export interface InstitutionalArlSettingDTO {
  id: string;
  entityName: string;
  policyNumber: string;
  nitTomador: string;
  isActive: boolean;
  validFrom: string;
  validUntil: string | null;
  notes: string | null;
  updatedById: string | null;
  updatedByName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateInstitutionalArlDTO {
  entityName: string;
  policyNumber: string;
  nitTomador: string;
  validFrom?: string | Date;
  validUntil?: string | Date | null;
  notes?: string | null;
}

export interface InstitutionalArlResponseDTO {
  active: InstitutionalArlSettingDTO;
  history: InstitutionalArlSettingDTO[];
  isDefaultFallback: boolean;
}

// ------------------------------------------------------------------------------
// DTOs de Prerrequisitos Documentales y Revisión Jurídica UFPS de Convenios
// ------------------------------------------------------------------------------

export interface AgreementPrerequisiteItemDTO {
  id: string;
  agreementId: string;
  documentType: AgreementPrerequisiteDocumentType;
  fileUrl: string;
  fileName: string | null;
  mimeType: string | null;
  issuedAt: string | null;
  daysSinceIssued: number | null;
  isWithin30DaysValidity: boolean | null;
  verificationStatus: AgreementPrerequisiteVerificationStatus;
  observations: string | null;
  uploadedById: string | null;
  reviewedById: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface JuridicaHistoryEntryDTO {
  id: string;
  decision: JuridicaDecisionType;
  radicadoNumber: string;
  reviewedAt: string;
  approvalDate?: string | null;
  conceptUrl?: string | null;
  observations?: string | null;
  observedDocuments?: AgreementPrerequisiteDocumentType[];
  reviewerId: string;
  reviewerName: string;
  reviewerEmail: string;
  previousStatus: AgreementStatus;
  newStatus: AgreementStatus;
  companyNotified?: boolean;
}

export interface AgreementResponseDTO {
  id: string;
  companyId: string;
  universityRepresentativeId: string | null;
  universityRepresentative: UniversityRepresentativeSnapshotDTO | null;
  agreementNumber: string;
  status: AgreementStatus;
  startDate: string;
  endDate: string;
  documentUrl: string | null;
  signedByDirector: boolean;
  notes: string | null;
  juridicaRadicadoNumber: string | null;
  juridicaApprovalDate: string | null;
  juridicaConceptUrl: string | null;
  juridicaObservations: string | null;
  juridicaReviewedAt: string | null;
  juridicaReviewedById: string | null;
  sentToJuridicaAt: string | null;
  sentToJuridicaById: string | null;
  juridicaHistory: JuridicaHistoryEntryDTO[];
  company?: {
    id: string;
    nit: string;
    businessName: string;
    legalRepresentative: string;
    contactEmail: string;
    contactPhone: string;
    city: string;
  } | null;
  prerequisites: AgreementPrerequisiteItemDTO[];
  checklist: {
    hasBorradorMinuta: boolean;
    hasRepresentanteDirectiva: boolean;
    hasAntecedentesLegales: boolean;
    antecedentesWithin30Days: boolean;
    allRequiredUploaded: boolean;
    canSendToJuridica: boolean;
    missingDocuments: AgreementPrerequisiteDocumentType[];
    isFormalizableForPractices: boolean;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CreateAgreementDTO {
  companyId: string;
  universityRepresentativeId?: string | null;
  agreementNumber?: string;
  startDate?: string | Date;
  endDate?: string | Date;
  documentUrl?: string | null;
  notes?: string | null;
}

export interface UniversityRepresentativeSnapshotDTO {
  id: string;
  fullName: string;
  documentType: string;
  documentNumber: string;
  positionTitle: string;
  resolutionNumber: string;
  supportDocumentUrl: string | null;
  isPrimary: boolean;
  startDate: string;
  endDate: string | null;
}

export interface UniversityRepresentativeDTO extends UniversityRepresentativeSnapshotDTO {
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UniversityRepresentativeInputDTO {
  fullName: string;
  documentType: string;
  documentNumber: string;
  positionTitle: string;
  resolutionNumber: string;
  supportDocumentUrl?: string | null;
  isActive?: boolean;
  isPrimary?: boolean;
  startDate: string | Date;
  endDate?: string | Date | null;
}

export type PracticeStage = 'INICIO' | 'SEGUIMIENTO' | 'CIERRE' | 'GENERAL';

export interface DocumentTemplateDTO {
  id: string;
  code: string;
  title: string;
  description: string | null;
  category: string;
  stage: PracticeStage;
  version: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string;
  originalName: string;
  allowedRoles: Role[];
  isPublic: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UploadPrerequisiteInputDTO {
  documentType: AgreementPrerequisiteDocumentType | string;
  fileUrl: string;
  fileName?: string | null;
  mimeType?: string | null;
  issuedAt?: string | Date | null;
  observations?: string | null;
}

export interface SendToJuridicaDTO {
  notes?: string;
}

export interface JuridicaDictamenDTO {
  decision: JuridicaDecisionType | string;
  radicadoNumber?: string;
  juridicaRadicadoNumber?: string;
  approvalDate?: string | Date;
  juridicaApprovalDate?: string | Date;
  conceptUrl?: string;
  juridicaConceptUrl?: string;
  observations?: string;
  juridicaObservations?: string;
  observedDocuments?: Array<AgreementPrerequisiteDocumentType | string>;
  activateImmediately?: boolean;
  targetStatus?: 'APROBADO_JURIDICA' | 'VIGENTE';
}



