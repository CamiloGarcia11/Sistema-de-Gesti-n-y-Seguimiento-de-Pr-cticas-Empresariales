// ==============================================================================
// SIGETRAP - Worker Programado de Sincronización Semestral UFPS (HU23 - RN03)
// Ejecuta el batch semestral al inicio de cada periodo lectivo (enero y julio)
// ==============================================================================

import {
  getUfpsIntegrationService,
  UFPS_SEMESTER_SYNC_CRON_EXPRESSION,
} from '@/server/services/ufps-integration.service';
import type { UfpsSyncExecutionResultDTO } from '@/types';

export interface UfpsSyncCronStatus {
  cronExpression: string;
  isRunning: boolean;
  isScheduled: boolean;
  lastRunAt: Date | null;
  lastStudentsSummary: UfpsSyncExecutionResultDTO | null;
  lastTeachersSummary: UfpsSyncExecutionResultDTO | null;
}

export class UfpsSyncCronWorker {
  private timer: ReturnType<typeof setInterval> | null = null;
  private isExecuting = false;
  private lastRunAt: Date | null = null;
  private lastStudentsSummary: UfpsSyncExecutionResultDTO | null = null;
  private lastTeachersSummary: UfpsSyncExecutionResultDTO | null = null;

  async runSemesterSync(academicPeriod: string = '2026-1'): Promise<{
    students: UfpsSyncExecutionResultDTO;
    teachers: UfpsSyncExecutionResultDTO;
  }> {
    this.isExecuting = true;
    try {
      const service = getUfpsIntegrationService();
      const students = await service.syncStudents({
        academicPeriod,
        triggerMode: 'PROGRAMADA',
      });
      const teachers = await service.syncTeachers({
        triggerMode: 'PROGRAMADA',
      });
      this.lastRunAt = new Date();
      this.lastStudentsSummary = students;
      this.lastTeachersSummary = teachers;
      return { students, teachers };
    } finally {
      this.isExecuting = false;
    }
  }

  start(intervalMs = 24 * 60 * 60 * 1000): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      const now = new Date();
      const month = now.getUTCMonth() + 1;
      const day = now.getUTCDate();
      // Ejecutar automáticamente el 1 de enero (semestre I) y 1 de julio (semestre II)
      if ((month === 1 || month === 7) && day === 1) {
        const period = `${now.getUTCFullYear()}-${month === 1 ? '1' : '2'}`;
        void this.runSemesterSync(period);
      }
    }, intervalMs);

    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getStatus(): UfpsSyncCronStatus {
    return {
      cronExpression: UFPS_SEMESTER_SYNC_CRON_EXPRESSION,
      isRunning: this.isExecuting,
      isScheduled: this.timer !== null,
      lastRunAt: this.lastRunAt,
      lastStudentsSummary: this.lastStudentsSummary,
      lastTeachersSummary: this.lastTeachersSummary,
    };
  }
}

export const ufpsSyncCronWorker = new UfpsSyncCronWorker();
