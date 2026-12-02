'use client';

import React, { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import OfficialTemplatesPanel from '@/components/OfficialTemplatesPanel';
import { UserResponseDTO } from '@/types';

export default function OfficialFormatsPage() {
  const [currentUser, setCurrentUser] = useState<UserResponseDTO | null>(null);

  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then((response) => response.json())
      .then((result) => {
        if (result.success && result.data) setCurrentUser(result.data);
      })
      .catch((error) => console.error('Error consultando usuario actual:', error));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar currentUser={currentUser} />
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
        <header className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-red-700">Repositorio institucional</p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">Formatos y Documentos Oficiales</h1>
          <p className="mt-2 text-sm text-slate-600">
            Descarga plantillas vigentes para las etapas de inicio, seguimiento y cierre de prácticas. Los formatos públicos también están disponibles sin iniciar sesión.
          </p>
        </header>
        <OfficialTemplatesPanel />
      </main>
    </div>
  );
}
