// ==============================================================================
// SIGETRAP - Servicio de Parametrización Institucional de ARL (HU17)
// Implementa:
//   - Criterio 1: Precarga automática de ARL institucional predeterminada (Positiva UFPS)
//   - Criterio 2: Modificación administrativa de la ARL institucional maestra
//   - RN01: Aseguradora por defecto institucional
//   - RN02: Historial de pólizas maestras sin sobreescribir prácticas pasadas
//   - RN03: Solo el rol ADMIN puede alterar la entidad ARL institucional predeterminada
// ==============================================================================

import {
  DEFAULT_INSTITUTIONAL_ARL,
  InstitutionalArlRepository,
  institutionalArlRepository,
} from '@/server/repositories/institutional-arl.repository';
import {
  AuthenticatedUser,
  InstitutionalArlResponseDTO,
  InstitutionalArlSettingDTO,
  UpdateInstitutionalArlDTO,
} from '@/types';

export class InstitutionalArlError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly field?: string;

  constructor(
    message: string,
    code: string = 'INSTITUTIONAL_ARL_ERROR',
    statusCode: number = 400,
    field?: string
  ) {
    super(message);
    this.name = 'InstitutionalArlError';
    this.code = code;
    this.statusCode = statusCode;
    this.field = field;
  }
}

export class InstitutionalArlService {
  constructor(private repo: InstitutionalArlRepository = institutionalArlRepository) {}

  /**
   * Obtiene la póliza institucional activa (con fallback seguro a Positiva UFPS)
   * para uso interno en formalización y alertas ARL (RN01).
   */
  async getActiveDefaultPolicy(): Promise<InstitutionalArlSettingDTO> {
    try {
      const active = await this.repo.findActive();
      if (active) {
        return active;
      }
    } catch {
      // Fallback institucional seguro en caso de tabla aún no migrada o entorno aislado
    }
    return { ...DEFAULT_INSTITUTIONAL_ARL };
  }

  /**
   * GET /api/v1/configuracion/arl-institucional
   * Consulta los parámetros activos de la póliza institucional UFPS y su historial.
   */
  async getConfiguration(
    actor?: AuthenticatedUser | null
  ): Promise<InstitutionalArlResponseDTO> {
    if (!actor || !actor.id) {
      throw new InstitutionalArlError(
        'Debe iniciar sesión para consultar la configuración institucional de ARL',
        'UNAUTHORIZED',
        401
      );
    }

    let active: InstitutionalArlSettingDTO | null = null;
    let history: InstitutionalArlSettingDTO[] = [];
    let isDefaultFallback = false;

    try {
      active = await this.repo.findActive();
      history = await this.repo.findHistory(20);
    } catch {
      active = null;
      history = [];
    }

    if (!active) {
      active = { ...DEFAULT_INSTITUTIONAL_ARL };
      isDefaultFallback = true;
      if (history.length === 0) {
        history = [active];
      }
    }

    return {
      active,
      history,
      isDefaultFallback,
    };
  }

  /**
   * PUT /api/v1/configuracion/arl-institucional
   * Actualiza la parametrización institucional (solo rol ADMIN - RN03).
   * Registra una nueva configuración activa conservando el historial (RN02).
   */
  async updateConfiguration(
    dto: UpdateInstitutionalArlDTO,
    actor?: AuthenticatedUser | null
  ): Promise<InstitutionalArlResponseDTO> {
    if (!actor || !actor.id) {
      throw new InstitutionalArlError(
        'Debe iniciar sesión como administrador para modificar la ARL institucional',
        'UNAUTHORIZED',
        401
      );
    }

    // RN03: Solo los usuarios con rol ADMIN pueden alterar la entidad ARL institucional
    if (actor.role !== 'ADMIN') {
      throw new InstitutionalArlError(
        'Acceso denegado: Solo los usuarios con rol ADMIN pueden alterar la entidad ARL institucional predeterminada (RN03)',
        'FORBIDDEN_ADMIN_ONLY',
        403
      );
    }

    const entityName = (dto.entityName ?? '').trim();
    if (entityName.length < 3) {
      throw new InstitutionalArlError(
        'El nombre de la entidad aseguradora ARL es obligatorio (mínimo 3 caracteres)',
        'INVALID_ENTITY_NAME',
        400,
        'entityName'
      );
    }

    const policyNumber = (dto.policyNumber ?? '').trim();
    if (policyNumber.length < 3) {
      throw new InstitutionalArlError(
        'El número de póliza colectiva institucional es obligatorio (mínimo 3 caracteres)',
        'INVALID_POLICY_NUMBER',
        400,
        'policyNumber'
      );
    }

    const nitTomador = (dto.nitTomador ?? '').trim();
    if (nitTomador.length < 5) {
      throw new InstitutionalArlError(
        'El NIT del tomador institucional es obligatorio (mínimo 5 caracteres)',
        'INVALID_NIT_TOMADOR',
        400,
        'nitTomador'
      );
    }

    const validFrom = dto.validFrom ? new Date(dto.validFrom) : new Date();
    if (Number.isNaN(validFrom.getTime())) {
      throw new InstitutionalArlError(
        'La fecha de inicio de vigencia (validFrom) no tiene un formato válido',
        'INVALID_VALID_FROM',
        400,
        'validFrom'
      );
    }

    let validUntil: Date | null = null;
    if (dto.validUntil !== undefined && dto.validUntil !== null && String(dto.validUntil).trim() !== '') {
      validUntil = new Date(dto.validUntil);
      if (Number.isNaN(validUntil.getTime())) {
        throw new InstitutionalArlError(
          'La fecha de fin de vigencia (validUntil) no tiene un formato válido',
          'INVALID_VALID_UNTIL',
          400,
          'validUntil'
        );
      }
      if (validUntil.getTime() <= validFrom.getTime()) {
        throw new InstitutionalArlError(
          'La fecha de fin de vigencia debe ser posterior a la fecha de inicio de vigencia',
          'INVALID_VALIDITY_RANGE',
          400,
          'validUntil'
        );
      }
    }

    const active = await this.repo.activateNewSetting({
      entityName,
      policyNumber,
      nitTomador,
      validFrom,
      validUntil,
      notes: dto.notes ? dto.notes.trim() : null,
      updatedById: actor.id,
    });

    const history = await this.repo.findHistory(20);

    return {
      active,
      history: history.length > 0 ? history : [active],
      isDefaultFallback: false,
    };
  }
}

let serviceInstance: InstitutionalArlService = new InstitutionalArlService();

export function getInstitutionalArlService(): InstitutionalArlService {
  return serviceInstance;
}

export function setInstitutionalArlServiceInstance(instance: InstitutionalArlService): void {
  serviceInstance = instance;
}
