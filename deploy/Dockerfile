# ==============================================================================
# SIGETRAP - Dockerfile Multi-Stage de Producción (Infraestructura UFPS)
# ==============================================================================

FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npx prisma generate && npm run build

FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl curl
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

RUN addgroup --system --gid 1001 sigetrap \
  && adduser --system --uid 1001 sigetrap

COPY --from=builder --chown=sigetrap:sigetrap /app/package.json ./package.json
COPY --from=builder --chown=sigetrap:sigetrap /app/node_modules ./node_modules
COPY --from=builder --chown=sigetrap:sigetrap /app/.next ./.next
COPY --from=builder --chown=sigetrap:sigetrap /app/public ./public
COPY --from=builder --chown=sigetrap:sigetrap /app/prisma ./prisma

USER sigetrap
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:3000/api/v1/health || exit 1

CMD ["npm", "run", "start"]
