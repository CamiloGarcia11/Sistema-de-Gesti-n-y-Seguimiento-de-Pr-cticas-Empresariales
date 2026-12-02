# Guía Rápida de Despliegue en Infraestructura UFPS (`deploy/`)

Esta carpeta contiene todos los artefactos listos para que la **División de Sistemas / TI de la UFPS** publique **SIGETRAP v1.0.0** en servidores institucionales sin necesidad de acceso previo por parte del equipo de desarrollo.

## Contenido
- `Dockerfile`: Imagen multi-stage basada en `node:22-alpine`, usuario sin privilegios (`sigetrap`) y `HEALTHCHECK` contra `/api/v1/health`.
- `docker-compose.prod.yml`: Orquestación de producción (incluye perfil opcional `--profile local-db` para PostgreSQL 16).
- `nginx-sigetrap.conf`: Reverse proxy HTTPS/TLS 1.2–1.3, cabeceras OWASP, compresión Gzip y límite de carga de 12 MB.
- `ecosystem.config.cjs`: Configuración de despliegue nativo con PM2 en modo clúster (alternativa sin Docker).
- `scripts/backup-db.sh` y `scripts/restore-db.sh`: Respaldo y restauración PostgreSQL con verificación SHA-256.
- `scripts/smoke-test.mjs`: Pruebas de humo post-despliegue (Criterio 4 de `G3S-43`).

## Despliegue rápido con Docker (Opción recomendada)
```bash
cp .env.example .env
# Editar .env reemplazando los marcadores <...> por los valores de producción UFPS
docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --build
npx prisma migrate deploy
BASE_URL=https://sigetrap.ufps.edu.co npm run smoke:test
```

## Despliegue rápido con PM2 + Nginx
```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
pm2 start deploy/ecosystem.config.cjs --env production
pm2 save
sudo cp deploy/nginx-sigetrap.conf /etc/nginx/sites-available/sigetrap.ufps.edu.co
sudo ln -sf /etc/nginx/sites-available/sigetrap.ufps.edu.co /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```
