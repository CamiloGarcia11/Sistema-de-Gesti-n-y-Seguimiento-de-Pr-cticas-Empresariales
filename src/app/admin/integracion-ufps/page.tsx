'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import {
  Server,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Users,
  GraduationCap,
  ShieldCheck,
  Clock,
  ArrowLeft,
  Activity,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  UserResponseDTO,
  UfpsIntegrationStatusResponseDTO,
  UfpsSyncExecutionResultDTO,
} from '@/types';

export default function AdminIntegracionUfpsPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserResponseDTO | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const [statusData, setStatusData] = useState<UfpsIntegrationStatusResponseDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingConnection, setIsCheckingConnection] = useState(false);

  const [academicPeriod, setAcademicPeriod] = useState('2026-1');
  const [isSyncingStudents, setIsSyncingStudents] = useState(false);
  const [isSyncingTeachers, setIsSyncingTeachers] = useState(false);
  const [deactivateMissing, setDeactivateMissing] = useState(false);

  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setCurrentUser(data.data);
        } else {
          router.push('/login?redirect=/admin/integracion-ufps');
        }
      })
      .catch(() => router.push('/login?redirect=/admin/integracion-ufps'))
      .finally(() => setIsCheckingAuth(false));
  }, [router]);

  const loadStatus = useCallback(async (checkConnection = false) => {
    if (checkConnection) setIsCheckingConnection(true);
    else setIsLoading(true);
    setFeedbackError(null);

    try {
      const url = checkConnection
        ? '/api/v1/integracion/ufps/estado?checkConnection=true'
        : '/api/v1/integracion/ufps/estado';
      const res = await fetch(url);
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setStatusData(json.data);
      } else {
        setFeedbackError(json.error?.message || 'No se pudo consultar el estado de integración UFPS');
      }
    } catch {
      setFeedbackError('Error de red al consultar el estado de integración UFPS');
    } finally {
      setIsLoading(false);
      setIsCheckingConnection(false);
    }
  }, []);

  useEffect(() => {
    if (!isCheckingAuth && currentUser) {
      loadStatus(false);
    }
  }, [isCheckingAuth, currentUser, loadStatus]);

  const handleSyncStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSyncingStudents(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await fetch('/api/v1/integracion/ufps/sincronizar-estudiantes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ academicPeriod }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const result = json.data as UfpsSyncExecutionResultDTO;
        setFeedbackSuccess(result.message);
        await loadStatus(false);
      } else {
        setFeedbackError(json.error?.message || 'Error al sincronizar estudiantes con UFPS');
        await loadStatus(false);
      }
    } catch {
      setFeedbackError('Error de conexión al ejecutar la sincronización de estudiantes');
    } finally {
      setIsSyncingStudents(false);
    }
  };

  const handleSyncTeachers = async () => {
    setIsSyncingTeachers(true);
    setFeedbackError(null);
    setFeedbackSuccess(null);
    try {
      const res = await fetch('/api/v1/integracion/ufps/sincronizar-docentes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deactivateMissing }),
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const result = json.data as UfpsSyncExecutionResultDTO;
        setFeedbackSuccess(result.message);
        await loadStatus(false);
      } else {
        setFeedbackError(json.error?.message || 'Error al sincronizar docentes con UFPS');
        await loadStatus(false);
      }
    } catch {
      setFeedbackError('Error de conexión al ejecutar la sincronización de docentes');
    } finally {
      setIsSyncingTeachers(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <RefreshCw className="w-6 h-6 animate-spin text-red-700" />
      </div>
    );
  }

  const isAdmin = currentUser?.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar currentUser={currentUser} />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2">
              <Server className="w-3.5 h-3.5" />
              <span>HU23 • Integración Servidor Central UFPS</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Sincronización Semestral Académica (UFPS)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Monitoreo del enlace TLS/HTTPS con el servidor institucional UFPS, sincronización de matrícula/elegibilidad y directorio docente.
            </p>
          </div>

          <Link
            href="/admin/usuarios"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl shadow-sm transition-colors self-start"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver a Administración</span>
          </Link>
        </div>

        {feedbackError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>{feedbackError}</span>
          </div>
        )}

        {feedbackSuccess && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <span>{feedbackSuccess}</span>
          </div>
        )}

        {/* Estado de conexión y configuración */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Estado del Enlace UFPS
              </h2>
              <button
                type="button"
                onClick={() => loadStatus(true)}
                disabled={isCheckingConnection || isLoading}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Activity className="w-3 h-3" />
                <span>{isCheckingConnection ? 'Probando...' : 'Probar Enlace'}</span>
              </button>
            </div>

            {isLoading ? (
              <div className="py-6 flex justify-center">
                <RefreshCw className="w-5 h-5 animate-spin text-red-700" />
              </div>
            ) : statusData ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Canal TLS / HTTPS</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      statusData.tlsSecure
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                    }`}
                  >
                    {statusData.tlsSecure ? <ShieldCheck className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                    {statusData.tlsSecure ? 'HTTPS Seguro' : 'No configurado'}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-slate-500 font-semibold block mb-1">Endpoint Institucional</span>
                  <span className="font-mono text-[11px] text-slate-800 break-all">
                    {statusData.apiUrlMasked || 'UFPS_API_URL no configurada'}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Batch Semestral</span>
                  <span className="font-mono text-[11px] text-slate-800">{statusData.cronExpression}</span>
                </div>

                {statusData.connectionCheck && (
                  <div
                    className={`p-3 rounded-xl border text-[11px] ${
                      statusData.connectionCheck.connected
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold mb-0.5">
                      {statusData.connectionCheck.connected ? (
                        <Wifi className="w-3.5 h-3.5" />
                      ) : (
                        <WifiOff className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {statusData.connectionCheck.connected ? 'Conectado' : 'Sin conexión'} (
                        {statusData.connectionCheck.latencyMs} ms)
                      </span>
                    </div>
                    <p>{statusData.connectionCheck.message}</p>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Controles de Sincronización Manual (RN03) */}
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            <form
              onSubmit={handleSyncStudents}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-red-700" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Sincronizar Estudiantes (Criterio 2)
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Actualiza matrícula activa, créditos aprobados, promedio ponderado y habilita elegibilidad (≥100 créditos y ≥3.0).
                </p>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Periodo Académico</label>
                  <input
                    type="text"
                    value={academicPeriod}
                    onChange={(e) => setAcademicPeriod(e.target.value)}
                    placeholder="2026-1"
                    required
                    disabled={!isAdmin || isSyncingStudents}
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={!isAdmin || isSyncingStudents}
                className="w-full py-2.5 bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingStudents ? 'animate-spin' : ''}`} />
                <span>{isSyncingStudents ? 'Sincronizando...' : 'Sincronizar Estudiantes'}</span>
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-red-700" />
                  <h2 className="text-sm font-extrabold text-slate-900">
                    Sincronizar Docentes (Criterio 3)
                  </h2>
                </div>
                <p className="text-xs text-slate-600">
                  Actualiza el catálogo de docentes tutores activos adscritos al programa de Ingeniería de Sistemas sin alterar prácticas pasadas.
                </p>
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={deactivateMissing}
                    onChange={(e) => setDeactivateMissing(e.target.checked)}
                    disabled={!isAdmin || isSyncingTeachers}
                    className="rounded border-slate-300 text-red-700 focus:ring-red-500"
                  />
                  <span>Desactivar docentes ausentes en nómina UFPS</span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleSyncTeachers}
                disabled={!isAdmin || isSyncingTeachers}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingTeachers ? 'animate-spin' : ''}`} />
                <span>{isSyncingTeachers ? 'Sincronizando...' : 'Sincronizar Docentes'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bitácora de Auditoría de Sincronizaciones (Criterio 4) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-red-700" />
              <h2 className="text-sm font-extrabold text-slate-900">
                Bitácora de Sincronizaciones y Auditoría (Criterio 4)
              </h2>
            </div>
            <span className="text-xs text-slate-500">
              {statusData?.recentLogs?.length || 0} ejecución(es) reciente(s)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3">Fecha</th>
                  <th className="px-6 py-3">Tipo / Modo</th>
                  <th className="px-6 py-3">Periodo</th>
                  <th className="px-6 py-3">Estado</th>
                  <th className="px-6 py-3">Creados / Act. / Errores</th>
                  <th className="px-6 py-3">Duración</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {statusData?.recentLogs && statusData.recentLogs.length > 0 ? (
                  statusData.recentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 text-slate-700">
                        {new Date(log.startedAt).toLocaleString('es-CO')}
                      </td>
                      <td className="px-6 py-3 font-semibold text-slate-900">
                        {log.syncType} <span className="text-slate-400">({log.triggerMode})</span>
                      </td>
                      <td className="px-6 py-3 font-mono text-slate-600">{log.academicPeriod || '—'}</td>
                      <td className="px-6 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            log.status === 'EXITO'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : log.status === 'PARCIAL'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                          }`}
                        >
                          {log.status}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-slate-700">
                        +{log.createdCount} / ↻{log.updatedCount} / ⚠{log.errorCount}
                      </td>
                      <td className="px-6 py-3 font-mono text-slate-500">
                        {log.durationMs !== null ? `${log.durationMs} ms` : '—'}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-slate-500">
                      Aún no hay lotes de sincronización registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
