'use client';

import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, FilePlus2, RefreshCw, ShieldCheck, UserRound, X } from 'lucide-react';
import Navbar from '@/components/Navbar';
import { UniversityRepresentativeDTO, UserResponseDTO } from '@/types';

type RepresentativeForm = {
  fullName: string;
  documentType: string;
  documentNumber: string;
  positionTitle: string;
  resolutionNumber: string;
  supportDocumentUrl: string;
  startDate: string;
  endDate: string;
  isPrimary: boolean;
  isActive: boolean;
};

const emptyForm = (): RepresentativeForm => ({
  fullName: '',
  documentType: 'CC',
  documentNumber: '',
  positionTitle: '',
  resolutionNumber: '',
  supportDocumentUrl: '',
  startDate: new Date().toISOString().slice(0, 10),
  endDate: '',
  isPrimary: true,
  isActive: true,
});

export default function RepresentativesPage() {
  const [currentUser, setCurrentUser] = useState<UserResponseDTO | null>(null);
  const [items, setItems] = useState<UniversityRepresentativeDTO[]>([]);
  const [form, setForm] = useState<RepresentativeForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadRepresentatives = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/v1/representantes-ufps?includeInactive=true');
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.error?.message || 'No fue posible consultar el catálogo.');
        return;
      }
      setItems(result.data?.items || []);
      setError(null);
    } catch (loadError) {
      console.error('Error consultando representantes UFPS:', loadError);
      setError('Error de conexión al consultar el catálogo de representantes.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then((response) => response.json())
      .then((result) => {
        if (result.success && result.data) {
          setCurrentUser(result.data);
          if (result.data.role === 'DIRECTOR_PROGRAMA' || result.data.role === 'ADMIN') {
            void loadRepresentatives();
          } else {
            setError('Solo el Director de Programa o un Administrador puede gestionar este catálogo.');
            setIsLoading(false);
          }
        } else {
          setError('Debe iniciar sesión para gestionar representantes UFPS.');
          setIsLoading(false);
        }
      })
      .catch((authError) => {
        console.error('Error consultando la sesión:', authError);
        setError('No fue posible validar la sesión actual.');
        setIsLoading(false);
      });
  }, [loadRepresentatives]);

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
  };

  const handleEdit = (representative: UniversityRepresentativeDTO) => {
    setEditingId(representative.id);
    setForm({
      fullName: representative.fullName,
      documentType: representative.documentType,
      documentNumber: representative.documentNumber,
      positionTitle: representative.positionTitle,
      resolutionNumber: representative.resolutionNumber,
      supportDocumentUrl: representative.supportDocumentUrl || '',
      startDate: representative.startDate.slice(0, 10),
      endDate: representative.endDate?.slice(0, 10) || '',
      isPrimary: representative.isPrimary,
      isActive: representative.isActive,
    });
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(
        editingId ? `/api/v1/representantes-ufps/${editingId}` : '/api/v1/representantes-ufps',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...form,
            endDate: form.endDate || null,
          }),
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.error?.message || 'No fue posible guardar el representante.');
        return;
      }
      setNotice(result.message || 'Representante guardado correctamente.');
      resetForm();
      await loadRepresentatives();
    } catch (saveError) {
      console.error('Error guardando representante UFPS:', saveError);
      setError('Error de conexión al guardar el representante.');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleActive = async (representative: UniversityRepresentativeDTO) => {
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/v1/representantes-ufps/${representative.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !representative.isActive }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.error?.message || 'No fue posible cambiar el estado.');
        return;
      }
      setNotice(result.message || 'Estado actualizado.');
      await loadRepresentatives();
    } catch (toggleError) {
      console.error('Error actualizando estado del representante:', toggleError);
      setError('Error de conexión al cambiar el estado.');
    }
  };

  const canManage =
    currentUser?.role === 'DIRECTOR_PROGRAMA' || currentUser?.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar currentUser={currentUser} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <header className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-red-700 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Catálogo institucional UFPS
            </p>
            <h1 className="mt-1 text-2xl font-black text-slate-900">Representantes y delegados de firma</h1>
            <p className="mt-1 text-sm text-slate-600">
              Mantenga vigencias y soportes de designación. Los convenios guardan una copia histórica inmutable.
            </p>
          </div>
          <Link href="/convenios" className="text-xs font-bold text-red-700 hover:underline">
            Volver a convenios
          </Link>
        </header>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        {canManage && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-6 items-start">
            <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <FilePlus2 className="w-4 h-4 text-red-700" />
                  {editingId ? 'Actualizar autoridad' : 'Registrar autoridad'}
                </h2>
                {editingId && (
                  <button type="button" onClick={resetForm} aria-label="Cancelar edición" className="text-slate-500 hover:text-slate-900">
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Nombre completo *
                  <input required maxLength={200} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Tipo de documento *
                  <select value={form.documentType} onChange={(e) => setForm({ ...form, documentType: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                    <option value="CC">Cédula de ciudadanía</option>
                    <option value="CE">Cédula de extranjería</option>
                    <option value="PASAPORTE">Pasaporte</option>
                    <option value="OTRO">Otro</option>
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Número de documento *
                  <input required maxLength={50} value={form.documentNumber} onChange={(e) => setForm({ ...form, documentNumber: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Cargo formal *
                  <input required maxLength={200} value={form.positionTitle} onChange={(e) => setForm({ ...form, positionTitle: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Número del acto de nombramiento o delegación *
                  <input required maxLength={100} value={form.resolutionNumber} onChange={(e) => setForm({ ...form, resolutionNumber: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  URL/ruta del documento de soporte *
                  <input required type="text" value={form.supportDocumentUrl} onChange={(e) => setForm({ ...form, supportDocumentUrl: e.target.value })} placeholder="https://... o /uploads/..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Vigencia desde *
                  <input required type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Vigencia hasta
                  <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
              </div>

              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={form.isPrimary} onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })} className="mt-0.5 accent-red-700" />
                <span>Representante principal vigente (solo puede haber uno)</span>
              </label>

              <button type="submit" disabled={isSaving} className="w-full rounded-xl bg-red-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50">
                {isSaving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Registrar representante'}
              </button>
            </form>

            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">Histórico de autoridades</h2>
                  <p className="text-xs text-slate-500 mt-1">{items.length} registro(s)</p>
                </div>
                <button type="button" onClick={() => void loadRepresentatives()} title="Actualizar catálogo" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {isLoading ? (
                <div className="p-10 text-center text-sm text-slate-500">Cargando catálogo...</div>
              ) : items.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">Aún no hay representantes registrados.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {items.map((representative) => (
                    <article key={representative.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                          <UserRound className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-slate-900">{representative.fullName}</p>
                          <p className="text-xs text-slate-600">{representative.positionTitle}</p>
                          <p className="text-[11px] text-slate-500">
                            {representative.documentType} {representative.documentNumber} · Acto {representative.resolutionNumber}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {representative.startDate.slice(0, 10)} — {representative.endDate?.slice(0, 10) || 'sin fecha fin'}
                          </p>
                          {representative.supportDocumentUrl && (
                            <a href={representative.supportDocumentUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-red-700 hover:underline">
                              Ver documento de soporte <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <div className="mt-1 flex gap-1.5">
                            {representative.isPrimary && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">Principal</span>}
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${representative.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                              {representative.isActive ? 'Activo' : 'Inactivo'}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button type="button" onClick={() => handleEdit(representative)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50">
                          Editar
                        </button>
                        <button type="button" onClick={() => void toggleActive(representative)} className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${representative.isActive ? 'bg-slate-100 text-slate-700 hover:bg-slate-200' : 'bg-emerald-700 text-white hover:bg-emerald-800'}`}>
                          {representative.isActive ? 'Desactivar' : 'Activar'}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
