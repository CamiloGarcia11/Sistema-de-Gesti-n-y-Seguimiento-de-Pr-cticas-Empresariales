'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import {
  ShieldCheck,
  Building2,
  FileText,
  Calendar,
  Save,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  History,
  ArrowLeft,
  Lock,
  Info,
} from 'lucide-react';
import {
  UserResponseDTO,
  InstitutionalArlSettingDTO,
  InstitutionalArlResponseDTO,
} from '@/types';

export default function AdminConfiguracionArlPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<UserResponseDTO | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const [activeSetting, setActiveSetting] = useState<InstitutionalArlSettingDTO | null>(null);
  const [history, setHistory] = useState<InstitutionalArlSettingDTO[]>([]);
  const [isDefaultFallback, setIsDefaultFallback] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Form state
  const [entityName, setEntityName] = useState('');
  const [policyNumber, setPolicyNumber] = useState('');
  const [nitTomador, setNitTomador] = useState('');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [notes, setNotes] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setCurrentUser(data.data);
        } else {
          router.push('/login?redirect=/admin/configuracion-arl');
        }
      })
      .catch(() => router.push('/login?redirect=/admin/configuracion-arl'))
      .finally(() => setIsCheckingAuth(false));
  }, [router]);

  const loadConfiguration = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/v1/configuracion/arl-institucional');
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        const payload = json.data as InstitutionalArlResponseDTO;
        setActiveSetting(payload.active);
        setHistory(payload.history || []);
        setIsDefaultFallback(Boolean(payload.isDefaultFallback));

        setEntityName(payload.active.entityName);
        setPolicyNumber(payload.active.policyNumber);
        setNitTomador(payload.active.nitTomador);
        setValidFrom(
          payload.active.validFrom
            ? new Date(payload.active.validFrom).toISOString().split('T')[0]
            : ''
        );
        setValidUntil(
          payload.active.validUntil
            ? new Date(payload.active.validUntil).toISOString().split('T')[0]
            : ''
        );
        setNotes(payload.active.notes || '');
      } else {
        setErrorMsg(json.error?.message || 'No se pudo cargar la configuración institucional de ARL');
      }
    } catch {
      setErrorMsg('Error de red al consultar la configuración institucional de ARL');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isCheckingAuth && currentUser) {
      loadConfiguration();
    }
  }, [isCheckingAuth, currentUser, loadConfiguration]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSaving(true);

    try {
      const res = await fetch('/api/v1/configuracion/arl-institucional', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityName,
          policyNumber,
          nitTomador,
          validFrom: validFrom ? new Date(validFrom).toISOString() : undefined,
          validUntil: validUntil ? new Date(validUntil).toISOString() : null,
          notes: notes || null,
        }),
      });
      const json = await res.json();

      if (res.ok && json.success && json.data) {
        const payload = json.data as InstitutionalArlResponseDTO;
        setActiveSetting(payload.active);
        setHistory(payload.history || []);
        setIsDefaultFallback(false);
        setSuccessMsg(
          json.message ||
            'Póliza ARL institucional actualizada correctamente. Se aplicará a las nuevas prácticas formalizadas en adelante.'
        );
      } else {
        setErrorMsg(json.error?.message || 'No se pudo actualizar la configuración institucional de ARL');
      }
    } catch {
      setErrorMsg('Error de red al guardar la configuración institucional de ARL');
    } finally {
      setIsSaving(false);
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
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded-full text-[11px] font-bold uppercase tracking-wider mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>HU17 • Configuración Institucional ARL</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Parametrización de ARL Institucional Predeterminada
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Gestione la póliza colectiva institucional de la UFPS (Positiva por defecto) para precarga automática en las nuevas formalizaciones de prácticas.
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

        {!isAdmin && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-sm flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Acceso de Solo Lectura (RN03)</p>
              <p className="text-xs mt-0.5">
                Solo los usuarios con rol <strong>ADMIN</strong> pueden modificar la entidad ARL institucional predeterminada.
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-300 text-red-900 text-sm flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Póliza Activa Actual */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                Póliza Corporativa Activa
              </h2>
              <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {isDefaultFallback ? 'Predeterminada' : 'Vigente'}
              </span>
            </div>

            {isLoading ? (
              <div className="py-8 flex justify-center">
                <RefreshCw className="w-5 h-5 animate-spin text-red-700" />
              </div>
            ) : activeSetting ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <Building2 className="w-3.5 h-3.5 text-red-700" />
                    <span>Entidad Aseguradora</span>
                  </div>
                  <p className="text-sm font-bold text-slate-900">{activeSetting.entityName}</p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <FileText className="w-3.5 h-3.5 text-red-700" />
                    <span>Número de Póliza Maestra</span>
                  </div>
                  <p className="font-mono text-sm font-bold text-slate-900">{activeSetting.policyNumber}</p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-red-700" />
                    <span>NIT Tomador (UFPS)</span>
                  </div>
                  <p className="font-mono text-sm font-bold text-slate-900">{activeSetting.nitTomador}</p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <div className="flex items-center gap-1.5 text-slate-500 font-semibold mb-1">
                    <Calendar className="w-3.5 h-3.5 text-red-700" />
                    <span>Vigencia</span>
                  </div>
                  <p className="font-semibold text-slate-800">
                    Desde: {new Date(activeSetting.validFrom).toLocaleDateString('es-CO')}
                    <br />
                    Hasta:{' '}
                    {activeSetting.validUntil
                      ? new Date(activeSetting.validUntil).toLocaleDateString('es-CO')
                      : 'Indefinida / Renovación automática'}
                  </p>
                </div>

                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-relaxed">
                    <strong>RN01 & RN02:</strong> Toda práctica formalizada sin póliza empresarial propia adopta esta póliza. Al actualizarla, las prácticas anteriores conservan su póliza histórica.
                  </p>
                </div>
              </div>
            ) : null}
          </div>

          {/* Formulario de Actualización (Criterio 2 & RN03) */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-base font-extrabold text-slate-900 mb-1">
              Actualizar Parametrización Institucional
            </h2>
            <p className="text-xs text-slate-500 mb-5">
              Registre una nueva aseguradora o renovación de póliza colectiva. Se almacenará una nueva versión con fecha de vigencia sin alterar registros históricos.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="arl-entity-name" className="text-xs font-bold text-slate-700">
                    Entidad Aseguradora ARL <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="arl-entity-name"
                    type="text"
                    required
                    disabled={!isAdmin || isSaving}
                    value={entityName}
                    onChange={(e) => setEntityName(e.target.value)}
                    placeholder="Ej. Positiva Compañía de Seguros / UFPS"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-600 disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="arl-policy-number" className="text-xs font-bold text-slate-700">
                    Número de Póliza Maestra <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="arl-policy-number"
                    type="text"
                    required
                    disabled={!isAdmin || isSaving}
                    value={policyNumber}
                    onChange={(e) => setPolicyNumber(e.target.value)}
                    placeholder="Ej. POL-UFPS-2026-001"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-600 disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="arl-nit-tomador" className="text-xs font-bold text-slate-700">
                    NIT Tomador Institucional <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="arl-nit-tomador"
                    type="text"
                    required
                    disabled={!isAdmin || isSaving}
                    value={nitTomador}
                    onChange={(e) => setNitTomador(e.target.value)}
                    placeholder="Ej. 890500622-6"
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-600 disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="arl-valid-from" className="text-xs font-bold text-slate-700">
                    Vigente Desde <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="arl-valid-from"
                    type="date"
                    required
                    disabled={!isAdmin || isSaving}
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-600 disabled:opacity-60"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="arl-valid-until" className="text-xs font-bold text-slate-700">
                    Vigente Hasta (Opcional)
                  </label>
                  <input
                    id="arl-valid-until"
                    type="date"
                    disabled={!isAdmin || isSaving}
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-600 disabled:opacity-60"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="arl-notes" className="text-xs font-bold text-slate-700">
                    Observaciones / Acto Administrativo de Respaldo
                  </label>
                  <textarea
                    id="arl-notes"
                    rows={2}
                    disabled={!isAdmin || isSaving}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej. Renovación convenio marco según Resolución de Rectoría..."
                    className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-red-200 focus:border-red-600 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={!isAdmin || isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Guardando configuración...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>Guardar Nueva Póliza Maestra</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Historial de Pólizas Maestras (RN02) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-red-700" />
              <h2 className="text-sm font-extrabold text-slate-900">
                Historial de Pólizas Institucionales (RN02)
              </h2>
            </div>
            <span className="text-xs text-slate-500">{history.length} registro(s)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3">Entidad Aseguradora</th>
                  <th className="px-6 py-3">Póliza Maestra</th>
                  <th className="px-6 py-3">NIT Tomador</th>
                  <th className="px-6 py-3">Vigencia</th>
                  <th className="px-6 py-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {history.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{item.entityName}</td>
                    <td className="px-6 py-3.5 font-mono text-slate-700">{item.policyNumber}</td>
                    <td className="px-6 py-3.5 font-mono text-slate-700">{item.nitTomador}</td>
                    <td className="px-6 py-3.5 text-slate-600">
                      {new Date(item.validFrom).toLocaleDateString('es-CO')} —{' '}
                      {item.validUntil ? new Date(item.validUntil).toLocaleDateString('es-CO') : 'Indefinida'}
                    </td>
                    <td className="px-6 py-3.5">
                      {item.isActive ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Activa
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                          Histórica
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
