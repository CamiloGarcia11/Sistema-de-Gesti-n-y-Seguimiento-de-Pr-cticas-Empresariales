// ==============================================================================
// SIGETRAP - Script de Semilla Inicial (Database Seeder)
// ==============================================================================

import { PrismaClient, Role, AgreementStatus, PracticeStatus, UserStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando la siembra de datos de prueba para SIGETRAP...');

  // 1. Limpiar base de datos (orden inverso de dependencias)
  await (prisma as any).studentSkillProfile?.deleteMany?.().catch(() => {});
  await prisma.practiceStatusHistory.deleteMany();
  await prisma.workPlan.deleteMany();
  await prisma.followUpVisit.deleteMany();
  await prisma.report.deleteMany();
  await prisma.evaluation.deleteMany();
  await prisma.practice.deleteMany();
  await prisma.application.deleteMany();
  await prisma.vacancy.deleteMany();
  await prisma.agreement.deleteMany();
  await prisma.user.deleteMany();
  await prisma.company.deleteMany();
  await prisma.studyPlan.deleteMany();
  await prisma.academicPeriod.deleteMany();
  await (prisma as any).ufpsSyncLog?.deleteMany?.().catch(() => {});
  await (prisma as any).institutionalArlSetting?.deleteMany?.().catch(() => {});

  const passwordHash = await bcrypt.hash('Password123!', 10);
  await prisma.studyPlan.create({
    data: {
      program: 'Ingeniería de Sistemas',
      name: 'Plan de Estudios Ingeniería de Sistemas',
      minCreditsForPractice: 100,
      minAverageForPractice: 3.0,
    },
  });

  // 2. Crear Empresa con Convenio VIGENTE (RN-01)
  const company = await prisma.company.create({
    data: {
      nit: '900123456-1',
      businessName: 'Tech Innovations Colombia S.A.S.',
      legalRepresentative: 'Carlos Mendoza',
      contactEmail: 'contacto@techinnovations.co',
      contactPhone: '+57 300 123 4567',
      address: 'Calle 100 # 15-20',
      city: 'Bogotá D.C.',
      agreements: {
        create: {
          agreementNumber: 'CONV-2026-001',
          status: AgreementStatus.VIGENTE,
          startDate: new Date('2026-01-01'),
          endDate: new Date('2028-12-31'),
          signedByDirector: true,
          documentUrl: 'https://storage.sigetrap.co/agreements/conv-2026-001.pdf',
          notes: 'Convenio marco de cooperación interinstitucional vigente',
        },
      },
    },
  });

  console.log('✅ Empresa y Convenio VIGENTE creados.');

  // 3. Crear Usuarios para cada Rol RBAC
  const director = await prisma.user.create({
    data: {
      email: 'director.sistemas@ufps.edu.co',
      name: 'Dr. Roberto Gómez (Director)',
      passwordHash,
      documentNumber: '1010203040',
      role: Role.DIRECTOR_PROGRAMA,
      program: 'Ingeniería de Sistemas',
      status: UserStatus.ACTIVO,
      isActive: true,
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: 'admin.sigetrap@ufps.edu.co',
      name: 'Administrador del Sistema',
      passwordHash,
      documentNumber: '1000000001',
      role: Role.ADMIN,
      status: UserStatus.ACTIVO,
      isActive: true,
    },
  });

  const teacher = await prisma.user.create({
    data: {
      email: 'docente.practica@ufps.edu.co',
      name: 'Ing. Laura Restrepo (Docente Supervisor)',
      passwordHash,
      documentNumber: '1020304050',
      role: Role.DOCENTE_PRACTICA,
      program: 'Ingeniería de Sistemas',
      specialty: 'Ingeniería de Software',
      availableHours: 40,
      status: UserStatus.ACTIVO,
      isActive: true,
    },
  });

  const tutor = await prisma.user.create({
    data: {
      email: 'tutor@techinnovations.co',
      name: 'Ing. Andrés Silva (Tutor Empresarial)',
      passwordHash,
      documentNumber: '1030405060',
      role: Role.TUTOR_EMPRESARIAL,
      companyId: company.id,
      status: UserStatus.ACTIVO,
      isActive: true,
    },
  });

  const student = await prisma.user.create({
    data: {
      email: 'estudiante@ufps.edu.co',
      name: 'Juan David Pérez (Estudiante Practicante)',
      passwordHash,
      documentNumber: '1090123456',
      studentCode: '1152001',
      academicAverage: 4.25,
      approvedCredits: 130,
      role: Role.ESTUDIANTE,
      program: 'Ingeniería de Sistemas',
      status: UserStatus.ACTIVO,
      isActive: true,
    },
  });

  console.log('✅ Usuarios para los 5 roles creados con contraseña: Password123!');

  // 3.5 Crear Periodos Lectivos Iniciales (HU05 / CU02)
  await prisma.academicPeriod.createMany({
    data: [
      {
        code: '2026-1',
        name: 'Primer Semestre Académico 2026',
        description: 'Periodo lectivo para convocatorias e informes del primer semestre 2026.',
        startDate: new Date('2026-02-01'),
        endDate: new Date('2026-06-30'),
        vacanciesStartDate: new Date('2026-02-01'),
        vacanciesEndDate: new Date('2026-03-15'),
        reportsStartDate: new Date('2026-03-01'),
        reportsEndDate: new Date('2026-06-25'),
        status: 'Cerrado',
        isActive: false,
        createdById: director.id,
      },
      {
        code: '2026-2',
        name: 'Segundo Semestre Académico 2026',
        description: 'Periodo lectivo vigente para convocatorias e informes del segundo semestre 2026.',
        startDate: new Date('2026-08-01'),
        endDate: new Date('2026-12-15'),
        vacanciesStartDate: new Date('2026-08-01'),
        vacanciesEndDate: new Date('2026-09-30'),
        reportsStartDate: new Date('2026-09-01'),
        reportsEndDate: new Date('2026-12-10'),
        status: 'Abierto',
        isActive: true,
        createdById: director.id,
      },
    ],
  });
  console.log('✅ Periodos lectivos iniciales (2026-1 y 2026-2) creados.');

  // 4. Crear Vacante
  const vacancy = await prisma.vacancy.create({
    data: {
      companyId: company.id,
      createdById: tutor.id,
      title: 'Desarrollador Fullstack Junior / Practicante',
      description: 'Participación en el desarrollo de microservicios y frontend en Next.js.',
      requirements: 'Estudiante de 9no o 10mo semestre con conocimientos en TypeScript, React y SQL.',
      vacanciesCount: 2,
    },
  });

  // 5. Crear Práctica de ejemplo en estado ACEPTADO_ARL_PENDIENTE para probar RN-06
  const practice = await prisma.practice.create({
    data: {
      studentId: student.id,
      companyId: company.id,
      vacancyId: vacancy.id,
      teacherId: teacher.id,
      tutorId: tutor.id,
      directorId: director.id,
      currentStatus: PracticeStatus.ACEPTADO_ARL_PENDIENTE,
      presentationLetterUrl: 'https://storage.sigetrap.co/docs/oficio_presentacion_juan_perez.pdf',
      statusHistory: {
        createMany: {
          data: [
            {
              fromStatus: PracticeStatus.ASPIRANTE,
              toStatus: PracticeStatus.POSTULADO,
              changedByUserId: student.id,
              notes: 'Postulación inicial a la vacante',
            },
            {
              fromStatus: PracticeStatus.POSTULADO,
              toStatus: PracticeStatus.PRESENTADO_A_EMPRESA,
              changedByUserId: director.id,
              notes: 'Emisión de Oficio de Presentación #OP-2026-45',
            },
            {
              fromStatus: PracticeStatus.PRESENTADO_A_EMPRESA,
              toStatus: PracticeStatus.ACEPTADO_ARL_PENDIENTE,
              changedByUserId: tutor.id,
              notes: 'Estudiante seleccionado tras entrevista técnica. Pendiente afiliación ARL.',
            },
          ],
        },
      },
    },
  });

  console.log(`✅ Práctica de prueba creada con ID: ${practice.id} (Estado: ${practice.currentStatus})`);

  // 6. Semilla de perfiles técnicos/humanos y estudiantes elegibles adicionales para HU22
  const extraStudents = [
    {
      email: 'camila.rodriguez@ufps.edu.co',
      name: 'Camila Andrea Rodríguez Mendoza',
      documentNumber: '1090200101',
      studentCode: '1152101',
      academicAverage: 4.52,
      approvedCredits: 138,
      technicalSkills: ['Python', 'PostgreSQL', 'FastAPI', 'Docker', 'AWS'],
      softSkills: ['Liderazgo', 'Comunicación Asertiva', 'Pensamiento Crítico'],
      languages: ['Español (Nativo)', 'Inglés (B2)'],
    },
    {
      email: 'mateo.castellanos@ufps.edu.co',
      name: 'Mateo Alejandro Castellanos Vera',
      documentNumber: '1090200102',
      studentCode: '1152102',
      academicAverage: 4.35,
      approvedCredits: 132,
      technicalSkills: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'Node.js'],
      softSkills: ['Trabajo en Equipo', 'Adaptabilidad', 'Creatividad'],
      languages: ['Español (Nativo)', 'Inglés (B1)'],
    },
    {
      email: 'valentina.duarte@ufps.edu.co',
      name: 'Valentina Sofía Duarte Quintero',
      documentNumber: '1090200103',
      studentCode: '1152103',
      academicAverage: 4.41,
      approvedCredits: 135,
      technicalSkills: ['Java', 'Spring Boot', 'PostgreSQL', 'DevOps', 'Kubernetes'],
      softSkills: ['Orientación a Resultados', 'Liderazgo', 'Gestión del Tiempo'],
      languages: ['Español (Nativo)', 'Inglés (C1)'],
    },
    {
      email: 'santiago.barrera@ufps.edu.co',
      name: 'Santiago Felipe Barrera Niño',
      documentNumber: '1090200104',
      studentCode: '1152104',
      academicAverage: 3.92,
      approvedCredits: 124,
      technicalSkills: [],
      softSkills: [],
      languages: ['Español (Nativo)'],
    },
  ];

  await (prisma as any).studentSkillProfile?.create?.({
    data: {
      userId: student.id,
      technicalSkills: ['TypeScript', 'React', 'Next.js', 'PostgreSQL'],
      softSkills: ['Trabajo en Equipo', 'Comunicación Asertiva', 'Adaptabilidad'],
      languages: ['Español (Nativo)', 'Inglés (B2)'],
    },
  }).catch(() => {});

  for (const es of extraStudents) {
    const createdStudent = await prisma.user.create({
      data: {
        email: es.email,
        name: es.name,
        passwordHash,
        documentNumber: es.documentNumber,
        studentCode: es.studentCode,
        academicAverage: es.academicAverage,
        approvedCredits: es.approvedCredits,
        role: Role.ESTUDIANTE,
        program: 'Ingeniería de Sistemas',
        status: UserStatus.ACTIVO,
        isActive: true,
      },
    });

    if (es.technicalSkills.length > 0 || es.softSkills.length > 0) {
      await (prisma as any).studentSkillProfile?.create?.({
        data: {
          userId: createdStudent.id,
          technicalSkills: es.technicalSkills,
          softSkills: es.softSkills,
          languages: es.languages,
        },
      }).catch(() => {});
    }
  }

  console.log('✅ Perfiles técnicos/humanos (HU22) creados.');
  // 7. Configuración institucional predeterminada de ARL (HU17)
  await prisma.institutionalArlSetting.create({
    data: {
      entityName: 'Positiva Compañía de Seguros / UFPS',
      policyNumber: 'POL-UFPS-2026-001',
      nitTomador: '890500622-6',
      isActive: true,
      validFrom: new Date('2026-01-01T00:00:00.000Z'),
      validUntil: new Date('2026-12-31T23:59:59.000Z'),
      notes: 'Convenio marco institucional vigente UFPS - Positiva ARL',
      updatedById: admin.id,
    },
  });
  console.log('✅ Configuración institucional ARL predeterminada (Positiva UFPS) creada.');
  console.log('🚀 Semilla completada exitosamente.');
}

main()
  .catch((e) => {
    console.error('Error en seeder:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
