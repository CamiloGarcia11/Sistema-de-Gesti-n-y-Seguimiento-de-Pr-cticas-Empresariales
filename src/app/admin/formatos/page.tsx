'use client';

import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Download, FilePlus2, RefreshCw, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import Navbar from '@/components/Navbar';
import { DocumentTemplateDTO, PracticeStage, Role, UserResponseDTO } from '@/types';

const STAGES: Array<{ value: PracticeStage; label: string }> = [
  { value: 'INICIO', label: 'Inicio' },
  { value: 'SEGUIMIENTO', label: 'Seguimiento' },
  { value: 'CIERRE', label: 'Cierre' },
  { value: 'GENERAL', label: 'General' },
];
const ROLES: Array<{ value: Role; label: string }> = [
  { value: 'ESTUDIANTE', label: 'Estudiante' },
  { value: 'DOCENTE_PRACTICA', label: 'Docente tutor' },
  { value: 'TUTOR_EMPRESARIAL', label: 'Tutor empresarial' },
  { value: 'DIRECTOR_PROGRAMA', label: 'Coordinación' },
];

type FormState = {
  code: string;
  title: string;
  description: string;
  category: string;
  stage: PracticeStage;
  version: string;
  allowedRoles: Role[];
  isPublic: boolean;
  file: File | null;
};

const emptyForm = (): FormState => ({
  code: '',
  title: '',
  description: '',
  category: '',
  stage: 'INICIO',
  version: '1.0',
  allowedRoles: [],
  isPublic: false,
  file: null,
});

export default function ManageOfficialFormatsPage() {
  const [currentUser, setCurrentUser] = useState<UserResponseDTO | null>(null);
  const [items, setItems] = useState<DocumentTemplateDTO[]>([]);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editing, setEditing] = useState<DocumentTemplateDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTemplates = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/v1/plantillas?includeInactive=true');
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.error?.message || 'No fue posible cargar el histórico de plantillas.');
        return;
      }
      setItems(result.data?.items || []);
      setError(null);
    } catch (loadError) {
      console.error('Error cargando plantillas:', loadError);
      setError('Error de conexión al cargar el Banco de Formatos.');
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
          if (result.data.role === 'ADMIN') void loadTemplates();
          else {
            setError('Solo un Administrador puede ingresar al Banco de Formatos.');
            setIsLoading(false);
          }
        } else {
          setError('Debe iniciar sesión como Administrador.');
          setIsLoading(false);
        }
      })
      .catch((authError) => {
        console.error('Error verificando permisos de administrador:', authError);
        setError('No fue posible validar la sesión actual.');
        setIsLoading(false);
      });
  }, [loadTemplates]);

  const resetForm = () => {
    setForm(emptyForm());
    setEditing(null);
  };

  const editTemplate = (template: DocumentTemplateDTO) => {
    setEditing(template);
    setForm({
      code: template.code,
      title: template.title,
      description: template.description || '',
      category: template.category,
      stage: template.stage,
      version: template.version,
      allowedRoles: template.allowedRoles,
      isPublic: template.isPublic,
      file: null,
    });
    setError(null);
    setNotice(null);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      const body = new FormData();
      body.set('code', form.code);
      body.set('title', form.title);
      body.set('description', form.description);
      body.set('category', form.category);
      body.set('stage', form.stage);
      body.set('version', form.version);
      body.set('allowedRoles', JSON.stringify(form.allowedRoles));
      body.set('isPublic', String(form.isPublic));
      if (form.file) body.set('file', form.file);

      const response = await fetch(
        editing ? `/api/v1/plantillas/${editing.id}` : '/api/v1/plantillas',
        { method: editing ? 'PUT' : 'POST', body }
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.error?.message || 'No fue posible guardar el formato.');
        return;
      }
      setNotice(result.message || 'Formato guardado correctamente.');
      resetForm();
      await loadTemplates();
    } catch (saveError) {
      console.error('Error guardando formato oficial:', saveError);
      setError('Error de conexión al guardar el formato.');
    } finally {
      setIsSaving(false);
    }
  };

  const deactivate = async (template: DocumentTemplateDTO) => {
    setError(null);
    setNotice(null);
    try {
      const response = await fetch(`/api/v1/plantillas/${template.id}`, { method: 'DELETE' });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setError(result.error?.message || 'No fue posible deshabilitar la plantilla.');
        return;
      }
      setNotice(result.message || 'Plantilla archivada.');
      await loadTemplates();
    } catch (deleteError) {
      console.error('Error archivando plantilla:', deleteError);
      setError('Error de conexión al archivar la plantilla.');
    }
  };

  const toggleRole = (role: Role) => {
    setForm((current) => ({
      ...current,
      allowedRoles: current.allowedRoles.includes(role)
        ? current.allowedRoles.filter((item) => item !== role)
        : [...current.allowedRoles, role],
    }));
  };

  const isAdmin = currentUser?.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar currentUser={currentUser} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <header className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-red-700 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              Administración institucional
            </p>
            <h1 className="mt-1 text-2xl font-black text-slate-900">Banco de Formatos y Plantillas</h1>
            <p className="mt-1 text-sm text-slate-600">
              Publica versiones oficiales; las anteriores se archivan y conservan en el histórico.
            </p>
          </div>
          <Link href="/formatos" className="text-xs font-bold text-red-700 hover:underline">
            Ver repositorio de usuarios
          </Link>
        </header>

        {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}
        {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}

        {isAdmin && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)] gap-6 items-start">
            <form onSubmit={submit} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <FilePlus2 className="w-4 h-4 text-red-700" />
                  {editing ? `Editar ${editing.code}` : 'Publicar formato'}
                </h2>
                {editing && <button type="button" onClick={resetForm} aria-label="Cancelar edición" className="text-slate-500 hover:text-slate-900"><X className="w-4 h-4" /></button>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  Código institucional *
                  <input required maxLength={60} disabled={Boolean(editing)} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="F-PI-01" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Versión *
                  <input required maxLength={30} value={form.version} onChange={(event) => setForm({ ...form, version: event.target.value })} placeholder="1.0" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Nombre oficial *
                  <input required maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Categoría *
                  <input required maxLength={100} value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} placeholder="Convenios, informes..." className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700">
                  Etapa *
                  <select value={form.stage} onChange={(event) => setForm({ ...form, stage: event.target.value as PracticeStage })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                    {STAGES.map((stage) => <option key={stage.value} value={stage.value}>{stage.label}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Descripción
                  <textarea rows={2} maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
                </label>
                <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                  Archivo {editing ? '(opcional para metadatos; obligatorio para publicar nueva versión)' : '*'}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.xlsx"
                    required={!editing}
                    onChange={(event) => setForm({ ...form, file: event.target.files?.[0] || null })}
                    className="mt-1 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-red-50 file:px-3 file:py-2 file:text-xs file:font-bold file:text-red-700"
                  />
                  <span className="mt-1 block text-[11px] font-normal text-slate-500">PDF, DOC, DOCX o XLSX. Máximo 15 MB.</span>
                </label>
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-bold text-slate-700">Roles autorizados</legend>
                <div className="grid grid-cols-2 gap-2">
                  {ROLES.map((role) => (
                    <label key={role.value} className="flex items-center gap-2 text-xs text-slate-700">
                      <input type="checkbox" checked={form.allowedRoles.includes(role.value)} onChange={() => toggleRole(role.value)} className="accent-red-700" />
                      {role.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex items-start gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={form.isPublic} onChange={(event) => setForm({ ...form, isPublic: event.target.checked })} className="mt-0.5 accent-red-700" />
                <span>Formato público, disponible también sin iniciar sesión (instructivos y formatos base).</span>
              </label>

              <button type="submit" disabled={isSaving} className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-50">
                {form.file ? <Upload className="w-4 h-4" /> : <FilePlus2 className="w-4 h-4" />}
                {isSaving ? 'Guardando...' : editing ? 'Guardar / publicar versión' : 'Publicar formato'}
              </button>
            </form>

            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-slate-900">Formatos y versiones</h2>
                  <p className="mt-1 text-xs text-slate-500">{items.length} versión(es) registrada(s)</p>
                </div>
                <button type="button" onClick={() => void loadTemplates()} title="Actualizar listado" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50">
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {isLoading ? (
                <div className="p-10 text-center text-sm text-slate-500">Cargando histórico...</div>
              ) : items.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">No hay formatos registrados.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {items.map((template) => (
                    <article key={template.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-black text-slate-900">{template.code}</span>
                          <span className="text-xs text-slate-500">v{template.version}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${template.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                            {template.isActive ? 'Vigente' : 'Histórica'}
                          </span>
                          {template.isPublic && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">Pública</span>}
                        </div>
                        <p className="mt-1 text-sm font-bold text-slate-800">{template.title}</p>
                        <p className="text-[11px] text-slate-500">{template.category} · {template.stage} · {template.originalName} · {(template.fileSize / (1024 * 1024)).toFixed(1)} MB</p>
                        <p className="text-[11px] text-slate-500">
                          Roles: {template.allowedRoles.length ? template.allowedRoles.join(', ') : 'ninguno (solo público si está marcado)'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {template.isActive && (
                          <>
                            <a href={template.fileUrl} title="Descargar" className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50"><Download className="w-4 h-4" /></a>
                            <button type="button" onClick={() => editTemplate(template)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50">Editar</button>
                            <button type="button" onClick={() => void deactivate(template)} title="Desactivar" className="rounded-lg border border-red-200 p-2 text-red-700 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                          </>
                        )}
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
