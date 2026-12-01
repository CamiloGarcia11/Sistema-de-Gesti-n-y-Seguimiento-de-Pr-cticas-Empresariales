// ==============================================================================
// SIGETRAP - Suite de Pruebas HU17: Parametrización Institucional de ARL
// Predeterminada (Positiva UFPS) y Configuración Dinámica
//
// Criterios de Aceptación y Reglas de Negocio Evaluados:
//   - Criterio 1: Precarga automática de ARL institucional predeterminada (Positiva UFPS)
//   - Criterio 2: Modificación administrativa de la ARL institucional maestra (validación + vigencia)
//   - Criterio 3: Excepción o póliza provista directamente por la empresa receptora (Sura, Colmena, Bolívar)
//   - RN01: Aseguradora por defecto institucional
//   - RN02: Historial de pólizas maestras (no sobreescribe prácticas pasadas/cerradas)
//   - RN03: Solo el rol ADMIN puede alterar la entidad ARL institucional predeterminada
// ==============================================================================

import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { generateToken } from '../src/lib/auth';
import {
  InstitutionalArlRepository,
  DEFAULT_INSTITUTIONAL_ARL,
} from '../src/server/repositories/institutional-arl.repository';
import {
  InstitutionalArlService,
  setInstitutionalArlServiceInstance,
} from '../src/server/services/institutional-arl.service';
import {
  PracticeFormalizationService,
  setPracticeFormalizationServiceInstance,
} from '../src/server/services/practice-formalization.service';
import { PracticeRepository } from '../src/server/repositories/practice.repository';
import { UserRepository } from '../src/server/repositories/user.repository';
import { CompanyRepository } from '../src/server/repositories/company.repository';
import {
  ArlAlertService,
  setArlAlertServiceInstance,
} from '../src/server/services/arl-alert.service';
import {
  ArlAlertRepository,
  PracticeArlRecord,
} from '../src/server/repositories/arl-alert.repository';
import {
  GET as getArlConfigHandler,
  PUT as putArlConfigHandler,
} from '../src/app/api/v1/configuracion/arl-institucional/route';
import { POST as postFormalizarHandler } from '../src/app/api/v1/practicas/formalizar/route';
import { POST as uploadArlDocHandler } from '../src/app/api/v1/estudiantes/[id]/arl/documento/route';
import type {
  AuthenticatedUser,
  InstitutionalArlSettingDTO,
  Role,
  UserStatus,
} from '../src/types';

// ------------------------------------------------------------------------------
// Mocks en memoria
// ------------------------------------------------------------------------------

class InMemoryInstitutionalArlRepository extends InstitutionalArlRepository {
  public records: InstitutionalArlSettingDTO[] = [];

  constructor(initial: InstitutionalArlSettingDTO[] = []) {
    super();
    this.records = initial.map((r) => ({ ...r }));
  }

  override async findActive(): Promise<InstitutionalArlSettingDTO | null> {
    const found = this.records.find((r) => r.isActive);
    return found ? { ...found } : null;
  }

  override async findHistory(limit: number = 20): Promise<InstitutionalArlSettingDTO[]> {
    return [...this.records]
      .sort((a, b) => Number(b.isActive) - Number(a.isActive))
      .slice(0, limit)
      .map((r) => ({ ...r }));
  }

  override async activateNewSetting(params: {
    entityName: string;
    policyNumber: string;
    nitTomador: string;
    validFrom: Date;
    validUntil: Date | null;
    notes?: string | null;
    updatedById: string;
  }): Promise<InstitutionalArlSettingDTO> {
    this.records = this.records.map((r) => ({ ...r, isActive: false }));
    const now = new Date().toISOString();
    const created: InstitutionalArlSettingDTO = {
      id: `arl-cfg-${this.records.length + 1}`,
      entityName: params.entityName,
      policyNumber: params.policyNumber,
      nitTomador: params.nitTomador,
      isActive: true,
      validFrom: params.validFrom.toISOString(),
      validUntil: params.validUntil ? params.validUntil.toISOString() : null,
      notes: params.notes ?? null,
      updatedById: params.updatedById,
      updatedByName: 'Administrador del Sistema',
      createdAt: now,
      updatedAt: now,
    };
    this.records.unshift(created);
    return { ...created };
  }
}

class MockUserRepo extends UserRepository {
  constructor(private users: any[]) {
    super();
  }
  override async findById(id: string) {
    return this.users.find((u) => u.id === id && !u.deletedAt) || null;
  }
  override async findMany(params: { role?: Role; status?: UserStatus }) {
    let filtered = this.users.filter((u) => !u.deletedAt);
    if (params.role) filtered = filtered.filter((u) => u.role === params.role);
    if (params.status) filtered = filtered.filter((u) => u.status === params.status);
    return { users: filtered as any, total: filtered.length };
  }
}

class MockCompanyRepo extends CompanyRepository {
  constructor(private companies: any[]) {
    super();
  }
  override async findById(id: string) {
    return this.companies.find((c) => c.id === id) || null;
  }
}

class MockPracticeRepo extends PracticeRepository {
  public practices: any[] = [];
  public workPlans: any[] = [];

  override async findById(practiceId: string) {
    return this.practices.find((p) => p.id === practiceId) || null;
  }
  override async findActiveByStudentId(studentId: string) {
    return this.practices.find((p) => p.studentId === studentId && p.isActive) || null;
  }
  override async findActiveFormalizedOrInCourseByStudentAndPeriod() {
    return null;
  }
  override async findWorkPlanById(id: string) {
    return this.workPlans.find((w) => w.id === id) || null;
  }
  override async findWorkPlanByPracticeId(practiceId: string) {
    return this.workPlans.find((w) => w.practiceId === practiceId) || null;
  }
  override async saveFormalizedPractice(params: any) {
    const existingIdx = params.practiceId
      ? this.practices.findIndex((p) => p.id === params.practiceId)
      : -1;
    const now = new Date();
    const record = {
      id: existingIdx >= 0 ? this.practices[existingIdx].id : `prac-${this.practices.length + 1}`,
      studentId: params.studentId,
      companyId: params.companyId,
      teacherId: params.teacherId,
      tutorId: params.tutorId,
      directorId: params.directorId,
      academicPeriod: params.academicPeriod,
      currentStatus: params.targetInternalStatus,
      startDate: params.startDate,
      endDate: params.endDate || null,
      totalHoursRequired: params.totalHoursRequired || 320,
      arlCoverageMode: params.arlCoverageMode || 'INSTITUCIONAL_UFPS',
      arlEntityName: params.arlEntityName || null,
      arlPolicyNumber: params.arlPolicyNumber || null,
      arlNitTomador: params.arlNitTomador || null,
      arlSettingId: params.arlSettingId || null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      workPlan: {
        id: `wp-${this.practices.length + 1}`,
        objectives: params.workPlanData?.objectives || 'Objetivos',
        methodology: params.workPlanData?.methodology || 'Metodología',
        status: 'APROBADO_DUAL',
        tutorApproved: true,
        teacherApproved: true,
      },
      company: {
        id: params.companyId,
        businessName: 'Tech Innovations Colombia S.A.S.',
        nit: '900123456-1',
      },
    };
    if (existingIdx >= 0) {
      this.practices[existingIdx] = record;
    } else {
      this.practices.push(record);
    }
    return { practice: record, workPlan: record.workPlan, isNew: existingIdx < 0 };
  }
}

class MockArlAlertRepo extends ArlAlertRepository {
  public records: PracticeArlRecord[] = [];
  constructor(initial: PracticeArlRecord[]) {
    super();
    this.records = initial.map((r) => ({ ...r }));
  }
  override async findActivePracticeByStudentId(studentId: string, practiceId?: string) {
    return (
      this.records.find(
        (r) => r.studentId === studentId && (!practiceId || r.id === practiceId)
      ) || null
    );
  }
  override async saveArlDocumentUpload(params: any) {
    const idx = this.records.findIndex((r) => r.id === params.practiceId);
    const updated: PracticeArlRecord = {
      ...this.records[idx],
      arlSupportUrl: params.arlSupportUrl,
      arlExpirationDate: params.arlExpirationDate,
      arlPolicyNumber: params.arlPolicyNumber,
      arlEntityName: params.arlEntityName,
      arlStatus: 'PENDIENTE_REVISION',
    };
    this.records[idx] = updated;
    return { ...updated };
  }
}

function makeAuthRequest(
  url: string,
  method: string,
  user: AuthenticatedUser | null,
  body?: unknown
): NextRequest {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (user) {
    const token = generateToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      status: user.status,
      tokenVersion: user.tokenVersion,
      companyId: user.companyId,
      studentCode: user.studentCode,
    });
    headers['Authorization'] = `Bearer ${token}`;
  }
  return new NextRequest(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

async function runTests() {
  console.log('==================================================================');
  console.log(' INICIANDO SUITE DE PRUEBAS HU17: ARL INSTITUCIONAL (POSITIVA UFPS)');
  console.log('==================================================================\n');

  const adminUser: AuthenticatedUser = {
    id: 'admin-1',
    email: 'admin.sigetrap@ufps.edu.co',
    role: 'ADMIN',
    name: 'Administrador',
    status: 'ACTIVO',
    tokenVersion: 1,
  };
  const coordinatorUser: AuthenticatedUser = {
    id: 'dir-1',
    email: 'director.sistemas@ufps.edu.co',
    role: 'DIRECTOR_PROGRAMA',
    name: 'Director Programa',
    status: 'ACTIVO',
    tokenVersion: 1,
  };
  const studentUser: AuthenticatedUser = {
    id: 'est-1',
    email: 'juan.perez@ufps.edu.co',
    role: 'ESTUDIANTE',
    name: 'Juan Pérez',
    status: 'ACTIVO',
    tokenVersion: 1,
    studentCode: '1152001',
  };

  const arlConfigRepo = new InMemoryInstitutionalArlRepository([
    { ...DEFAULT_INSTITUTIONAL_ARL, id: 'arl-cfg-1' },
  ]);
  const arlConfigService = new InstitutionalArlService(arlConfigRepo);
  setInstitutionalArlServiceInstance(arlConfigService);

  const userRepo = new MockUserRepo([
    { ...adminUser, isActive: true },
    { ...coordinatorUser, isActive: true },
    { ...studentUser, isActive: true },
    {
      id: 'doc-1',
      name: 'Docente Tutor',
      email: 'docente@ufps.edu.co',
      role: 'DOCENTE_PRACTICA',
      status: 'ACTIVO',
      isActive: true,
    },
    {
      id: 'tut-1',
      name: 'Tutor Empresarial',
      email: 'tutor@empresa.co',
      role: 'TUTOR_EMPRESARIAL',
      status: 'ACTIVO',
      isActive: true,
      companyId: 'comp-1',
    },
  ]);
  const companyRepo = new MockCompanyRepo([
    { id: 'comp-1', businessName: 'Tech Innovations Colombia S.A.S.', nit: '900123456-1' },
  ]);
  const practiceRepo = new MockPracticeRepo();
  const formalizationService = new PracticeFormalizationService(
    practiceRepo,
    userRepo,
    companyRepo
  );
  setPracticeFormalizationServiceInstance(formalizationService);

  const arlAlertRepo = new MockArlAlertRepo([
    {
      id: 'prac-arl-1',
      studentId: 'est-1',
      companyId: 'comp-1',
      currentStatus: 'ASIGNADO_FORMALMENTE',
      startDate: new Date('2026-03-01'),
      endDate: new Date('2026-07-01'),
      arlSupportUrl: null,
      arlValidatedAt: null,
      arlValidatedById: null,
      isActive: true,
      student: {
        id: 'est-1',
        name: 'Juan Pérez',
        email: 'juan.perez@ufps.edu.co',
        studentCode: '1152001',
        documentNumber: '1090000111',
        program: 'Ingeniería de Sistemas',
      },
      company: {
        id: 'comp-1',
        businessName: 'Tech Innovations Colombia S.A.S.',
        nit: '900123456-1',
      },
    },
  ]);
  setArlAlertServiceInstance(new ArlAlertService(arlAlertRepo));

  // --------------------------------------------------------------------------
  // Test 1: Criterio 1 & RN01 - Consulta y Precarga automática Positiva UFPS
  // --------------------------------------------------------------------------
  console.log('-> Test 1 (Criterio 1 & RN01): Consulta y precarga automática de Positiva UFPS...');
  const getRes = await getArlConfigHandler(
    makeAuthRequest('http://localhost/api/v1/configuracion/arl-institucional', 'GET', coordinatorUser)
  );
  assert.equal(getRes.status, 200);
  const getJson = await getRes.json();
  assert.equal(getJson.success, true);
  assert.equal(getJson.data.active.entityName, 'Positiva Compañía de Seguros / UFPS');
  assert.equal(getJson.data.active.policyNumber, 'POL-UFPS-2026-001');
  assert.equal(getJson.data.active.nitTomador, '890500622-6');

  const formRes1 = await postFormalizarHandler(
    makeAuthRequest('http://localhost/api/v1/practicas/formalizar', 'POST', coordinatorUser, {
      studentId: 'est-1',
      companyId: 'comp-1',
      teacherId: 'doc-1',
      tutorId: 'tut-1',
      estadoPlanTrabajo: 'Aprobado',
      periodoLectivo: '2026-1',
    })
  );
  assert.equal(formRes1.status, 201);
  const formJson1 = await formRes1.json();
  assert.equal(formJson1.data.arlCoverage.mode, 'INSTITUCIONAL_UFPS');
  assert.equal(formJson1.data.arlCoverage.entityName, 'Positiva Compañía de Seguros / UFPS');
  assert.equal(formJson1.data.arlCoverage.policyNumber, 'POL-UFPS-2026-001');
  assert.equal(formJson1.data.arlCoverage.isInstitutionalDefault, true);
  const firstPracticeId = formJson1.data.practiceId;
  console.log('   [OK] Criterio 1 y RN01 verificados.\n');

  // --------------------------------------------------------------------------
  // Test 2: Criterio 2 & RN03 - Actualización maestra (solo ADMIN) + validación
  // --------------------------------------------------------------------------
  console.log('-> Test 2 (Criterio 2 & RN03): Validación de rol ADMIN y actualización maestra...');
  const forbiddenPut = await putArlConfigHandler(
    makeAuthRequest('http://localhost/api/v1/configuracion/arl-institucional', 'PUT', coordinatorUser, {
      entityName: 'AXA Colpatria ARL',
      policyNumber: 'POL-UFPS-2027-002',
      nitTomador: '890500622-6',
    })
  );
  assert.equal(forbiddenPut.status, 403);
  const forbiddenJson = await forbiddenPut.json();
  assert.equal(forbiddenJson.error.code, 'FORBIDDEN_ADMIN_ONLY');

  const invalidPut = await putArlConfigHandler(
    makeAuthRequest('http://localhost/api/v1/configuracion/arl-institucional', 'PUT', adminUser, {
      entityName: 'AX',
      policyNumber: '',
      nitTomador: '890500622-6',
    })
  );
  assert.equal(invalidPut.status, 400);

  const validPut = await putArlConfigHandler(
    makeAuthRequest('http://localhost/api/v1/configuracion/arl-institucional', 'PUT', adminUser, {
      entityName: 'AXA Colpatria ARL / UFPS',
      policyNumber: 'POL-UFPS-2027-002',
      nitTomador: '890500622-6',
      validFrom: '2027-01-01T00:00:00.000Z',
      validUntil: '2027-12-31T23:59:59.000Z',
      notes: 'Renovación convenio marco 2027',
    })
  );
  assert.equal(validPut.status, 200);
  const validPutJson = await validPut.json();
  assert.equal(validPutJson.data.active.entityName, 'AXA Colpatria ARL / UFPS');
  assert.equal(validPutJson.data.active.policyNumber, 'POL-UFPS-2027-002');
  assert.equal(validPutJson.data.history.length, 2);
  console.log('   [OK] Criterio 2 y RN03 verificados.\n');

  // --------------------------------------------------------------------------
  // Test 3: RN02 - Historial inmutable: práctica pasada conserva póliza original
  // --------------------------------------------------------------------------
  console.log('-> Test 3 (RN02): Prácticas previas conservan póliza original y nuevas usan la nueva...');
  const oldPractice = practiceRepo.practices.find((p) => p.id === firstPracticeId);
  assert.equal(oldPractice.arlEntityName, 'Positiva Compañía de Seguros / UFPS');
  assert.equal(oldPractice.arlPolicyNumber, 'POL-UFPS-2026-001');

  const formRes2 = await postFormalizarHandler(
    makeAuthRequest('http://localhost/api/v1/practicas/formalizar', 'POST', coordinatorUser, {
      studentId: 'est-1',
      companyId: 'comp-1',
      teacherId: 'doc-1',
      tutorId: 'tut-1',
      estadoPlanTrabajo: 'Aprobado',
      periodoLectivo: '2027-1',
    })
  );
  assert.equal(formRes2.status, 201);
  const formJson2 = await formRes2.json();
  assert.equal(formJson2.data.arlCoverage.entityName, 'AXA Colpatria ARL / UFPS');
  assert.equal(formJson2.data.arlCoverage.policyNumber, 'POL-UFPS-2027-002');
  console.log('   [OK] RN02 verificado exitosamente.\n');

  // --------------------------------------------------------------------------
  // Test 4: Criterio 3 - Excepción: ARL a cargo de la empresa receptora (Sura)
  // --------------------------------------------------------------------------
  console.log('-> Test 4 (Criterio 3): Excepción empresa receptora (ARL Sura) sin romper regla UFPS...');
  const companyMissingEntityRes = await postFormalizarHandler(
    makeAuthRequest('http://localhost/api/v1/practicas/formalizar', 'POST', coordinatorUser, {
      studentId: 'est-1',
      companyId: 'comp-1',
      teacherId: 'doc-1',
      tutorId: 'tut-1',
      estadoPlanTrabajo: 'Aprobado',
      periodoLectivo: '2027-2',
      arlCoverageMode: 'EMPRESA_RECEPTORA',
      arlEntityName: '',
    })
  );
  assert.equal(companyMissingEntityRes.status, 400);

  const companyArlRes = await postFormalizarHandler(
    makeAuthRequest('http://localhost/api/v1/practicas/formalizar', 'POST', coordinatorUser, {
      studentId: 'est-1',
      companyId: 'comp-1',
      teacherId: 'doc-1',
      tutorId: 'tut-1',
      estadoPlanTrabajo: 'Aprobado',
      periodoLectivo: '2027-2',
      arlCoverageMode: 'EMPRESA_RECEPTORA',
      arlEntityName: 'ARL Sura',
      arlPolicyNumber: 'SURA-EMP-9988',
    })
  );
  assert.equal(companyArlRes.status, 201);
  const companyArlJson = await companyArlRes.json();
  assert.equal(companyArlJson.data.arlCoverage.mode, 'EMPRESA_RECEPTORA');
  assert.equal(companyArlJson.data.arlCoverage.entityName, 'ARL Sura');
  assert.equal(companyArlJson.data.arlCoverage.isInstitutionalDefault, false);

  // Subida de documento ARL en modo empresa receptora vs institucional
  const uploadCompanyRes = await uploadArlDocHandler(
    makeAuthRequest(
      'http://localhost/api/v1/estudiantes/est-1/arl/documento',
      'POST',
      studentUser,
      {
        practiceId: 'prac-arl-1',
        documentUrl: '/uploads/arl/sura-cert.pdf',
        expirationDate: '2027-12-01',
        arlCoverageMode: 'EMPRESA_RECEPTORA',
        arlEntityName: 'ARL Colmena',
        policyNumber: 'COL-7788',
      }
    ),
    { params: Promise.resolve({ id: 'est-1' }) }
  );
  assert.equal(uploadCompanyRes.status, 201);
  const uploadCompanyJson = await uploadCompanyRes.json();
  assert.equal(uploadCompanyJson.data.arlEntityName, 'ARL Colmena');
  assert.equal(uploadCompanyJson.data.arlCoverageMode, 'EMPRESA_RECEPTORA');

  // Regla institucional sigue intacta para el siguiente registro sin excepción
  const afterConfig = await getArlConfigHandler(
    makeAuthRequest('http://localhost/api/v1/configuracion/arl-institucional', 'GET', studentUser)
  );
  const afterConfigJson = await afterConfig.json();
  assert.equal(afterConfigJson.data.active.entityName, 'AXA Colpatria ARL / UFPS');

  console.log('   [OK] Criterio 3 verificado exitosamente.\n');

  console.log('==================================================================');
  console.log(' TODAS LAS PRUEBAS DE HU17 PASARON EXITOSAMENTE (100%)');
  console.log('==================================================================');
}

runTests().catch((err) => {
  console.error('❌ Error en suite de pruebas HU17:', err);
  process.exit(1);
});
