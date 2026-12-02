# SIGETRAP — Sistema de Gestión, Trazabilidad y Seguimiento de Prácticas Empresariales

Sistema Web institucional del Programa de Ingeniería de Sistemas de la **Universidad Francisco de Paula Santander (UFPS)**. Diseñado bajo una **arquitectura en 3 capas** con máquina de estados, auditoría inmutable y control de acceso basado en roles (**RBAC**).

- **Entorno en producción (nube):** [https://sigetrap.vercel.app](https://sigetrap.vercel.app)
- **Release oficial:** `v1.0.0`
- **Documentación oficial (`docs/entregables/`):**
  - [Manual de Usuario Final por Perfiles (PDF)](docs/entregables/Manual_Usuario_Sistema_Practicas.pdf)
  - [Manual Técnico y de Despliegue UFPS (PDF)](docs/entregables/Manual_Tecnico_y_Despliegue.pdf)
  - [Acta Formal de Entrega Final (PDF)](docs/entregables/Acta_de_Entrega_Final.pdf)
- **Kit de despliegue en servidores UFPS:** [`deploy/README.md`](deploy/README.md) (`Dockerfile`, `docker-compose.prod.yml`, `nginx-sigetrap.conf`, `ecosystem.config.cjs`, scripts de respaldo/restauración y smoke testing).

---

## 1. Arquitectura en 3 Capas (`src/`)

```text
src/
├── app/
│   ├── api/v1/                 # 77+ Route Handlers REST (/health, /auth, /vacantes, /practicas, /asignaciones, /admin, /reportes...)
│   └── ...                     # 21 vistas App Router responsivas con Navbar agrupada por rol
├── components/
│   └── Navbar.tsx              # Barra de navegación institucional centrada y adaptable por rol RBAC
├── lib/
│   ├── auth.ts                 # Hashing BCrypt, firma/verificación JWT y guardias RBAC
│   ├── prisma.ts               # Singleton resiliente de PrismaClient
│   └── reportes/               # Caché, constantes y guardias del dashboard analítico
├── middleware.ts               # Protección de rutas privadas y validación de sesión/estado
├── server/
│   ├── jobs/                   # Workers programados (alertas ARL y sincronización UFPS)
│   ├── repositories/           # 16 repositorios transaccionales (25 modelos Prisma / PostgreSQL)
│   └── services/               # 21 servicios de dominio y reglas de negocio (RN01–RN08)
└── types/index.ts              # Contratos TypeScript y DTOs
```

---

## 2. Ejecución Local (Desarrollo)

### 2.1 Requisitos previos
- **Node.js 22 LTS** y **npm 10+**
- Base de datos **PostgreSQL 16** (local o instancia Supabase)

### 2.2 Instalación y variables de entorno
```bash
npm install
cp .env.example .env
# Editar .env reemplazando los marcadores <...> (RN02/RN03: nunca subir secretos reales al repositorio)
```

### 2.3 Base de datos y servidor de desarrollo
```bash
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run dev
```

La aplicación quedará disponible en `http://localhost:3000`.

---

## 3. Verificación, Pruebas Automatizadas y Smoke Testing

```bash
# Validación de tipos y compilación de producción
npx prisma validate && npx tsc --noEmit && npm run build

# Suites de pruebas funcionales, integración y QA (22/22 aprobadas)
npm run test:all
npm run test:qa

# Smoke testing post-despliegue (Criterio 4 - G3S-43)
BASE_URL=https://sigetrap.vercel.app npm run smoke:test
```

---

## 4. Despliegue en Servidores Institucionales UFPS

Todos los archivos de infraestructura están preparados en [`deploy/`](deploy/):
- **Docker Compose:** `docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --build`
- **PM2 + Nginx HTTPS/TLS:** `deploy/ecosystem.config.cjs` y `deploy/nginx-sigetrap.conf`
- **Respaldo y restauración PostgreSQL:** `deploy/scripts/backup-db.sh` y `deploy/scripts/restore-db.sh`

Consulte el paso a paso completo (DNS, puertos, firewall, TLS y backups) en [`docs/entregables/Manual_Tecnico_y_Despliegue.pdf`](docs/entregables/Manual_Tecnico_y_Despliegue.pdf).
