# Bitácora Técnica de Homologación — HU23 (Integración SIGETRAP ↔ Servidor Central UFPS)

**Coordinación Técnica:** Equipo de Desarrollo SIGETRAP & Ing. Jorge (TI UFPS)  
**Estado:** Implementado en rama `feature/HU23-integracion-sincronizacion-ufps`

## 1. Arquitectura y Seguridad del Enlace (Criterio 1)
- **Protocolo:** `HTTPS / TLS` obligatorio (`UfpsIntegrationService.assertSecureConfiguration` rechaza cualquier URL que no utilice `https:`).
- **Autenticación:** Cabeceras institucionales `Authorization: Bearer <UFPS_API_KEY>`, `X-Client-Id: <UFPS_SERVICE_CLIENT_ID>` y `X-Client-Secret: <UFPS_SERVICE_SECRET>`.
- **Resiliencia:** Cliente HTTP con `AbortController` (`UFPS_API_TIMEOUT_MS`, por defecto `10000 ms`) y reintentos con espera incremental (`UFPS_API_MAX_RETRIES`, por defecto `3`).

## 2. Tabla de Homologación de Campos

### 2.1 Estudiantes (`GET /estudiantes?periodo={academicPeriod}` → Tabla `users`)
| Campo Servidor UFPS | Campo SIGETRAP (`users`) | Regla de Homologación / Validación |
|---|---|---|
| `studentCode` | `student_code` | Llave unívoca principal (**RN01**) |
| `documentType` | `document_type` | Tipo de documento (`CC`, `TI`, `CE`) |
| `documentNumber` | `document_number` | Llave unívoca alterna (**RN01**) |
| `name` | `name` | Nombre completo |
| `email` | `email` | Correo institucional normalizado en minúsculas |
| `academicPeriod` | `enrolled_period` | Periodo lectivo sincronizado |
| `isEnrolledActive` | `status` (`ACTIVO`/`INACTIVO`), `is_active` | Estado de matrícula activa en el periodo |
| `approvedCredits` | `approved_credits` | Entero `>= 0` |
| `academicAverage` | `academic_average` | Decimal en rango `0.0 - 5.0` |
| *(Calculado)* | `is_practice_eligible` | `true` si `isEnrolledActive && approvedCredits >= 100 && academicAverage >= 3.0` |

### 2.2 Docentes (`GET /docentes?programa={program}` → Tabla `users`)
| Campo Servidor UFPS | Campo SIGETRAP (`users`) | Regla de Homologación / Validación |
|---|---|---|
| `documentType` / `documentNumber` | `document_type` / `document_number` | Llave unívoca principal (**RN01**) |
| `email` | `email` | Llave alterna normalizada (**RN01**) |
| `name` | `name` | Nombre completo del docente |
| `program` | `program` | Programa adscrito (por defecto `Ingeniería de Sistemas`) |
| `specialty` | `specialty` | Área de especialidad |
| `availableHours` | `available_hours` | Horas disponibles para tutoría |
| `isActive` | `status` (`ACTIVO`/`INACTIVO`), `is_active` | Habilitación en catálogo de tutores docentes |

## 3. Reglas de Protección y Auditoría (Criterio 4, RN02, RN03)
- **RN02 (Conservación de trazabilidad local):** Ninguna operación de sincronización modifica las tablas `practices`, `evaluations`, `reports`, `informes_avance` ni `practice_status_history`.
- **Criterio 4 (Bitácora):** Cada ejecución queda registrada en `ufps_sync_logs` (`EXITO`, `PARCIAL` o `ERROR`) con detalle de registros inválidos en `error_details`. Ante fallo total de red, se aborta sin corromper datos locales.
- **RN03 (Ejecución):** Manual vía endpoints protegidos para rol `ADMIN` y programada mediante `ufpsSyncCronWorker` (`0 2 1 1,7 *`).
