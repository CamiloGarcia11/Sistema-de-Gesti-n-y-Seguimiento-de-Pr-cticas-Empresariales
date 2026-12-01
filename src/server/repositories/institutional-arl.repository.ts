// ==============================================================================
// SIGETRAP - Repositorio de Configuración Institucional de ARL (HU17)
// Entidad BD: institutional_arl_settings
// Reglas de Negocio: RN01 (Póliza por defecto UFPS), RN02 (Historial inmutable)
// ==============================================================================

import prisma from '@/lib/prisma';
import { InstitutionalArlSettingDTO } from '@/types';

export const DEFAULT_INSTITUTIONAL_ARL: InstitutionalArlSettingDTO = {
  id: 'default-positiva-ufps-2026',
  entityName: 'Positiva Compañía de Seguros / UFPS',
  policyNumber: 'POL-UFPS-2026-001',
  nitTomador: '890500622-6',
  isActive: true,
  validFrom: '2026-01-01T00:00:00.000Z',
  validUntil: '2026-12-31T23:59:59.000Z',
  notes: 'Convenio marco institucional vigente UFPS - Positiva ARL',
  updatedById: null,
  updatedByName: 'Sistema SIGETRAP',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

function mapRecordToDTO(record: any): InstitutionalArlSettingDTO {
  return {
    id: record.id,
    entityName: record.entityName,
    policyNumber: record.policyNumber,
    nitTomador: record.nitTomador,
    isActive: Boolean(record.isActive),
    validFrom:
      record.validFrom instanceof Date
        ? record.validFrom.toISOString()
        : String(record.validFrom),
    validUntil: record.validUntil
      ? record.validUntil instanceof Date
        ? record.validUntil.toISOString()
        : String(record.validUntil)
      : null,
    notes: record.notes ?? null,
    updatedById: record.updatedById ?? null,
    updatedByName: record.updatedBy?.name ?? null,
    createdAt:
      record.createdAt instanceof Date
        ? record.createdAt.toISOString()
        : String(record.createdAt || new Date().toISOString()),
    updatedAt:
      record.updatedAt instanceof Date
        ? record.updatedAt.toISOString()
        : String(record.updatedAt || new Date().toISOString()),
  };
}

export class InstitutionalArlRepository {
  /**
   * Consulta la configuración institucional activa de ARL
   */
  async findActive(): Promise<InstitutionalArlSettingDTO | null> {
    const record = await prisma.institutionalArlSetting.findFirst({
      where: { isActive: true },
      orderBy: [{ validFrom: 'desc' }, { createdAt: 'desc' }],
      include: {
        updatedBy: {
          select: { id: true, name: true },
        },
      },
    });

    return record ? mapRecordToDTO(record) : null;
  }

  /**
   * Consulta el historial de configuraciones institucionales de ARL (RN02)
   */
  async findHistory(limit: number = 20): Promise<InstitutionalArlSettingDTO[]> {
    const records = await prisma.institutionalArlSetting.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      take: limit,
      include: {
        updatedBy: {
          select: { id: true, name: true },
        },
      },
    });

    return records.map(mapRecordToDTO);
  }

  /**
   * Desactiva la póliza maestra anterior y crea la nueva configuración activa
   * preservando el historial (RN02) sin sobreescribir prácticas pasadas.
   */
  async activateNewSetting(params: {
    entityName: string;
    policyNumber: string;
    nitTomador: string;
    validFrom: Date;
    validUntil: Date | null;
    notes?: string | null;
    updatedById: string;
  }): Promise<InstitutionalArlSettingDTO> {
    const created = await prisma.$transaction(async (tx) => {
      await tx.institutionalArlSetting.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      });

      return tx.institutionalArlSetting.create({
        data: {
          entityName: params.entityName,
          policyNumber: params.policyNumber,
          nitTomador: params.nitTomador,
          isActive: true,
          validFrom: params.validFrom,
          validUntil: params.validUntil,
          notes: params.notes ?? null,
          updatedById: params.updatedById,
        },
        include: {
          updatedBy: {
            select: { id: true, name: true },
          },
        },
      });
    });

    return mapRecordToDTO(created);
  }
}

export const institutionalArlRepository = new InstitutionalArlRepository();
