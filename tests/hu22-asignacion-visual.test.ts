// ==============================================================================
// SIGETRAP - Suite de Pruebas: HU22 - Panel Interactivo de Asignación Visual
// (Skills Técnicas/Humanas y Cupo Máximo Estricto de 3 Practicantes por Empresa)
//
// Criterios de Aceptación y Reglas de Negocio Evaluados:
//   - Criterio 1: Visualización diferenciada de Hard Skills y Soft Skills (nombre, código, promedio)
//   - Criterio 2: Deslizamiento / Asignación interactiva por empresa seleccionada
//   - Criterio 3: Regla de tope estricto de 3 practicantes por empresa (bloqueo + mensaje claro)
//   - Criterio 4: Asignación simultánea o múltiple controlada en una única operación atómica
//   - RN01: Límite máximo legal de 3 practicantes activos simultáneos por empresa
//   - RN02: Estudiante elegible único (solo puede figurar activo en una única empresa)
//   - RN03: Indicador "Perfil por completar" cuando faltan skills técnicas o humanas
//   - Endpoints API:
//     * GET  /api/v1/asignaciones/candidatos-skills
//     * GET  /api/v1/asignaciones/empresas-cupos
//     * POST /api/v1/asignaciones/asignar-masivo
// ==============================================================================

import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { generateToken } from '../src/lib/auth';
import {
  AtomicBulkAssignmentInput,
  AtomicBulkAssignmentPersistenceResult,
  VisualAssignmentRepository,
  isPracticeActiveForQuota,
} from '../src/server/repositories/visual-assignment.repository';
import {
  VisualAssignmentError,
  VisualAssignmentService,
  setVisualAssignmentServiceInstance,
} from '../src/server/services/visual-assignment.service';
import { AuthenticatedUser, MAX_PRACTICES_PER_COMPANY, Role } from '../src/types';
import { GET as getCandidatosSkillsHandler } from '../src/app/api/v1/asignaciones/candidatos-skills/route';
import { GET as getEmpresasCuposHandler } from '../src/app/api/v1/asignaciones/empresas-cupos/route';
import { POST as postAsignarMasivoHandler } from '../src/app/api/v1/asignaciones/asignar-masivo/route';

class MockVisualAssignmentRepository extends VisualAssignmentRepository {
  public students: Map<string, any> = new Map();
  public companies: Map<string, any> = new Map();
  public practices: any[] = [];

  seedStudent(student: any) {
    this.students.set(student.id, JSON.parse(JSON.stringify(student)));
  }

  seedCompany(company: any) {
    this.companies.set(company.id, JSON.parse(JSON.stringify(company)));
  }

  seedPractice(practice: any) {
    this.practices.push(JSON.parse(JSON.stringify(practice)));
  }

  async findStudentsWithSkillProfilesAndPractices(): Promise<any[]> {
    return Array.from(this.students.values()).map((st) => {
      const studentPractices = this.practices
        .filter((p) => p.studentId === st.id && !p.deletedAt)
        .map((p) => ({
          ...p,
          company: this.companies.get(p.companyId) || null,
        }));
      return {
        ...JSON.parse(JSON.stringify(st)),
        practicesAsStudent: studentPractices,
      };
    });
  }

  async findCompaniesWithActivePractices(): Promise<any[]> {
    return Array.from(this.companies.values())
      .filter((c) => c.isActive && !c.deletedAt)
      .map((comp) => {
        const activePractices = this.practices
          .filter((p) => p.companyId === comp.id && isPracticeActiveForQuota(p))
          .map((p) => ({
            ...JSON.parse(JSON.stringify(p)),
            student: this.students.get(p.studentId)
              ? JSON.parse(JSON.stringify(this.students.get(p.studentId)))
              : null,
          }));
        return {
          ...JSON.parse(JSON.stringify(comp)),
          activePractices,
        };
      });
  }

  async findCompanyByIdWithContext(companyId: string): Promise<any | null> {
    const comp = this.companies.get(companyId);
    if (!comp || comp.deletedAt) return null;
    const activePractices = this.practices.filter(
      (p) => p.companyId === companyId && isPracticeActiveForQuota(p)
    );
    return {
      ...JSON.parse(JSON.stringify(comp)),
      activePractices: JSON.parse(JSON.stringify(activePractices)),
    };
  }

  async findStudentsByIdsWithContext(studentIds: string[]): Promise<any[]> {
    return studentIds
      .map((id) => this.students.get(id))
      .filter(Boolean)
      .map((st) => ({
        ...JSON.parse(JSON.stringify(st)),
        practicesAsStudent: JSON.parse(
          JSON.stringify(this.practices.filter((p) => p.studentId === st.id && !p.deletedAt))
        ),
      }));
  }

  async getActiveAcademicPeriodCode(): Promise<string | null> {
    return '2026-2';
  }

  async executeAtomicBulkAssignment(
    input: AtomicBulkAssignmentInput
  ): Promise<AtomicBulkAssignmentPersistenceResult> {
    const activeCompanyPractices = this.practices.filter(
      (p) => p.companyId === input.companyId && isPracticeActiveForQuota(p)
    );
    const occupiedSlotsBefore = activeCompanyPractices.length;

    if (occupiedSlotsBefore + input.studentIds.length > MAX_PRACTICES_PER_COMPANY) {
      const err: any = new Error('RN01: Cupo excedido en transacción mock');
      err.code = 'COMPANY_QUOTA_EXCEEDED';
      throw err;
    }

    const activeConflict = this.practices.find(
      (p) => input.studentIds.includes(p.studentId) && isPracticeActiveForQuota(p)
    );
    if (activeConflict) {
      const err: any = new Error('RN02: Estudiante ya asignado en transacción mock');
      err.code = 'STUDENT_ALREADY_ASSIGNED';
      throw err;
    }

    const now = new Date().toISOString();
    const createdPractices = input.studentIds.map((studentId) => ({
      id: `prac-${crypto.randomUUID().slice(0, 8)}`,
      studentId,
      companyId: input.companyId,
      vacancyId: input.vacancyId || null,
      tutorId: input.tutorId || null,
      teacherId: input.teacherId || null,
      directorId: input.directorId,
      currentStatus: 'ASIGNADO_FORMALMENTE',
      isActive: true,
      deletedAt: null,
      createdAt: now,
    }));

    this.practices.push(...createdPractices);

    return {
      createdPractices,
      occupiedSlotsBefore,
      occupiedSlotsAfter: occupiedSlotsBefore + createdPractices.length,
    };
  }
}

async function runTestSuite() {
  console.log('🧪 ====================================================================');
  console.log('🧪 SIGETRAP - Suite de Pruebas: HU22 Panel Interactivo de Asignación Visual');
  console.log('🧪 (Skills Técnicas/Humanas y Cupo Máx. 3 por Empresa - C1..C4, RN01..RN03)');
  console.log('🧪 ====================================================================\n');

  const mockRepo = new MockVisualAssignmentRepository();
  const service = new VisualAssignmentService(mockRepo);
  setVisualAssignmentServiceInstance(service);

  const directorActor: AuthenticatedUser = {
    id: 'dir-hu22-001',
    name: 'Dra. Adriana Rodríguez (Directora de Programa)',
    email: 'director.sistemas@ufps.edu.co',
    role: 'DIRECTOR_PROGRAMA' as Role,
    status: 'ACTIVO',
  };

  const studentActor: AuthenticatedUser = {
    id: 'st-hu22-001',
    name: 'Camila Rodríguez',
    email: 'camila@ufps.edu.co',
    role: 'ESTUDIANTE' as Role,
    status: 'ACTIVO',
  };

  const teacherActor: AuthenticatedUser = {
    id: 'doc-hu22-001',
    name: 'Ing. Laura Restrepo',
    email: 'docente@ufps.edu.co',
    role: 'DOCENTE_PRACTICA' as Role,
    status: 'ACTIVO',
  };

  // Sembrar empresas receptoras
  mockRepo.seedCompany({
    id: 'comp-hu22-a',
    nit: '900100200-1',
    businessName: 'Tech Innovations Colombia S.A.S.',
    city: 'Cúcuta',
    address: 'Av. Libertadores # 10-20',
    contactEmail: 'talento@techinnovations.co',
    contactPhone: '3001112233',
    isActive: true,
    agreements: [
      { id: 'ag-a', agreementNumber: 'CONV-2026-001', status: 'VIGENTE', endDate: '2028-12-31' },
    ],
    vacancies: [
      { id: 'vac-a', title: 'Practicante Fullstack', requirements: 'React, PostgreSQL', status: 'PUBLICADA', vacanciesCount: 3 },
    ],
    tutors: [{ id: 'tut-a', name: 'Ing. Andrés Silva', email: 'andres@techinnovations.co' }],
  });

  mockRepo.seedCompany({
    id: 'comp-hu22-b',
    nit: '900300400-2',
    businessName: 'NubeAndina DevOps Ltda.',
    city: 'Cúcuta',
    address: 'Calle 15 # 3-45',
    contactEmail: 'rrhh@nubeandina.co',
    contactPhone: '3105556677',
    isActive: true,
    agreements: [
      { id: 'ag-b', agreementNumber: 'CONV-2026-002', status: 'VIGENTE', endDate: '2029-12-31' },
    ],
    vacancies: [
      { id: 'vac-b', title: 'Practicante Cloud & Datos', requirements: 'Python, DevOps', status: 'PUBLICADA', vacanciesCount: 3 },
    ],
    tutors: [{ id: 'tut-b', name: 'Ing. Carlos Pérez', email: 'carlos@nubeandina.co' }],
  });

  // Sembrar 6 estudiantes (4 con perfil completo, 1 sin skills -> RN03, 1 ya asignado -> RN02)
  mockRepo.seedStudent({
    id: 'st-hu22-001',
    name: 'Camila Andrea Rodríguez Mendoza',
    email: 'camila.rodriguez@ufps.edu.co',
    studentCode: '1152101',
    documentNumber: '1090200101',
    academicAverage: 4.52,
    approvedCredits: 138,
    program: 'Ingeniería de Sistemas',
    role: 'ESTUDIANTE',
    status: 'ACTIVO',
    isActive: true,
    skillProfile: {
      userId: 'st-hu22-001',
      technicalSkills: ['Python', 'PostgreSQL', 'FastAPI', 'Docker'],
      softSkills: ['Liderazgo', 'Comunicación Asertiva', 'Pensamiento Crítico'],
      languages: ['Español (Nativo)', 'Inglés (B2)'],
    },
  });

  mockRepo.seedStudent({
    id: 'st-hu22-002',
    name: 'Mateo Alejandro Castellanos Vera',
    email: 'mateo.castellanos@ufps.edu.co',
    studentCode: '1152102',
    documentNumber: '1090200102',
    academicAverage: 4.35,
    approvedCredits: 132,
    program: 'Ingeniería de Sistemas',
    role: 'ESTUDIANTE',
    status: 'ACTIVO',
    isActive: true,
    skillProfile: {
      userId: 'st-hu22-002',
      technicalSkills: ['React', 'TypeScript', 'Next.js', 'Node.js'],
      softSkills: ['Trabajo en Equipo', 'Adaptabilidad'],
      languages: ['Español (Nativo)', 'Inglés (B1)'],
    },
  });

  mockRepo.seedStudent({
    id: 'st-hu22-003',
    name: 'Valentina Sofía Duarte Quintero',
    email: 'valentina.duarte@ufps.edu.co',
    studentCode: '1152103',
    documentNumber: '1090200103',
    academicAverage: 4.41,
    approvedCredits: 135,
    program: 'Ingeniería de Sistemas',
    role: 'ESTUDIANTE',
    status: 'ACTIVO',
    isActive: true,
    skillProfile: {
      userId: 'st-hu22-003',
      technicalSkills: ['Java', 'Spring Boot', 'PostgreSQL', 'DevOps'],
      softSkills: ['Liderazgo', 'Orientación a Resultados'],
      languages: ['Español (Nativo)', 'Inglés (C1)'],
    },
  });

  mockRepo.seedStudent({
    id: 'st-hu22-004',
    name: 'Santiago Felipe Barrera Niño',
    email: 'santiago.barrera@ufps.edu.co',
    studentCode: '1152104',
    documentNumber: '1090200104',
    academicAverage: 3.92,
    approvedCredits: 124,
    program: 'Ingeniería de Sistemas',
    role: 'ESTUDIANTE',
    status: 'ACTIVO',
    isActive: true,
    skillProfile: null, // RN03: sin perfil -> "Perfil por completar"
  });

  mockRepo.seedStudent({
    id: 'st-hu22-005',
    name: 'Lucía Fernanda Gómez Paredes',
    email: 'lucia.gomez@ufps.edu.co',
    studentCode: '1152105',
    documentNumber: '1090200105',
    academicAverage: 4.18,
    approvedCredits: 130,
    program: 'Ingeniería de Sistemas',
    role: 'ESTUDIANTE',
    status: 'ACTIVO',
    isActive: true,
    skillProfile: {
      userId: 'st-hu22-005',
      technicalSkills: ['React', 'PostgreSQL', 'DevOps'],
      softSkills: ['Adaptabilidad', 'Comunicación Asertiva'],
      languages: ['Español (Nativo)'],
    },
  });

  mockRepo.seedStudent({
    id: 'st-hu22-006',
    name: 'Andrés Mauricio Torres Rincón',
    email: 'andres.torres@ufps.edu.co',
    studentCode: '1152106',
    documentNumber: '1090200106',
    academicAverage: 4.10,
    approvedCredits: 128,
    program: 'Ingeniería de Sistemas',
    role: 'ESTUDIANTE',
    status: 'ACTIVO',
    isActive: true,
    skillProfile: {
      userId: 'st-hu22-006',
      technicalSkills: ['Python', 'DevOps'],
      softSkills: ['Trabajo en Equipo'],
      languages: ['Español (Nativo)'],
    },
  });

  // Sembrar 1 práctica activa previa para st-hu22-006 en comp-hu22-b (ocupa 1/3 de comp-hu22-b)
  mockRepo.seedPractice({
    id: 'prac-existing-001',
    studentId: 'st-hu22-006',
    companyId: 'comp-hu22-b',
    currentStatus: 'PRACTICA_EN_EJECUCION',
    isActive: true,
    deletedAt: null,
    createdAt: '2026-08-15T10:00:00.000Z',
  });

  // ----------------------------------------------------------------------------
  // TEST 1: Control de Acceso RBAC (403 Forbidden para roles no autorizados)
  // ----------------------------------------------------------------------------
  console.log('📌 Test 1 (RBAC): Verificando bloqueo a ESTUDIANTE y DOCENTE_PRACTICA...');
  try {
    await service.getCandidatesWithSkills({}, studentActor);
    throw new Error('Debió rechazar con 403 al rol ESTUDIANTE');
  } catch (e: any) {
    if (!(e instanceof VisualAssignmentError && e.statusCode === 403)) throw e;
  }

  try {
    await service.assignStudentsBulk(
      { companyId: 'comp-hu22-a', studentIds: ['st-hu22-001'] },
      teacherActor
    );
    throw new Error('Debió rechazar asignación masiva para DOCENTE_PRACTICA con 403');
  } catch (e: any) {
    if (!(e instanceof VisualAssignmentError && e.statusCode === 403)) throw e;
  }
  console.log('  ✅ PASÓ (RBAC): Permisos verificados correctamente (403 para roles no autorizados).');

  // ----------------------------------------------------------------------------
  // TEST 2: Criterio 1, RN02 y RN03 - Candidatos con Hard Skills, Soft Skills y "Perfil por completar"
  // ----------------------------------------------------------------------------
  console.log('\n📌 Test 2 (Criterio 1, RN02 y RN03): Consulta de candidatos elegibles con perfiles diferenciados...');
  const candidatesRes = await service.getCandidatesWithSkills({}, directorActor);

  const camila = candidatesRes.items.find((c) => c.studentId === 'st-hu22-001');
  const santiago = candidatesRes.items.find((c) => c.studentId === 'st-hu22-004');
  const alreadyAssignedPresent = candidatesRes.items.some((c) => c.studentId === 'st-hu22-006');

  if (
    candidatesRes.total === 5 &&
    !alreadyAssignedPresent &&
    camila &&
    camila.studentCode === '1152101' &&
    camila.academicAverage === 4.52 &&
    camila.technicalSkills.includes('Python') &&
    camila.softSkills.includes('Liderazgo') &&
    camila.isProfileComplete === true &&
    santiago &&
    santiago.isProfileComplete === false &&
    santiago.profileStatus === 'PERFIL_POR_COMPLETAR' &&
    santiago.profileIndicatorLabel === 'Perfil por completar'
  ) {
    console.log(
      `  ✅ PASÓ (Criterio 1, RN02 y RN03): ${candidatesRes.total} elegibles listados (ya asignado excluido), Hard/Soft Skills diferenciados e indicador "${santiago.profileIndicatorLabel}" activo.`
    );
  } else {
    throw new Error('Falló Test 2: datos de candidatos o indicador RN03 incorrectos.');
  }

  // ----------------------------------------------------------------------------
  // TEST 3: Consulta de Empresas y Cupos (X / 3)
  // ----------------------------------------------------------------------------
  console.log('\n📌 Test 3 (Empresas y Cupos X/3): Verificando conteo inicial de plazas...');
  const quotasRes = await service.getCompaniesWithQuotas({}, directorActor);
  const compA = quotasRes.items.find((c) => c.companyId === 'comp-hu22-a');
  const compB = quotasRes.items.find((c) => c.companyId === 'comp-hu22-b');

  if (
    quotasRes.maxInternsPerCompany === 3 &&
    compA &&
    compA.occupiedSlots === 0 &&
    compA.availableSlots === 3 &&
    compA.quotaLabel === '0 / 3' &&
    compB &&
    compB.occupiedSlots === 1 &&
    compB.availableSlots === 2 &&
    compB.quotaLabel === '1 / 3'
  ) {
    console.log(
      `  ✅ PASÓ (Empresas y Cupos): ${compA.businessName} (${compA.quotaLabel}), ${compB.businessName} (${compB.quotaLabel}).`
    );
  } else {
    throw new Error('Falló Test 3: conteo de cupos empresariales incorrecto.');
  }

  // ----------------------------------------------------------------------------
  // TEST 4: Criterio 4 - Asignación Simultánea / Grupal Atómica (2 estudiantes a la vez)
  // ----------------------------------------------------------------------------
  console.log('\n📌 Test 4 (Criterio 4): Confirmación de asignación grupal atómica de 2 practicantes...');
  const bulkRes = await service.assignStudentsBulk(
    {
      companyId: 'comp-hu22-a',
      studentIds: ['st-hu22-001', 'st-hu22-002'],
      notes: 'Aprobado en Comité de Prácticas - Lote inicial.',
    },
    directorActor
  );

  if (
    bulkRes.atomicTransaction === true &&
    bulkRes.assignedCount === 2 &&
    bulkRes.assignedPractices.length === 2 &&
    bulkRes.company.occupiedSlotsBefore === 0 &&
    bulkRes.company.occupiedSlotsAfter === 2 &&
    bulkRes.company.availableSlotsAfter === 1 &&
    bulkRes.company.quotaLabel === '2 / 3' &&
    bulkRes.company.isFull === false
  ) {
    console.log(
      `  ✅ PASÓ (Criterio 4): Lote atómico ${bulkRes.batchId} formalizó ${bulkRes.assignedCount} practicantes. Cupo actualizado: ${bulkRes.company.quotaLabel}.`
    );
  } else {
    throw new Error('Falló Test 4: la asignación grupal no actualizó correctamente el cupo.');
  }

  // ----------------------------------------------------------------------------
  // TEST 5: Criterio 3 & RN01 - Bloqueo Estricto al Superar Cupo Máximo de 3 Practicantes
  // ----------------------------------------------------------------------------
  console.log('\n📌 Test 5 (Criterio 3 & RN01): Bloqueo de exceso de cupo (2/3 + 2 solicitados -> 409; luego llenar a 3/3 y bloquear 4to -> 409)...');

  // 5.1 Intentar meter 2 estudiantes cuando solo queda 1 cupo (2/3 -> 4/3) -> debe fallar atómicamente (0 asignados)
  try {
    await service.assignStudentsBulk(
      {
        companyId: 'comp-hu22-a',
        studentIds: ['st-hu22-003', 'st-hu22-004'],
      },
      directorActor
    );
    throw new Error('Debió bloquear intento de asignar 2 estudiantes con solo 1 cupo restante');
  } catch (e: any) {
    if (
      e instanceof VisualAssignmentError &&
      e.code === 'COMPANY_QUOTA_EXCEEDED' &&
      e.statusCode === 409
    ) {
      console.log(`  ✅ PASÓ (5.1 Exceso parcial atómico): Bloqueado con HTTP 409 [${e.code}].`);
    } else {
      throw e;
    }
  }

  // 5.2 Asignar el 3er estudiante (llega exactamente al tope 3/3)
  const thirdRes = await service.assignStudentsBulk(
    {
      companyId: 'comp-hu22-a',
      studentIds: ['st-hu22-003'],
    },
    directorActor
  );

  if (thirdRes.company.occupiedSlotsAfter !== 3 || thirdRes.company.isFull !== true) {
    throw new Error('El 3er practicante debió llenar exactamente el cupo a 3/3.');
  }

  // 5.3 Intentar asignar un 4to estudiante -> BLOQUEO ESTRICTO RN01
  try {
    await service.assignStudentsBulk(
      {
        companyId: 'comp-hu22-a',
        studentIds: ['st-hu22-004'],
      },
      directorActor
    );
    throw new Error('Debió bloquear estrictamente la asignación del 4to practicante');
  } catch (e: any) {
    if (
      e instanceof VisualAssignmentError &&
      e.code === 'COMPANY_QUOTA_EXCEEDED' &&
      e.statusCode === 409 &&
      e.message.includes('3')
    ) {
      console.log(
        `  ✅ PASÓ (5.2 Criterio 3 - 4to practicante bloqueado): HTTP 409 [${e.code}] -> "${e.message}"`
      );
    } else {
      throw e;
    }
  }

  // ----------------------------------------------------------------------------
  // TEST 6: RN02 - Estudiante Elegible Único y Atomicidad (lote con 1 válido + 1 ya asignado -> 0 creados)
  // ----------------------------------------------------------------------------
  console.log('\n📌 Test 6 (RN02 & Atomicidad): Lote mixto con estudiante ya asignado debe revertir por completo...');
  const practicesBeforeCount = mockRepo.practices.length;
  try {
    await service.assignStudentsBulk(
      {
        companyId: 'comp-hu22-b',
        studentIds: ['st-hu22-004', 'st-hu22-001'], // st-hu22-001 ya está en comp-hu22-a
      },
      directorActor
    );
    throw new Error('Debió rechazar lote que contiene un estudiante ya asignado (RN02)');
  } catch (e: any) {
    if (
      e instanceof VisualAssignmentError &&
      e.code === 'STUDENT_ALREADY_ASSIGNED' &&
      e.statusCode === 409 &&
      mockRepo.practices.length === practicesBeforeCount
    ) {
      console.log(
        `  ✅ PASÓ (RN02 - Atomicidad): Rechazado con HTTP 409 [${e.code}] y 0 asignaciones parciales creadas.`
      );
    } else {
      throw e;
    }
  }

  // ----------------------------------------------------------------------------
  // TEST 7: Integración HTTP REST Endpoints (Next.js Route Handlers)
  // ----------------------------------------------------------------------------
  console.log('\n📌 Test 7 (Endpoints REST HTTP): Verificando GET candidatos-skills, GET empresas-cupos y POST asignar-masivo...');
  const directorToken = generateToken(directorActor);
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${directorToken}`,
  };

  // 7.1 GET /api/v1/asignaciones/candidatos-skills
  const reqCandidates = new NextRequest(
    'http://localhost:3000/api/v1/asignaciones/candidatos-skills',
    { method: 'GET', headers: authHeaders }
  );
  const resCandidates = await getCandidatosSkillsHandler(reqCandidates);
  const jsonCandidates = await resCandidates.json();

  if (
    resCandidates.status === 200 &&
    jsonCandidates.success === true &&
    jsonCandidates.data.total === 2 // Solo quedan st-hu22-004 y st-hu22-005 elegibles
  ) {
    console.log(
      `  ✅ PASÓ (GET /candidatos-skills -> 200): Retornó ${jsonCandidates.data.total} candidatos elegibles restantes.`
    );
  } else {
    throw new Error(`Falló 7.1 GET /candidatos-skills: status ${resCandidates.status}`);
  }

  // 7.2 GET /api/v1/asignaciones/empresas-cupos
  const reqCompanies = new NextRequest(
    'http://localhost:3000/api/v1/asignaciones/empresas-cupos',
    { method: 'GET', headers: authHeaders }
  );
  const resCompanies = await getEmpresasCuposHandler(reqCompanies);
  const jsonCompanies = await resCompanies.json();

  if (
    resCompanies.status === 200 &&
    jsonCompanies.success === true &&
    jsonCompanies.data.maxInternsPerCompany === 3 &&
    jsonCompanies.data.summary.fullCompanies === 1
  ) {
    console.log(
      `  ✅ PASÓ (GET /empresas-cupos -> 200): Retornó ${jsonCompanies.data.total} empresas (${jsonCompanies.data.summary.fullCompanies} llena 3/3).`
    );
  } else {
    throw new Error(`Falló 7.2 GET /empresas-cupos: status ${resCompanies.status}`);
  }

  // 7.3 POST /api/v1/asignaciones/asignar-masivo (2 estudiantes a comp-hu22-b que tiene 1/3 -> queda 3/3)
  const reqAssign = new NextRequest(
    'http://localhost:3000/api/v1/asignaciones/asignar-masivo',
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        companyId: 'comp-hu22-b',
        studentIds: ['st-hu22-004', 'st-hu22-005'],
        notes: 'Asignación grupal HTTP REST',
      }),
    }
  );
  const resAssign = await postAsignarMasivoHandler(reqAssign);
  const jsonAssign = await resAssign.json();

  if (
    resAssign.status === 201 &&
    jsonAssign.success === true &&
    jsonAssign.data.assignedCount === 2 &&
    jsonAssign.data.company.quotaLabel === '3 / 3' &&
    jsonAssign.data.company.isFull === true
  ) {
    console.log(
      `  ✅ PASÓ (POST /asignar-masivo -> 201): Asignación grupal HTTP exitosa, empresa en ${jsonAssign.data.company.quotaLabel}.`
    );
  } else {
    throw new Error(`Falló 7.3 POST /asignar-masivo: status ${resAssign.status}`);
  }

  // 7.4 POST sin autenticación -> 401
  const reqUnauth = new NextRequest(
    'http://localhost:3000/api/v1/asignaciones/asignar-masivo',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companyId: 'comp-hu22-b', studentIds: ['st-hu22-004'] }),
    }
  );
  const resUnauth = await postAsignarMasivoHandler(reqUnauth);
  if (resUnauth.status !== 401) {
    throw new Error(`Debió responder 401 sin token, recibió ${resUnauth.status}`);
  }
  console.log('  ✅ PASÓ (POST /asignar-masivo sin token -> 401): Acceso no autenticado bloqueado.');

  console.log('\n🎉 ====================================================================');
  console.log('🎉 TODAS LAS PRUEBAS DE LA HU22 PASARON CON ÉXITO (7/7 BLOQUES)');
  console.log('🎉 ====================================================================\n');
}

runTestSuite().catch((err) => {
  console.error('\n❌ ERROR FATAL EN SUITE DE PRUEBAS HU22:', err);
  process.exit(1);
});
