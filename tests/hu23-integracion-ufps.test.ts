// ==============================================================================
// SIGETRAP - Suite de Pruebas HU23: Integración y Sincronización Semestral UFPS
//
// Criterios de Aceptación y Reglas de Negocio Evaluados:
//   - Criterio 1: Conexión segura TLS/HTTPS, validación de credenciales y retries
//   - Criterio 2: Sincronización de estudiantes (matrícula, créditos, promedio, elegibilidad >=100 y >=3.0)
//   - Criterio 3: Actualización del directorio de docentes tutores activos
//   - Criterio 4: Bitácora de sincronización (ufps_sync_logs) y tolerancia a fallos sin corromper datos
//   - RN01: No duplicidad (homologación unívoca por documento o código estudiantil)
//   - RN02: Conservación de trazabilidad local (prácticas/calificaciones previas intactas)
//   - RN03: Ejecución manual (solo rol ADMIN) y programada (worker batch semestral)
// ==============================================================================

import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { generateToken } from '../src/lib/auth';
import { UfpsIntegrationRepository } from '../src/server/repositories/ufps-integration.repository';
import {
  UfpsIntegrationService,
  setUfpsIntegrationServiceInstance,
} from '../src/server/services/ufps-integration.service';
import { ufpsSyncCronWorker } from '../src/server/jobs/ufps-sync.cron';
import { POST as postSyncStudents } from '../src/app/api/v1/integracion/ufps/sincronizar-estudiantes/route';
import { POST as postSyncTeachers } from '../src/app/api/v1/integracion/ufps/sincronizar-docentes/route';
import { GET as getUfpsStatus } from '../src/app/api/v1/integracion/ufps/estado/route';
import type { AuthenticatedUser, UfpsSyncLogDTO } from '../src/types';

class InMemoryUfpsIntegrationRepository extends UfpsIntegrationRepository {
  public users: any[] = [];
  public practices: any[] = [];
  public logs: UfpsSyncLogDTO[] = [];

  constructor(initialUsers: any[] = [], initialPractices: any[] = []) {
    super();
    this.users = initialUsers.map((u) => ({ ...u }));
    this.practices = initialPractices.map((p) => ({ ...p }));
  }

  override async findStudentForHomologation(params: {
    studentCode: string;
    documentType: string;
    documentNumber: string;
  }) {
    return (
      this.users.find(
        (u) =>
          !u.deletedAt &&
          (u.studentCode === params.studentCode.trim() ||
            u.documentNumber === params.documentNumber.trim())
      ) || null
    );
  }

  override async findTeacherForHomologation(params: {
    documentType: string;
    documentNumber: string;
    email: string;
  }) {
    return (
      this.users.find(
        (u) =>
          !u.deletedAt &&
          (u.documentNumber === params.documentNumber.trim() ||
            u.email === params.email.trim().toLowerCase())
      ) || null
    );
  }

  override async upsertSynchronizedStudent(params: any) {
    if (params.existingUserId) {
      const idx = this.users.findIndex((u) => u.id === params.existingUserId);
      this.users[idx] = {
        ...this.users[idx],
        name: params.name,
        documentType: params.documentType,
        documentNumber: params.documentNumber,
        studentCode: params.studentCode,
        program: params.program,
        enrolledPeriod: params.academicPeriod,
        approvedCredits: params.approvedCredits,
        academicAverage: params.academicAverage,
        isPracticeEligible: params.isPracticeEligible,
        status: params.isEnrolledActive ? 'ACTIVO' : 'INACTIVO',
        isActive: params.isEnrolledActive,
        lastUfpsSyncAt: params.syncedAt,
      };
      return { action: 'updated' as const, userId: params.existingUserId };
    }

    const id = `est-sync-${this.users.length + 1}`;
    this.users.push({
      id,
      email: params.email,
      name: params.name,
      documentType: params.documentType,
      documentNumber: params.documentNumber,
      role: 'ESTUDIANTE',
      status: params.isEnrolledActive ? 'ACTIVO' : 'INACTIVO',
      isActive: params.isEnrolledActive,
      studentCode: params.studentCode,
      approvedCredits: params.approvedCredits,
      academicAverage: params.academicAverage,
      enrolledPeriod: params.academicPeriod,
      isPracticeEligible: params.isPracticeEligible,
      program: params.program,
      lastUfpsSyncAt: params.syncedAt,
      deletedAt: null,
    });
    return { action: 'created' as const, userId: id };
  }

  override async upsertSynchronizedTeacher(params: any) {
    if (params.existingUserId) {
      const idx = this.users.findIndex((u) => u.id === params.existingUserId);
      this.users[idx] = {
        ...this.users[idx],
        name: params.name,
        documentType: params.documentType,
        documentNumber: params.documentNumber,
        program: params.program,
        specialty: params.specialty,
        availableHours: params.availableHours,
        status: params.isActive ? 'ACTIVO' : 'INACTIVO',
        isActive: params.isActive,
        lastUfpsSyncAt: params.syncedAt,
      };
      return { action: 'updated' as const, userId: params.existingUserId };
    }

    const id = `doc-sync-${this.users.length + 1}`;
    this.users.push({
      id,
      email: params.email,
      name: params.name,
      documentType: params.documentType,
      documentNumber: params.documentNumber,
      role: 'DOCENTE_PRACTICA',
      status: params.isActive ? 'ACTIVO' : 'INACTIVO',
      isActive: params.isActive,
      program: params.program,
      specialty: params.specialty,
      availableHours: params.availableHours,
      lastUfpsSyncAt: params.syncedAt,
      deletedAt: null,
    });
    return { action: 'created' as const, userId: id };
  }

  override async deactivateMissingTeachers(activeDocumentNumbers: string[], program: string) {
    let count = 0;
    this.users = this.users.map((u) => {
      if (
        u.role === 'DOCENTE_PRACTICA' &&
        u.program === program &&
        u.isActive &&
        !activeDocumentNumbers.includes(u.documentNumber)
      ) {
        count++;
        return { ...u, status: 'INACTIVO', isActive: false };
      }
      return u;
    });
    return count;
  }

  override async createSyncLog(params: any): Promise<UfpsSyncLogDTO> {
    const log: UfpsSyncLogDTO = {
      id: `log-${this.logs.length + 1}`,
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
      errorDetails: params.errorDetails || [],
      summaryMetadata: params.summaryMetadata || null,
      triggeredById: params.triggeredById ?? null,
      triggeredByName: 'Administrador',
      startedAt: params.startedAt.toISOString(),
      finishedAt: params.finishedAt.toISOString(),
      durationMs: params.durationMs,
    };
    this.logs.unshift(log);
    return log;
  }

  override async findLastSync(): Promise<UfpsSyncLogDTO | null> {
    return this.logs[0] || null;
  }

  override async findLastSuccessfulSync(): Promise<UfpsSyncLogDTO | null> {
    return this.logs.find((l) => l.status === 'EXITO' || l.status === 'PARCIAL') || null;
  }

  override async findRecentLogs(limit: number = 15): Promise<UfpsSyncLogDTO[]> {
    return this.logs.slice(0, limit);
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
  console.log(' INICIANDO SUITE DE PRUEBAS HU23: INTEGRACIÓN ACADÉMICA UFPS');
  console.log('==================================================================\n');

  const adminUser: AuthenticatedUser = {
    id: 'admin-1',
    email: 'admin.sigetrap@ufps.edu.co',
    role: 'ADMIN',
    name: 'Administrador TI',
    status: 'ACTIVO',
    tokenVersion: 1,
  };
  const coordinatorUser: AuthenticatedUser = {
    id: 'dir-1',
    email: 'director@ufps.edu.co',
    role: 'DIRECTOR_PROGRAMA',
    name: 'Director Programa',
    status: 'ACTIVO',
    tokenVersion: 1,
  };

  // Usuario existente (para probar RN01 no duplicidad) y práctica cerrada (RN02 trazabilidad)
  const repo = new InMemoryUfpsIntegrationRepository(
    [
      {
        id: 'est-existing-1',
        email: 'laura.gomez@ufps.edu.co',
        name: 'Laura Gómez',
        documentType: 'CC',
        documentNumber: '1090111222',
        studentCode: '1151901',
        role: 'ESTUDIANTE',
        status: 'ACTIVO',
        isActive: true,
        approvedCredits: 95,
        academicAverage: 3.4,
        isPracticeEligible: false,
        program: 'Ingeniería de Sistemas',
        deletedAt: null,
      },
      {
        id: 'doc-old-1',
        email: 'antiguo.docente@ufps.edu.co',
        name: 'Prof. Retirado',
        documentType: 'CC',
        documentNumber: '77777777',
        role: 'DOCENTE_PRACTICA',
        status: 'ACTIVO',
        isActive: true,
        program: 'Ingeniería de Sistemas',
        deletedAt: null,
      },
    ],
    [
      {
        id: 'prac-hist-1',
        studentId: 'est-existing-1',
        currentStatus: 'CERRADA',
        finalScore: 4.6,
      },
    ]
  );

  // --------------------------------------------------------------------------
  // Test 1: Criterio 1 - Conexión segura TLS/HTTPS y rechazo de HTTP inseguro
  // --------------------------------------------------------------------------
  console.log('-> Test 1 (Criterio 1): Validación TLS/HTTPS y prueba de enlace con servidor UFPS...');
  const insecureService = new UfpsIntegrationService(repo, {
    apiUrl: 'http://academico.ufps.edu.co/api/v1',
    apiKey: 'key',
    clientId: 'client',
    clientSecret: 'secret',
  });
  const insecureResult = await insecureService.testConnection(adminUser);
  assert.equal(insecureResult.connected, false);
  assert.equal(insecureResult.tlsSecure, false);
  assert.ok(insecureResult.message.includes('HTTPS/TLS'));

  let callCount = 0;
  const secureService = new UfpsIntegrationService(
    repo,
    {
      apiUrl: 'https://academico.ufps.edu.co/api/v1/sigetrap',
      apiKey: 'ufps-test-key',
      clientId: 'sigetrap-client',
      clientSecret: 'ufps-secret',
      timeoutMs: 3000,
      maxRetries: 3,
      retryDelayMs: 10,
    },
    async (url, init) => {
      callCount++;
      // Simular fallo transitorio en el primer intento para probar retries
      if (url.endsWith('/health') && callCount === 1) {
        return new Response('Service Unavailable', { status: 503 });
      }
      if (url.endsWith('/health')) {
        assert.equal(
          (init.headers as Record<string, string>)['Authorization'],
          'Bearer ufps-test-key'
        );
        return new Response(
          JSON.stringify({ status: 'OK', version: '2.4.1', message: 'Servidor UFPS operativo' }),
          { status: 200 }
        );
      }
      if (url.includes('/estudiantes')) {
        return new Response(
          JSON.stringify({
            data: [
              // Actualiza estudiante existente (RN01) y habilita elegibilidad (105 >= 100, 3.8 >= 3.0)
              {
                studentCode: '1151901',
                documentType: 'CC',
                documentNumber: '1090111222',
                name: 'Laura Gómez',
                email: 'laura.gomez@ufps.edu.co',
                academicPeriod: '2026-2',
                isEnrolledActive: true,
                approvedCredits: 105,
                academicAverage: 3.8,
              },
              // Nuevo estudiante NO elegible aún (80 créditos < 100)
              {
                studentCode: '1152105',
                documentType: 'CC',
                documentNumber: '1090333444',
                name: 'Carlos Ruiz',
                email: 'carlos.ruiz@ufps.edu.co',
                academicPeriod: '2026-2',
                isEnrolledActive: true,
                approvedCredits: 80,
                academicAverage: 4.1,
              },
              // Registro corrupto (promedio > 5.0) -> tolerancia a fallos (Criterio 4)
              {
                studentCode: '1159999',
                documentType: 'CC',
                documentNumber: '1090999888',
                name: 'Registro Corrupto',
                email: 'corrupto@ufps.edu.co',
                academicPeriod: '2026-2',
                isEnrolledActive: true,
                approvedCredits: 110,
                academicAverage: 7.5,
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/docentes')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                documentType: 'CC',
                documentNumber: '1020304050',
                name: 'Ing. Laura Restrepo',
                email: 'laura.restrepo@ufps.edu.co',
                specialty: 'Arquitectura de Software',
                availableHours: 40,
                isActive: true,
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response('Not Found', { status: 404 });
    }
  );
  setUfpsIntegrationServiceInstance(secureService);

  const statusWithCheckRes = await getUfpsStatus(
    makeAuthRequest(
      'http://localhost/api/v1/integracion/ufps/estado?checkConnection=true',
      'GET',
      adminUser
    )
  );
  assert.equal(statusWithCheckRes.status, 200);
  const statusJson = await statusWithCheckRes.json();
  assert.equal(statusJson.data.tlsSecure, true);
  assert.equal(statusJson.data.connectionCheck.connected, true);
  assert.equal(callCount, 2); // 1 fallo + 1 retry exitoso
  console.log('   [OK] Criterio 1 verificado (HTTPS/TLS + retries).\n');

  // --------------------------------------------------------------------------
  // Test 2: Criterio 2, RN01, RN02 & RN03 - Sincronización estudiantil
  // --------------------------------------------------------------------------
  console.log('-> Test 2 (Criterio 2, RN01, RN02, RN03): Sincronización estudiantil y elegibilidad...');
  // RN03: Usuario no ADMIN bloqueado con 403
  const forbiddenSync = await postSyncStudents(
    makeAuthRequest(
      'http://localhost/api/v1/integracion/ufps/sincronizar-estudiantes',
      'POST',
      coordinatorUser,
      { academicPeriod: '2026-2' }
    )
  );
  assert.equal(forbiddenSync.status, 403);

  const syncStudentsRes = await postSyncStudents(
    makeAuthRequest(
      'http://localhost/api/v1/integracion/ufps/sincronizar-estudiantes',
      'POST',
      adminUser,
      { academicPeriod: '2026-2' }
    )
  );
  assert.equal(syncStudentsRes.status, 200);
  const syncStudentsJson = await syncStudentsRes.json();
  assert.equal(syncStudentsJson.data.status, 'PARCIAL'); // 2 válidos, 1 corrupto omitido
  assert.equal(syncStudentsJson.data.updatedCount, 1); // Laura actualizada sin duplicar (RN01)
  assert.equal(syncStudentsJson.data.createdCount, 1); // Carlos creado
  assert.equal(syncStudentsJson.data.errorCount, 1); // Registro corrupto en bitácora (Criterio 4)
  assert.equal(syncStudentsJson.data.eligibleCount, 1); // Solo Laura (>=100 y >=3.0)

  const lauraUsers = repo.users.filter((u) => u.studentCode === '1151901');
  assert.equal(lauraUsers.length, 1); // RN01: cero duplicidad
  assert.equal(lauraUsers[0].approvedCredits, 105);
  assert.equal(lauraUsers[0].academicAverage, 3.8);
  assert.equal(lauraUsers[0].isPracticeEligible, true);

  const carlos = repo.users.find((u) => u.studentCode === '1152105');
  assert.equal(carlos.isPracticeEligible, false);

  // RN02: Práctica histórica cerrada intacta
  assert.equal(repo.practices[0].currentStatus, 'CERRADA');
  assert.equal(repo.practices[0].finalScore, 4.6);
  console.log('   [OK] Criterio 2, RN01, RN02 y RN03 verificados.\n');

  // --------------------------------------------------------------------------
  // Test 3: Criterio 3 - Actualización del directorio docente
  // --------------------------------------------------------------------------
  console.log('-> Test 3 (Criterio 3): Actualización del directorio docente...');
  const syncTeachersRes = await postSyncTeachers(
    makeAuthRequest(
      'http://localhost/api/v1/integracion/ufps/sincronizar-docentes',
      'POST',
      adminUser,
      { deactivateMissing: true }
    )
  );
  assert.equal(syncTeachersRes.status, 200);
  const syncTeachersJson = await syncTeachersRes.json();
  assert.equal(syncTeachersJson.data.createdCount, 1);
  assert.equal(syncTeachersJson.data.deactivatedCount, 1);

  const activeTeacher = repo.users.find((u) => u.documentNumber === '1020304050');
  assert.equal(activeTeacher.role, 'DOCENTE_PRACTICA');
  assert.equal(activeTeacher.isActive, true);
  const oldTeacher = repo.users.find((u) => u.documentNumber === '77777777');
  assert.equal(oldTeacher.isActive, false);
  console.log('   [OK] Criterio 3 verificado.\n');

  // --------------------------------------------------------------------------
  // Test 4: Criterio 4 & RN03 - Tolerancia a fallos + ejecución programada (cron)
  // --------------------------------------------------------------------------
  console.log('-> Test 4 (Criterio 4 & RN03): Tolerancia a fallos de red y worker programado...');
  const failingService = new UfpsIntegrationService(
    repo,
    {
      apiUrl: 'https://academico.ufps.edu.co/api/v1/sigetrap',
      apiKey: 'key',
      clientId: 'client',
      clientSecret: 'secret',
      timeoutMs: 500,
      maxRetries: 2,
      retryDelayMs: 5,
    },
    async () => {
      throw new Error('ECONNREFUSED servidor central UFPS');
    }
  );
  setUfpsIntegrationServiceInstance(failingService);

  const failedRes = await postSyncStudents(
    makeAuthRequest(
      'http://localhost/api/v1/integracion/ufps/sincronizar-estudiantes',
      'POST',
      adminUser,
      { academicPeriod: '2026-2' }
    )
  );
  assert.equal(failedRes.status, 502);
  // Datos locales no se corrompieron
  assert.equal(repo.users.find((u) => u.studentCode === '1151901')?.approvedCredits, 105);
  assert.equal(repo.logs[0].status, 'ERROR');

  // Restaurar servicio seguro y probar ejecución batch programada (RN03)
  setUfpsIntegrationServiceInstance(secureService);
  const batchResult = await ufpsSyncCronWorker.runSemesterSync('2026-2');
  assert.equal(batchResult.students.triggerMode, 'PROGRAMADA');
  assert.equal(batchResult.teachers.triggerMode, 'PROGRAMADA');
  console.log('   [OK] Criterio 4 y ejecución programada verificados.\n');

  console.log('==================================================================');
  console.log(' TODAS LAS PRUEBAS DE HU23 PASARON EXITOSAMENTE (100%)');
  console.log('==================================================================');
}

runTests().catch((err) => {
  console.error('❌ Error en suite de pruebas HU23:', err);
  process.exit(1);
});
