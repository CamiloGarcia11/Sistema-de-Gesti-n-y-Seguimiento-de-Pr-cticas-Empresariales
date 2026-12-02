'use client';

import React, { useEffect, useState } from 'react';
import { Download, FileText, RefreshCw } from 'lucide-react';
import { DocumentTemplateDTO, PracticeStage } from '@/types';

const STAGES: Array<{ value: PracticeStage | ''; label: string }> = [
  { value: '', label: 'Todas las etapas' },
  { value: 'INICIO', label: 'Inicio' },
  { value: 'SEGUIMIENTO', label: 'Seguimiento' },
  { value: 'CIERRE', label: 'Cierre' },
  { value: 'GENERAL', label: 'General' },
];

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function OfficialTemplatesPanel() {
  const [stage, setStage] = useState<PracticeStage | ''>('');
  const [items, setItems] = useState<DocumentTemplateDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (stage) params.set('stage', stage);
    setIsLoading(true);
    fetch(`/api/v1/plantillas?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.error?.message || 'No fue posible consultar los formatos oficiales.');
        }
        setItems(result.data?.items || []);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name === 'AbortError') return;
        console.error('Error cargando formatos oficiales:', loadError);
        setError(
          loadError instanceof Error
            ? loadError.message
            : 'Error de conexión al consultar los formatos oficiales.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, [stage]);

  const groupedItems = items.reduce<Record<string, DocumentTemplateDTO[]>>((groups, item) => {
    groups[item.category] = [...(groups[item.category] || []), item];
    return groups;
  }, {});

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <header className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-red-700">
            <FileText className="w-4 h-4" />
            <h2 className="font-bold text-slate-900">Documentos de Apoyo</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Formatos oficiales vigentes habilitados para tu perfil.
          </p>
        </div>
        <select
          value={stage}
          onChange={(event) => setStage(event.target.value as PracticeStage | '')}
          aria-label="Filtrar formatos por etapa"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          {STAGES.map((option) => (
            <option key={option.value || 'ALL'} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </header>

      <div className="p-5">
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-500">
            <RefreshCw className="w-4 h-4 animate-spin" />
            Cargando formatos...
          </div>
        ) : error ? (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs text-red-800">{error}</p>
        ) : items.length === 0 ? (
          <p className="py-5 text-center text-sm text-slate-500">
            No hay formatos vigentes disponibles para tu perfil.
          </p>
        ) : (
          <div className="space-y-5">
            {Object.entries(groupedItems).map(([category, documents]) => (
              <div key={category}>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{category}</h3>
                <ul className="divide-y divide-slate-100">
                  {documents.map((document) => (
                    <li key={document.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {document.code} · {document.title}
                        </p>
                        {document.description && (
                          <p className="mt-0.5 text-xs text-slate-600">{document.description}</p>
                        )}
                        <p className="mt-1 text-[11px] text-slate-500">
                          Versión {document.version} · {document.stage} · {document.originalName} · {formatSize(document.fileSize)}
                        </p>
                      </div>
                      <a
                        href={document.fileUrl}
                        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white hover:bg-red-800"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Descargar
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
