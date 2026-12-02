'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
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
  ChevronDown,
  Menu,
  X,
  Users,
  LayoutDashboard,
  FolderKanban,
  Settings,
} from 'lucide-react';
import { UserResponseDTO } from '@/types';

interface NavbarProps {
  currentUser?: UserResponseDTO | null;
  onLogout?: () => void;
}

interface NavItem {
  href: string;
  label: string;
  description?: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavItem[];
}

export default function Navbar({ currentUser, onLogout }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpenDropdown(null);
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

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

  const formatRoleLabel = (role: string) => {
    switch (role) {
      case 'DIRECTOR_PROGRAMA':
        return 'DIRECTOR';
      case 'DOCENTE_PRACTICA':
        return 'DOCENTE';
      case 'TUTOR_EMPRESARIAL':
        return 'TUTOR';
      default:
        return role.replace('_', ' ');
    }
  };

  const isRouteActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const role = currentUser?.role;
  const isStaff =
    role === 'ADMIN' || role === 'DIRECTOR_PROGRAMA' || role === 'DOCENTE_PRACTICA';

  // Navegación agrupada para roles administrativos/académicos (evita saturación y desbordamiento horizontal)
  const staffGroups: NavGroup[] = [];
  const directLinks: NavItem[] = [];

  if (currentUser) {
    if (isStaff) {
      if (role === 'ADMIN' || role === 'DIRECTOR_PROGRAMA') {
        directLinks.push({
          href: '/dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
        });
      }

      staffGroups.push({
        id: 'gestion',
        label: 'Gestión',
        icon: Building2,
        items: [
          {
            href: '/estudiantes',
            label: 'Estudiantes',
            description: 'Directorio, elegibilidad y perfiles',
            icon: GraduationCap,
          },
          {
            href: '/vacantes',
            label: 'Vacantes',
            description: 'Convocatorias y postulaciones activas',
            icon: Briefcase,
          },
          {
            href: '/empresas',
            label: 'Empresas',
            description: 'Entidades receptoras y tutores',
            icon: Building2,
          },
          {
            href: '/convenios',
            label: 'Convenios',
            description: 'Prerrequisitos y revisión jurídica UFPS',
            icon: Scale,
          },
          {
            href: '/formatos',
            label: 'Formatos',
            description: 'Plantillas y documentos oficiales',
            icon: FileSpreadsheet,
          },
        ],
      });

      const practicesItems: NavItem[] = [
        {
          href: '/periodos',
          label: 'Periodos Lectivos',
          description: 'Apertura y calendario académico',
          icon: CalendarRange,
        },
        {
          href: '/evaluaciones',
          label: 'Evaluaciones',
          description: 'Rúbricas de seguimiento y desempeño',
          icon: ClipboardCheck,
        },
        {
          href: '/practicas/574821c9-8787-4f6d-865d-81f45f8f91e6/liquidar',
          label: 'Liquidación (HU15)',
          description: 'Calificación definitiva y acta de cierre',
          icon: Shield,
        },
      ];

      if (role === 'DIRECTOR_PROGRAMA' || role === 'ADMIN') {
        practicesItems.splice(
          1,
          0,
          {
            href: '/practicas/asignacion-visual',
            label: 'Asignación Visual (HU22)',
            description: 'Panel dual por skills y cupo máx. 3',
            icon: SlidersHorizontal,
          },
          {
            href: '/practicas/574821c9-8787-4f6d-865d-81f45f8f91e6/traslado',
            label: 'Traslado (HU20)',
            description: 'Reubicación y protocolo de corte',
            icon: ArrowRightLeft,
          }
        );
      }

      staffGroups.push({
        id: 'practicas',
        label: 'Prácticas',
        icon: FolderKanban,
        items: practicesItems,
      });

      if (role === 'ADMIN') {
        staffGroups.push({
          id: 'administracion',
          label: 'Administración',
          icon: Settings,
          items: [
            {
              href: '/admin/usuarios',
              label: 'Usuarios y RBAC',
              description: 'Habilitación, roles y cuentas',
              icon: Shield,
            },
            {
              href: '/admin/representantes-ufps',
              label: 'Representantes UFPS',
              description: 'Histórico institucional (HU18)',
              icon: Users,
            },
            {
              href: '/admin/integracion-ufps',
              label: 'Integración UFPS',
              description: 'Sincronización semestral (HU23)',
              icon: GraduationCap,
            },
            {
              href: '/admin/configuracion-arl',
              label: 'ARL Institucional',
              description: 'Parametrización Positiva UFPS (HU17)',
              icon: CheckCircle2,
            },
            {
              href: '/admin/formatos',
              label: 'Banco de Formatos',
              description: 'Gestión de plantillas oficiales (HU21)',
              icon: FileSpreadsheet,
            },
          ],
        });
      }
    } else if (role === 'TUTOR_EMPRESARIAL') {
      directLinks.push(
        { href: '/estudiantes', label: 'Practicantes', icon: GraduationCap },
        { href: '/vacantes', label: 'Convocatorias', icon: Briefcase },
        { href: '/empresas', label: 'Empresas', icon: Building2 },
        { href: '/convenios', label: 'Convenios', icon: Scale },
        { href: '/formatos', label: 'Formatos', icon: FileSpreadsheet },
        { href: '/evaluaciones', label: 'Evaluaciones', icon: ClipboardCheck }
      );
    } else if (role === 'ESTUDIANTE') {
      directLinks.push(
        { href: '/vacantes', label: 'Vacantes', icon: Briefcase },
        { href: '/empresas', label: 'Empresas', icon: Building2 },
        { href: '/formatos', label: 'Formatos', icon: FileSpreadsheet },
        { href: '/estudiantes/informes', label: 'Bitácoras', icon: BookOpen },
        { href: '/evaluaciones', label: 'Evaluaciones', icon: ClipboardCheck },
        { href: '/estudiante/dictamen', label: 'Mi dictamen', icon: CheckCircle2 }
      );
    }
  }

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm sticky top-0 z-50 w-full">
      {/* Top red institutional bar */}
      <div className="h-1.5 bg-gradient-to-r from-red-700 via-red-600 to-red-800 w-full" />

      <div ref={navRef} className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-3 h-16">
          {/* Logo & Brand */}
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-9 h-9 flex items-center justify-center group-hover:scale-105 transition-transform shrink-0">
              <Image
                src="/ufps-logo.png"
                alt="Logo UFPS"
                width={36}
                height={36}
                className="w-full h-full object-contain"
                priority
              />
            </div>
            <div className="leading-tight">
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-gray-900 text-base sm:text-lg tracking-tight">
                  SIGETRAP
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded">
                  UFPS
                </span>
              </div>
              <p className="hidden xl:block text-[11px] text-gray-500 font-medium whitespace-nowrap">
                Prácticas Empresariales • Ing. de Sistemas
              </p>
            </div>
          </Link>

          {/* Centered Desktop Navigation */}
          {currentUser && (
            <nav
              aria-label="Navegación principal"
              className="hidden lg:flex flex-1 items-center justify-center gap-1 min-w-0"
            >
              {directLinks.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                      active
                        ? 'bg-red-50 text-red-700 border border-red-200/80'
                        : 'text-gray-700 hover:text-red-700 hover:bg-red-50'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {staffGroups.map((group) => {
                const GroupIcon = group.icon;
                const isOpen = openDropdown === group.id;
                const hasActiveChild = group.items.some((i) => isRouteActive(i.href));

                return (
                  <div key={group.id} className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(isOpen ? null : group.id)}
                      aria-expanded={isOpen}
                      className={`px-3 py-2 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                        hasActiveChild || isOpen
                          ? 'bg-red-50 text-red-700 border border-red-200/80'
                          : 'text-gray-700 hover:text-red-700 hover:bg-red-50 border border-transparent'
                      }`}
                    >
                      <GroupIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{group.label}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-72 bg-white rounded-xl shadow-xl border border-gray-200/90 py-2 z-50 animate-fadeIn">
                        {group.items.map((subItem) => {
                          const SubIcon = subItem.icon;
                          const subActive = isRouteActive(subItem.href);
                          return (
                            <Link
                              key={subItem.href}
                              href={subItem.href}
                              onClick={() => setOpenDropdown(null)}
                              className={`flex items-start gap-3 px-3.5 py-2.5 mx-1.5 rounded-lg transition-colors ${
                                subActive
                                  ? 'bg-red-50 text-red-700'
                                  : 'text-gray-700 hover:bg-gray-50 hover:text-red-700'
                              }`}
                            >
                              <div
                                className={`mt-0.5 p-1.5 rounded-md shrink-0 ${
                                  subActive
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-gray-100 text-gray-600'
                                }`}
                              >
                                <SubIcon className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-bold leading-snug">
                                  {subItem.label}
                                </div>
                                {subItem.description && (
                                  <p className="text-[11px] text-gray-500 leading-tight mt-0.5">
                                    {subItem.description}
                                  </p>
                                )}
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          )}

          {/* User Profile & Mobile Menu Button */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {currentUser ? (
              <>
                <div className="hidden sm:flex flex-col text-right max-w-[150px]">
                  <span className="text-xs font-semibold text-gray-900 truncate">
                    {currentUser.name}
                  </span>
                  <div className="flex items-center justify-end mt-0.5">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${getRoleBadgeColor(
                        currentUser.role
                      )}`}
                    >
                      {formatRoleLabel(currentUser.role)}
                    </span>
                  </div>
                </div>

                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-red-50 border border-red-200 text-red-700 flex items-center justify-center font-bold text-xs sm:text-sm shrink-0">
                  {currentUser.name.charAt(0).toUpperCase()}
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-gray-700 hover:text-red-700 hover:bg-red-50 rounded-lg border border-gray-200 hover:border-red-200 transition-all shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Salir</span>
                </button>

                {/* Mobile / Tablet Menu Toggle */}
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
                  className="lg:hidden p-2 rounded-lg text-gray-700 hover:text-red-700 hover:bg-red-50 border border-gray-200 transition-colors"
                >
                  {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg shadow-sm transition-all whitespace-nowrap"
              >
                <User className="w-4 h-4" />
                Iniciar Sesión
              </Link>
            )}
          </div>
        </div>

        {/* Mobile / Tablet Collapsible Drawer */}
        {currentUser && mobileMenuOpen && (
          <div className="lg:hidden border-t border-gray-200 py-3 space-y-3 max-h-[75vh] overflow-y-auto">
            {directLinks.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {directLinks.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`px-3 py-2 text-xs font-bold rounded-lg flex items-center gap-2 ${
                        active
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'text-gray-700 bg-gray-50 hover:bg-red-50 hover:text-red-700'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}

            {staffGroups.map((group) => (
              <div key={group.id} className="space-y-1.5">
                <p className="px-1 text-[10px] font-extrabold uppercase tracking-wider text-gray-400">
                  {group.label}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {group.items.map((subItem) => {
                    const SubIcon = subItem.icon;
                    const active = isRouteActive(subItem.href);
                    return (
                      <Link
                        key={subItem.href}
                        href={subItem.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3 py-2 text-xs font-bold rounded-lg flex items-center gap-2 ${
                          active
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'text-gray-700 bg-gray-50 hover:bg-red-50 hover:text-red-700'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{subItem.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
