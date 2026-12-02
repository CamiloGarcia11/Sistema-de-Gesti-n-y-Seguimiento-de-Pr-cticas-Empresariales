#!/usr/bin/env node
/**
 * ==============================================================================
 * SIGETRAP - Suite de Smoke Testing Post-Despliegue (G3S-43 · Criterio 4)
 * ==============================================================================
 * Verifica disponibilidad HTTPS/HTTP, rutas principales, healthcheck,
 * protección RBAC (401/403) y autenticación en el dominio desplegado.
 *
 * Uso:
 *   BASE_URL=https://sigetrap.vercel.app npm run smoke:test
 *   BASE_URL=https://sigetrap.ufps.edu.co SMOKE_EMAIL=<email> SMOKE_PASSWORD=<pass> npm run smoke:test
 */

const BASE_URL = (process.env.BASE_URL || 'https://sigetrap.vercel.app').replace(/\/$/, '');
const SMOKE_EMAIL = process.env.SMOKE_EMAIL || '';
const SMOKE_PASSWORD = process.env.SMOKE_PASSWORD || '';

let passed = 0;
let failed = 0;

async function check(name, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - start;
    passed += 1;
    console.log(`✅ [PASS] ${name} (${ms} ms)${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    const ms = Date.now() - start;
    failed += 1;
    console.error(`❌ [FAIL] ${name} (${ms} ms) — ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function run() {
  console.log('====================================================================');
  console.log(`SIGETRAP Smoke Testing Post-Despliegue — Destino: ${BASE_URL}`);
  console.log('====================================================================');

  await check('1. Ruta principal / responde HTTP 200 o redirección controlada', async () => {
    const res = await fetch(`${BASE_URL}/`, { redirect: 'manual' });
    if (![200, 302, 307, 308].includes(res.status)) {
      throw new Error(`HTTP inesperado: ${res.status}`);
    }
    return `HTTP ${res.status}`;
  });

  await check('2. Vista de inicio de sesión /login responde HTTP 200', async () => {
    const res = await fetch(`${BASE_URL}/login`);
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const html = await res.text();
    if (!html.includes('SIGETRAP')) throw new Error('HTML no contiene marca SIGETRAP');
    return 'HTML SIGETRAP verificado';
  });

  await check('3. Protección de rutas privadas (/dashboard redirige sin sesión)', async () => {
    const res = await fetch(`${BASE_URL}/dashboard`, { redirect: 'manual' });
    if (![302, 307, 308, 401, 403].includes(res.status)) {
      throw new Error(`Acceso sin sesión devolvió HTTP ${res.status}`);
    }
    return `Bloqueo RBAC activo (HTTP ${res.status})`;
  });

  await check('4. API /api/v1/auth/me exige autenticación (HTTP 401 sin cookie)', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/auth/me`);
    if (res.status !== 401) throw new Error(`Se esperaba 401 y respondió ${res.status}`);
    return 'HTTP 401 Unauthorized';
  });

  await check('5. API /api/v1/reportes/dashboard protegida sin sesión (401/403)', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/reportes/dashboard`);
    if (![401, 403].includes(res.status)) {
      throw new Error(`Se esperaba 401/403 y respondió ${res.status}`);
    }
    return `HTTP ${res.status}`;
  });

  await check('6. Endpoint /api/v1/health (si está publicado en esta versión)', async () => {
    const res = await fetch(`${BASE_URL}/api/v1/health`);
    if (res.status === 404) {
      return 'Pendiente de despliegue de commit v1.0.0';
    }
    if (res.status !== 200) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return `status=${data.status} v${data.version}`;
  });

  if (SMOKE_EMAIL && SMOKE_PASSWORD) {
    let cookieHeader = '';
    await check('7. Autenticación POST /api/v1/auth/login con credenciales de prueba', async () => {
      const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: SMOKE_EMAIL, password: SMOKE_PASSWORD }),
      });
      if (res.status !== 200) throw new Error(`Login falló con HTTP ${res.status}`);
      const setCookie = res.headers.get('set-cookie') || '';
      cookieHeader = setCookie.split(';')[0] || '';
      if (!cookieHeader) throw new Error('No se recibió cookie HttpOnly de sesión');
      return 'Cookie HttpOnly emitida';
    });

    await check('8. Consulta autenticada GET /api/v1/auth/me y Dashboard', async () => {
      const meRes = await fetch(`${BASE_URL}/api/v1/auth/me`, {
        headers: { Cookie: cookieHeader },
      });
      if (meRes.status !== 200) throw new Error(`/auth/me falló con HTTP ${meRes.status}`);
      const dashRes = await fetch(`${BASE_URL}/api/v1/reportes/dashboard`, {
        headers: { Cookie: cookieHeader },
      });
      if (![200, 403].includes(dashRes.status)) {
        throw new Error(`/reportes/dashboard falló con HTTP ${dashRes.status}`);
      }
      return `Sesión válida + Dashboard HTTP ${dashRes.status}`;
    });
  } else {
    console.log('ℹ️  Pruebas autenticadas omitidas (defina SMOKE_EMAIL y SMOKE_PASSWORD para ejecutarlas).');
  }

  console.log('--------------------------------------------------------------------');
  console.log(`Resumen Smoke Test: ${passed} aprobadas | ${failed} fallidas`);
  console.log('====================================================================');

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Error fatal en smoke test:', err);
  process.exit(1);
});
