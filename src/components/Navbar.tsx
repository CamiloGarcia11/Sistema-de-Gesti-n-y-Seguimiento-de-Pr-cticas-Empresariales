'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Shield,
  User,
  LogOut,
  Building2,
  Briefcase,
  CheckCircle2,
  GraduationCap,
  BookOpen,
  CalendarRange,
  FileText,
  ClipboardCheck,
  ArrowRightLeft,
  SlidersHorizontal,
  Scale,
  FileSpreadsheet,
} from 'lucide-react';
import { UserResponseDTO } from '@/types';

interface NavbarProps {
  currentUser?: UserResponseDTO | null;
  onLogout?: () => void;
}

export default function Navbar({ currentUser, onLogout }: NavbarProps) {
  const router = useRouter();

  const handleLogout = async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
      if (onLogout) {
        onLogout();
      } else {
        router.push('/login');
        router.refresh();
      }
    } catch (e) {
      console.error(e);
      router.push('/login');
    }
  };

  const getRoleBadgeColor = (role?: string) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'DIRECTOR_PROGRAMA':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      case 'DOCENTE_PRACTICA':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'TUTOR_EMPRESARIAL':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'ESTUDIANTE':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const canViewStudents =
    currentUser?.role === 'DOCENTE_PRACTICA' ||
    currentUser?.role === 'DIRECTOR_PROGRAMA' ||
    currentUser?.role === 'TUTOR_EMPRESARIAL' ||
    currentUser?.role === 'ADMIN';

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-50">
      {/* Top red institutional bar */}
      <div className="h-1.5 bg-gradient-to-r from-red-700 via-red-600 to-red-800 w-full" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Image
                src="/ufps-logo.png"
                alt="Logo UFPS"
                width={40}
                height={40}
                className="w-full h-full object-contain"
                priority
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-gray-900 text-lg tracking-tight">SIGETRAP</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded">
                  UFPS
                </span>
              </div>
              <p className="text-[11px] text-gray-500 font-medium">
                Prácticas Empresariales • Ingeniería de Sistemas
              </p>
            </div>
          </Link>

          {/* Navigation Links - Solo visibles cuando hay una sesión activa */}
          {currentUser && (
            <nav className="hidden md:flex items-center gap-1">
              {canViewStudents && (
                <Link
                  href="/estudiantes"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  <span>{currentUser.role === 'TUTOR_EMPRESARIAL' ? 'Practicantes' : 'Estudiantes'}</span>
                </Link>
              )}

              <Link
                href="/vacantes"
                className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>{currentUser.role === 'TUTOR_EMPRESARIAL' ? 'Convocatorias' : 'Vacantes'}</span>
              </Link>

              <Link
                href="/empresas"
                className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Empresas</span>
              </Link>

              <Link
              href="/formatos"
              className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
              >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Formatos</span>
              </Link>

              {currentUser.role !== 'ESTUDIANTE' && (
                <Link
                  href="/convenios"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Scale className="w-3.5 h-3.5" />
                  <span>Convenios</span>
                </Link>
              )}

              {(currentUser.role === 'DIRECTOR_PROGRAMA' || currentUser.role === 'ADMIN' || currentUser.role === 'DOCENTE_PRACTICA') && (
                <Link
                  href="/periodos"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <CalendarRange className="w-3.5 h-3.5" />
                  <span>Periodos Lectivos</span>
                </Link>
              )}

              {(currentUser.role === 'DIRECTOR_PROGRAMA' || currentUser.role === 'ADMIN' || currentUser.role === 'DOCENTE_PRACTICA') && (
                <Link
                  href="/practicas/574821c9-8787-4f6d-865d-81f45f8f91e6/liquidar"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Shield className="w-3.5 h-3.5 text-red-700" />
                  <span>Liquidación (HU15)</span>
                </Link>
              )}

              {(currentUser.role === 'DIRECTOR_PROGRAMA' || currentUser.role === 'ADMIN') && (
                <Link
                  href="/practicas/asignacion-visual"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-red-700" />
                  <span>Asignación Visual (HU22)</span>
                </Link>
              )}

              {(currentUser.role === 'DIRECTOR_PROGRAMA' || currentUser.role === 'ADMIN') && (
                <Link
                  href="/practicas/574821c9-8787-4f6d-865d-81f45f8f91e6/traslado"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5 text-red-700" />
                  <span>Traslado (HU20)</span>
                </Link>
              )}

              {(currentUser.role === 'DIRECTOR_PROGRAMA' || currentUser.role === 'ADMIN') && (
                <Link
                  href="/dashboard"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Dashboard y Reportes</span>
                </Link>
              )}

              {currentUser.role === 'ESTUDIANTE' && (
                <Link
                  href="/estudiantes/informes"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Bitácoras e Informes</span>
                </Link>
              )}

              {currentUser.role === 'ESTUDIANTE' && (
                <Link
                  href="/estudiante/dictamen"
                  className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Mi dictamen</span>
                </Link>
              )}

              <Link
                href="/evaluaciones"
                className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>{currentUser.role === 'ESTUDIANTE' ? 'Mis evaluaciones' : 'Evaluaciones'}</span>
              </Link>

              {currentUser.role === 'ADMIN' && (
                <>
                  <Link
                    href="/admin/usuarios"
                    className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Usuarios</span>
                  </Link>
                  <Link
                    href="/admin/integracion-ufps"
                    className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <GraduationCap className="w-3.5 h-3.5 text-red-700" />
                    <span>Integración UFPS</span>
                  </Link>
                  <Link
                    href="/admin/configuracion-arl"
                    className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-red-700" />
                    <span>ARL Institucional</span>
                  </Link>
                  <Link
                    href="/admin/formatos"
                    className="px-3 py-1.5 text-xs font-bold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-1.5"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-red-700" />
                    <span>Banco de Formatos</span>
                  </Link>
                </>
              )}
            </nav>
          )}

          {/* User Profile */}
          <div className="flex items-center gap-4">
            {currentUser ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-sm font-semibold text-gray-900">{currentUser.name}</span>
                  <div className="flex items-center justify-end gap-1.5 mt-0.5">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${getRoleBadgeColor(
                        currentUser.role
                      )}`}
                    >
                      {currentUser.role.replace('_', ' ')}
                    </span>
                  </div>
                </div>

                <div className="w-9 h-9 rounded-full bg-red-50 border border-red-200 text-red-700 flex items-center justify-center font-bold text-sm">
                  {currentUser.name.charAt(0)}
                </div>

                <button
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg border border-gray-200 hover:border-red-200 transition-all"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden md:inline">Salir</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg shadow-sm transition-all"
              >
                <User className="w-4 h-4" />
                Iniciar Sesión
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
