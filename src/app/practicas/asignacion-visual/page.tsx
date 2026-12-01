'use client';

// ==============================================================================
// SIGETRAP - Panel Interactivo de Asignación Visual (HU22)
// Historia de Usuario:
//   HU22 - Panel Interactivo de Asignación Visual (Skills Técnicas/Humanas y Cupo Máx. 3 por Empresa)
// Referencia visual: Panel dual de transferencia lateral institucional UFPS con
//   barra superior de filtros radio, selector/carrusel de empresas receptoras,
//   tarjetas con Hard Skills & Soft Skills diferenciadas, botones centrales de
//   transferencia, controles laterales de prioridad y Drag-and-Drop HTML5.
// Criterios de Aceptación:
//   - Criterio 1: Visualización diferenciada de Hard Skills y Soft Skills (nombre, código, promedio)
//   - Criterio 2: Deslizamiento / Asignación interactiva por empresa seleccionada
//   - Criterio 3: Regla de tope estricto de 3 practicantes por empresa (bloqueo + reversión visual)
//   - Criterio 4: Asignación simultánea o múltiple controlada en una única operación atómica
// Reglas de Negocio:
//   - RN01: Límite máximo estricto de 3 practicantes activos por empresa receptora
//   - RN02: Estudiante elegible único en el periodo lectivo
//   - RN03: Indicador "Perfil por completar" si faltan hard/soft skills
// ==============================================================================

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsDown,
  ChevronsLeft,
  ChevronsRight,
  ChevronsUp,
  Code2,
  Globe,
  GraduationCap,
  GripVertical,
  HeartHandshake,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  BulkVisualAssignmentResultDTO,
  CompanyQuotaItemDTO,
  CompanyQuotasResponseDTO,
  MAX_PRACTICES_PER_COMPANY,
  UserResponseDTO,
  VisualAssignmentCandidateDTO,
  VisualAssignmentCandidatesResponseDTO,
} from '@/types';

type RadioFilterKey =
  | 'TODOS'
  | 'COMPLETO'
  | 'PERFIL_POR_COMPLETAR'
  | 'BACKEND_DATOS'
  | 'FRONTEND_FULLSTACK'
  | 'DEVOPS_CLOUD'
  | 'ALTO_PROMEDIO';

const RADIO_FILTER_OPTIONS: Array<{ key: RadioFilterKey; label: string }> = [
  { key: 'TODOS', label: 'Todos los Elegibles' },
  { key: 'COMPLETO', label: 'Perfil Completo' },
  { key: 'PERFIL_POR_COMPLETAR', label: 'Perfil por Completar (RN03)' },
  { key: 'BACKEND_DATOS', label: 'Backend / Datos' },
  { key: 'FRONTEND_FULLSTACK', label: 'Frontend / Fullstack' },
  { key: 'DEVOPS_CLOUD', label: 'DevOps / Cloud' },
  { key: 'ALTO_PROMEDIO', label: 'Promedio ≥ 4.0' },
];

const BACKEND_KEYWORDS = ['python', 'postgresql', 'sql', 'java', 'spring', 'node', 'fastapi', 'c#', 'go', 'backend', 'api'];
const FRONTEND_KEYWORDS = ['react', 'next', 'typescript', 'javascript', 'tailwind', 'angular', 'vue', 'frontend', 'fullstack'];
const DEVOPS_KEYWORDS = ['devops', 'docker', 'kubernetes', 'aws', 'azure', 'gcp', 'cloud', 'ci/cd', 'linux'];

export default function AsignacionVisualPage() {
  const [currentUser, setCurrentUser] = useState<UserResponseDTO | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Datos cargados desde APIs HU22
  const [candidatesData, setCandidatesData] =
    useState<VisualAssignmentCandidatesResponseDTO | null>(null);
  const [companiesData, setCompaniesData] =
    useState<CompanyQuotasResponseDTO | null>(null);

  // Filtros superiores (como en la referencia visual UFPS)
  const [radioFilter, setRadioFilter] = useState<RadioFilterKey>('TODOS');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyAvailableCompanies, setOnlyAvailableCompanies] = useState(false);

  // Empresa receptora seleccionada
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');

  // Candidatos pre-asignados (staged) en la columna derecha para la empresa seleccionada
  const [stagedStudentIds, setStagedStudentIds] = useState<string[]>([]);

  // Selecciones activas en cada lista (para botones centrales > / < y controles Primero/Arriba/Abajo/Último)
  const [selectedLeftIds, setSelectedLeftIds] = useState<string[]>([]);
  const [selectedRightId, setSelectedRightId] = useState<string | null>(null);

  // Estado de Drag-and-Drop HTML5 y microinteracción de reversión (Criterio 3)
  const [draggingStudentId, setDraggingStudentId] = useState<string | null>(null);
  const [draggingFrom, setDraggingFrom] = useState<'LEFT' | 'RIGHT' | null>(null);
  const [isRightDropActive, setIsRightDropActive] = useState(false);
  const [isLeftDropActive, setIsLeftDropActive] = useState(false);
  const [isQuotaBlockedFlash, setIsQuotaBlockedFlash] = useState(false);

  // Mensajes de estado, alertas de restricción RN01/RN02 y confirmación grupal (Criterio 4)
  const [restrictionBanner, setRestrictionBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successResult, setSuccessResult] = useState<BulkVisualAssignmentResultDTO | null>(null);
  const [assignmentNotes, setAssignmentNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const carouselRef = useRef<HTMLDivElement | null>(null);

  // Cargar sesión activa
  useEffect(() => {
    fetch('/api/v1/auth/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && data.data) {
          setCurrentUser(data.data);
        }
      })
      .catch((err) => console.error(err));
  }, []);

  // Cargar candidatos elegibles con skills y empresas con cupos (X / 3)
  const loadBoardData = useCallback(async (showSpinner = true) => {
    if (showSpinner) setIsLoading(true);
    else setIsRefreshing(true);
    setErrorBanner(null);

    try {
      const [candRes, compRes] = await Promise.all([
        fetch('/api/v1/asignaciones/candidatos-skills', { cache: 'no-store' }),
        fetch('/api/v1/asignaciones/empresas-cupos', { cache: 'no-store' }),
      ]);

      const [candJson, compJson] = await Promise.all([candRes.json(), compRes.json()]);

      if (!candRes.ok || !candJson.success) {
        setErrorBanner(
          candJson.error?.message ||
            'No fue posible cargar los candidatos elegibles con perfiles de habilidades.'
        );
      } else {
        setCandidatesData(candJson.data);
      }

      if (!compRes.ok || !compJson.success) {
        setErrorBanner(
          compJson.error?.message ||
            'No fue posible cargar las empresas receptoras y sus cupos disponibles.'
        );
      } else {
        const compPayload: CompanyQuotasResponseDTO = compJson.data;
        setCompaniesData(compPayload);
        setSelectedCompanyId((prev) => {
          if (prev && compPayload.items.some((c) => c.companyId === prev)) {
            return prev;
          }
          const firstAvailable = compPayload.items.find((c) => !c.isFull);
          return firstAvailable?.companyId || compPayload.items[0]?.companyId || '';
        });
      }
    } catch (e: any) {
      setErrorBanner(e?.message || 'Error de conexión al consultar el panel de asignación visual.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBoardData(true);
  }, [loadBoardData]);

  // Empresas visibles en selector y carrusel
  const visibleCompanies = useMemo(() => {
    const all = companiesData?.items || [];
    if (!onlyAvailableCompanies) return all;
    return all.filter((c) => !c.isFull);
  }, [companiesData, onlyAvailableCompanies]);

  const selectedCompany: CompanyQuotaItemDTO | null = useMemo(() => {
    const all = companiesData?.items || [];
    return all.find((c) => c.companyId === selectedCompanyId) || all[0] || null;
  }, [companiesData, selectedCompanyId]);

  // Mapa rápido de candidatos elegibles por ID
  const candidatesById = useMemo(() => {
    const map = new Map<string, VisualAssignmentCandidateDTO>();
    for (const c of candidatesData?.items || []) {
      map.set(c.studentId, c);
    }
    return map;
  }, [candidatesData]);

  // Candidatos pre-asignados (columna derecha)
  const stagedCandidates = useMemo(() => {
    return stagedStudentIds
      .map((id) => candidatesById.get(id))
      .filter((c): c is VisualAssignmentCandidateDTO => Boolean(c));
  }, [stagedStudentIds, candidatesById]);

  // Cupos actuales de la empresa seleccionada
  const persistedOccupiedCount = selectedCompany?.occupiedSlots || 0;
  const totalProjectedCount = persistedOccupiedCount + stagedCandidates.length;
  const remainingSlotsToStage = Math.max(0, MAX_PRACTICES_PER_COMPANY - totalProjectedCount);
  const isProjectedFull = totalProjectedCount >= MAX_PRACTICES_PER_COMPANY;

  // Lista izquierda: candidatos elegibles NO pre-asignados aún, filtrados por radio y búsqueda
  const leftCandidates = useMemo(() => {
    const stagedSet = new Set(stagedStudentIds);
    const base = (candidatesData?.items || []).filter(
      (c) => !c.isAlreadyAssigned && !stagedSet.has(c.studentId)
    );

    const matchesCategory = (c: VisualAssignmentCandidateDTO): boolean => {
      switch (radioFilter) {
        case 'COMPLETO':
          return c.isProfileComplete;
        case 'PERFIL_POR_COMPLETAR':
          return !c.isProfileComplete;
        case 'BACKEND_DATOS':
          return c.technicalSkills.some((s) =>
            BACKEND_KEYWORDS.some((kw) => s.toLowerCase().includes(kw))
          );
        case 'FRONTEND_FULLSTACK':
          return c.technicalSkills.some((s) =>
            FRONTEND_KEYWORDS.some((kw) => s.toLowerCase().includes(kw))
          );
        case 'DEVOPS_CLOUD':
          return c.technicalSkills.some((s) =>
            DEVOPS_KEYWORDS.some((kw) => s.toLowerCase().includes(kw))
          );
        case 'ALTO_PROMEDIO':
          return c.academicAverage !== null && c.academicAverage >= 4.0;
        case 'TODOS':
        default:
          return true;
      }
    };

    const q = searchQuery.trim().toLowerCase();

    return base.filter((c) => {
      if (!matchesCategory(c)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.studentCode && c.studentCode.toLowerCase().includes(q)) ||
        c.email.toLowerCase().includes(q) ||
        c.technicalSkills.some((s) => s.toLowerCase().includes(q)) ||
        c.softSkills.some((s) => s.toLowerCase().includes(q)) ||
        c.languages.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [candidatesData, stagedStudentIds, radioFilter, searchQuery]);

  // Disparar alerta visual de restricción + animación de reversión (Criterio 3)
  const triggerQuotaRestriction = useCallback((message: string) => {
    setRestrictionBanner(message);
    setSuccessResult(null);
    setIsQuotaBlockedFlash(false);
    setTimeout(() => setIsQuotaBlockedFlash(true), 10);
    setTimeout(() => setIsQuotaBlockedFlash(false), 650);
  }, []);

  // Cambiar empresa seleccionada: reinicia cola temporal para evitar mezclar cupos entre empresas
  const handleSelectCompany = (companyId: string) => {
    setSelectedCompanyId(companyId);
    setStagedStudentIds([]);
    setSelectedLeftIds([]);
    setSelectedRightId(null);
    setRestrictionBanner(null);
    setErrorBanner(null);
  };

  // Intentar mover 1 o varios estudiantes de Izquierda -> Derecha con validación estricta RN01 (máx 3)
  const stageStudentsToCompany = useCallback(
    (studentIdsToAdd: string[]) => {
      if (!selectedCompany) {
        triggerQuotaRestriction('Debe seleccionar primero una empresa receptora destino.');
        return;
      }

      const uniqueToAdd = studentIdsToAdd.filter((id) => !stagedStudentIds.includes(id));
      if (uniqueToAdd.length === 0) return;

      // Criterio 3 & RN01: Bloqueo estricto si la empresa ya alcanzó 3/3 o si el movimiento supera 3
      if (totalProjectedCount >= MAX_PRACTICES_PER_COMPANY) {
        triggerQuotaRestriction(
          `Capacidad máxima alcanzada (${MAX_PRACTICES_PER_COMPANY}/${MAX_PRACTICES_PER_COMPANY}): La empresa "${selectedCompany.businessName}" ya cuenta con el tope estricto de ${MAX_PRACTICES_PER_COMPANY} practicantes permitidos (RN01). El movimiento fue revertido.`
        );
        return;
      }

      if (totalProjectedCount + uniqueToAdd.length > MAX_PRACTICES_PER_COMPANY) {
        const availableNow = MAX_PRACTICES_PER_COMPANY - totalProjectedCount;
        triggerQuotaRestriction(
          `Límite excedido (RN01): "${selectedCompany.businessName}" ya tiene ${totalProjectedCount}/${MAX_PRACTICES_PER_COMPANY} plazas ocupadas/pre-asignadas (solo queda ${availableNow} cupo disponible) y está intentando asignar ${uniqueToAdd.length} estudiante(s). Movimiento bloqueado y revertido.`
        );
        return;
      }

      setRestrictionBanner(null);
      setSuccessResult(null);
      setStagedStudentIds((prev) => [...prev, ...uniqueToAdd]);
      setSelectedLeftIds((prev) => prev.filter((id) => !uniqueToAdd.includes(id)));
      setSelectedRightId(uniqueToAdd[uniqueToAdd.length - 1]);
    },
    [selectedCompany, stagedStudentIds, totalProjectedCount, triggerQuotaRestriction]
  );

  // Botón central: > Asignar seleccionados
  const handleTransferSelectedRight = () => {
    if (selectedLeftIds.length === 0) {
      if (leftCandidates.length > 0) {
        stageStudentsToCompany([leftCandidates[0].studentId]);
      }
      return;
    }
    stageStudentsToCompany(selectedLeftIds);
  };

  // Botón central: >> Llenar cupo (copia tantos candidatos filtrados como cupos queden, máx 3)
  const handleFillAvailableQuota = () => {
    if (!selectedCompany) return;
    if (remainingSlotsToStage <= 0) {
      triggerQuotaRestriction(
        `Capacidad máxima alcanzada (${MAX_PRACTICES_PER_COMPANY}/${MAX_PRACTICES_PER_COMPANY}): "${selectedCompany.businessName}" no dispone de cupos libres adicionales (RN01).`
      );
      return;
    }
    const candidatesToFill = leftCandidates
      .slice(0, remainingSlotsToStage)
      .map((c) => c.studentId);
    if (candidatesToFill.length > 0) {
      stageStudentsToCompany(candidatesToFill);
    }
  };

  // Botón central: < Quitar seleccionado de la derecha
  const handleRemoveSelectedFromRight = () => {
    if (!selectedRightId) {
      if (stagedStudentIds.length > 0) {
        const lastId = stagedStudentIds[stagedStudentIds.length - 1];
        setStagedStudentIds((prev) => prev.filter((id) => id !== lastId));
        setRestrictionBanner(null);
      }
      return;
    }
    setStagedStudentIds((prev) => prev.filter((id) => id !== selectedRightId));
    setSelectedRightId(null);
    setRestrictionBanner(null);
  };

  // Botón central: << Quitar todos los pre-asignados
  const handleClearAllStaged = () => {
    setStagedStudentIds([]);
    setSelectedRightId(null);
    setRestrictionBanner(null);
  };

  // Botones laterales derechos (como referencia visual: Primero, Arriba, Abajo, Último)
  const moveSelectedRightOrder = (direction: 'FIRST' | 'UP' | 'DOWN' | 'LAST') => {
    if (!selectedRightId) return;
    setStagedStudentIds((prev) => {
      const idx = prev.indexOf(selectedRightId);
      if (idx === -1) return prev;
      const next = [...prev];
      if (direction === 'FIRST' && idx > 0) {
        next.splice(idx, 1);
        next.unshift(selectedRightId);
      } else if (direction === 'UP' && idx > 0) {
        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
      } else if (direction === 'DOWN' && idx < next.length - 1) {
        [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
      } else if (direction === 'LAST' && idx < next.length - 1) {
        next.splice(idx, 1);
        next.push(selectedRightId);
      }
      return next;
    });
  };

  // Toggle selección múltiple en la columna izquierda
  const toggleLeftSelection = (studentId: string) => {
    setSelectedLeftIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
    );
  };

  // HTML5 Drag & Drop Handlers (Criterios 2 y 3)
  const handleDragStart = (
    e: React.DragEvent,
    studentId: string,
    source: 'LEFT' | 'RIGHT'
  ) => {
    setDraggingStudentId(studentId);
    setDraggingFrom(source);
    e.dataTransfer.setData('text/plain', JSON.stringify({ studentId, source }));
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggingStudentId(null);
    setDraggingFrom(null);
    setIsRightDropActive(false);
    setIsLeftDropActive(false);
  };

  const handleRightDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = isProjectedFull ? 'none' : 'move';
    if (!isRightDropActive) setIsRightDropActive(true);
  };

  const handleRightDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsRightDropActive(false);

    let studentId = draggingStudentId;
    let source = draggingFrom;

    try {
      const parsed = JSON.parse(e.dataTransfer.getData('text/plain'));
      if (parsed?.studentId) studentId = parsed.studentId;
      if (parsed?.source) source = parsed.source;
    } catch {
      // usar estado local
    }

    if (source === 'LEFT' && studentId) {
      // Si el estudiante arrastrado hace parte de una multi-selección, mover el grupo completo
      const batch = selectedLeftIds.includes(studentId) ? selectedLeftIds : [studentId];
      stageStudentsToCompany(batch);
    }

    setDraggingStudentId(null);
    setDraggingFrom(null);
  };

  const handleLeftDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggingFrom === 'RIGHT') {
      e.dataTransfer.dropEffect = 'move';
      if (!isLeftDropActive) setIsLeftDropActive(true);
    }
  };

  const handleLeftDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsLeftDropActive(false);

    let studentId = draggingStudentId;
    let source = draggingFrom;

    try {
      const parsed = JSON.parse(e.dataTransfer.getData('text/plain'));
      if (parsed?.studentId) studentId = parsed.studentId;
      if (parsed?.source) source = parsed.source;
    } catch {
      // usar estado local
    }

    if (source === 'RIGHT' && studentId) {
      setStagedStudentIds((prev) => prev.filter((id) => id !== studentId));
      if (selectedRightId === studentId) setSelectedRightId(null);
      setRestrictionBanner(null);
    }

    setDraggingStudentId(null);
    setDraggingFrom(null);
  };

  // Botón "Restaurar Opciones" (como en la referencia visual)
  const handleRestoreOptions = () => {
    setStagedStudentIds([]);
    setSelectedLeftIds([]);
    setSelectedRightId(null);
    setRadioFilter('TODOS');
    setSearchQuery('');
    setAssignmentNotes('');
    setRestrictionBanner(null);
    setErrorBanner(null);
    setSuccessResult(null);
  };

  // Botón principal: "Confirmar Asignación Grupal" (Criterio 4 — Operación Atómica)
  const handleConfirmBulkAssignment = async () => {
    if (!selectedCompany || stagedStudentIds.length === 0) return;

    setIsSubmitting(true);
    setErrorBanner(null);
    setRestrictionBanner(null);
    setSuccessResult(null);

    try {
      const res = await fetch('/api/v1/asignaciones/asignar-masivo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId: selectedCompany.companyId,
          studentIds: stagedStudentIds,
          notes: assignmentNotes.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        const msg =
          data.error?.message ||
          'No fue posible completar la asignación grupal. Verifique el cupo empresarial (máx. 3).';
        if (data.error?.code === 'COMPANY_QUOTA_EXCEEDED' || res.status === 409) {
          triggerQuotaRestriction(msg);
        } else {
          setErrorBanner(msg);
        }
        return;
      }

      setSuccessResult(data.data as BulkVisualAssignmentResultDTO);
      setStagedStudentIds([]);
      setSelectedLeftIds([]);
      setSelectedRightId(null);
      setAssignmentNotes('');
      await loadBoardData(false);
    } catch (err: any) {
      setErrorBanner(err?.message || 'Error de conexión al confirmar la asignación grupal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({
      left: dir === 'left' ? -300 : 300,
      behavior: 'smooth',
    });
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      <Navbar currentUser={currentUser} />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Breadcrumb & KPI Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/estudiantes"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:border-red-300 hover:text-red-700 text-slate-700 text-xs font-bold rounded-lg shadow-sm transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Estudiantes</span>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider px-2 py-0.5 bg-red-100 text-red-800 border border-red-200 rounded">
                  HU22
                </span>
                <span className="text-xs font-semibold text-slate-500">
                  Periodo Lectivo {candidatesData?.academicPeriod || companiesData?.academicPeriod || '2026-2'}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Panel Interactivo de Asignación Visual de Practicantes
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl shadow-sm flex items-center gap-2 text-xs">
              <Users className="w-4 h-4 text-indigo-600" />
              <span className="text-slate-500 font-medium">Elegibles:</span>
              <strong className="text-slate-900 font-black">
                {candidatesData?.summary.totalEligible ?? 0}
              </strong>
            </div>
            <div className="px-3.5 py-2 bg-white border border-slate-200 rounded-xl shadow-sm flex items-center gap-2 text-xs">
              <Building2 className="w-4 h-4 text-red-700" />
              <span className="text-slate-500 font-medium">Empresas con Cupo:</span>
              <strong className="text-slate-900 font-black">
                {companiesData?.summary.companiesWithAvailableSlots ?? 0} /{' '}
                {companiesData?.summary.totalCompanies ?? 0}
              </strong>
            </div>
            <button
              type="button"
              onClick={() => loadBoardData(false)}
              disabled={isRefreshing || isLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:border-red-300 hover:text-red-700 text-slate-700 text-xs font-bold rounded-xl shadow-sm transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* VENTANA PRINCIPAL ESTILO DUAL-LISTBOX INSTITUCIONAL UFPS (REFERENCIA) */}
        {/* ===================================================================== */}
        <section className="bg-white rounded-2xl border border-slate-300 shadow-xl shadow-slate-300/40 overflow-hidden">
          {/* Barra superior carmesí institucional (Referencia visual UFPS) */}
          <div className="bg-gradient-to-r from-red-900 via-red-800 to-red-700 px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b-2 border-red-950/30">
            <div className="flex items-center gap-2.5 text-white">
              <SlidersHorizontal className="w-4 h-4 text-rose-200" />
              <h2 className="text-sm sm:text-base font-extrabold tracking-tight">
                Seleccionar y Asignar Practicantes a Empresa Receptora
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold text-white">
                <Code2 className="w-3.5 h-3.5 text-indigo-200" />
                Hard Skills
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold text-white">
                <HeartHandshake className="w-3.5 h-3.5 text-emerald-200" />
                Soft Skills
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-[11px] font-extrabold text-amber-100">
                <ShieldAlert className="w-3.5 h-3.5" />
                Tope Estricto: Máx. {MAX_PRACTICES_PER_COMPANY} / Empresa (RN01)
              </span>
            </div>
          </div>

          {/* Bloque Superior de Filtros (Radio buttons + Selector Empresa + Carrusel) */}
          <div className="bg-slate-50/90 border-b border-slate-200 px-5 py-4 space-y-4">
            {/* Fila 1: Filtrar por (Radio buttons horizontales como en la referencia) */}
            <div className="flex flex-col items-center gap-2">
              <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                Filtrar candidatos por:
              </span>
              <div
                role="radiogroup"
                aria-label="Filtrar candidatos por perfil o área"
                className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2"
              >
                {RADIO_FILTER_OPTIONS.map((opt) => {
                  const checked = radioFilter === opt.key;
                  return (
                    <label
                      key={opt.key}
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer px-2.5 py-1 rounded-full border transition-all ${
                        checked
                          ? 'bg-red-50 border-red-300 text-red-900 shadow-sm'
                          : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="hu22-candidate-filter"
                        value={opt.key}
                        checked={checked}
                        onChange={() => setRadioFilter(opt.key)}
                        className="accent-red-700 w-3.5 h-3.5 cursor-pointer"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Fila 2: Selector desplegable de Empresa Receptora ("Dependencias:" en referencia) + Búsqueda */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center max-w-6xl mx-auto">
              <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center gap-2">
                <label
                  htmlFor="company-selector-dropdown"
                  className="text-xs font-extrabold text-slate-800 whitespace-nowrap shrink-0"
                >
                  Empresa Receptora:
                </label>
                <div className="relative flex-1">
                  <select
                    id="company-selector-dropdown"
                    value={selectedCompany?.companyId || ''}
                    onChange={(e) => handleSelectCompany(e.target.value)}
                    className="w-full appearance-none bg-white border-2 border-slate-300 focus:border-red-700 focus:ring-2 focus:ring-red-100 rounded-lg pl-3 pr-10 py-2 text-xs sm:text-sm font-bold text-slate-900 shadow-sm outline-none transition-all"
                  >
                    {visibleCompanies.length === 0 && (
                      <option value="">No hay empresas receptoras disponibles</option>
                    )}
                    {visibleCompanies.map((comp) => (
                      <option key={comp.companyId} value={comp.companyId}>
                        {comp.businessName} — NIT {comp.nit} | Cupo: {comp.occupiedSlots}/
                        {comp.maxSlots} {comp.isFull ? '(CUPO LLENO)' : `(${comp.availableSlots} disp.)`}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-1.5">
                    <span className="w-7 h-7 rounded-md bg-gradient-to-b from-red-700 to-red-800 text-white flex items-center justify-center shadow-sm">
                      <ChevronDown className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar estudiante, código, Python, React, Liderazgo..."
                    className="w-full bg-white border border-slate-300 focus:border-red-600 focus:ring-2 focus:ring-red-100 rounded-lg pl-8 pr-8 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Limpiar búsqueda"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600 whitespace-nowrap cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyAvailableCompanies}
                    onChange={(e) => setOnlyAvailableCompanies(e.target.checked)}
                    className="accent-red-700 rounded"
                  />
                  Solo con cupo
                </label>
              </div>
            </div>

            {/* Fila 3: Carrusel Lateral Rápido de Empresas con Semáforo de Cupos (X / 3) */}
            {visibleCompanies.length > 0 && (
              <div className="relative max-w-6xl mx-auto">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => scrollCarousel('left')}
                    aria-label="Deslizar empresas a la izquierda"
                    className="p-1.5 rounded-lg bg-white border border-slate-200 hover:border-red-300 text-slate-600 hover:text-red-700 shadow-sm shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div
                    ref={carouselRef}
                    className="flex items-center gap-2.5 overflow-x-auto pb-1 scroll-smooth flex-1"
                  >
                    {visibleCompanies.map((comp) => {
                      const isSelected = selectedCompany?.companyId === comp.companyId;
                      return (
                        <button
                          key={comp.companyId}
                          type="button"
                          onClick={() => handleSelectCompany(comp.companyId)}
                          className={`shrink-0 text-left px-3 py-2 rounded-xl border transition-all min-w-[220px] max-w-[260px] ${
                            isSelected
                              ? 'bg-red-50/90 border-red-600 ring-2 ring-red-200 shadow-sm'
                              : 'bg-white border-slate-200 hover:border-red-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-slate-900 truncate">
                              {comp.businessName}
                            </span>
                            <span
                              className={`text-[10px] font-black px-1.5 py-0.5 rounded-full border shrink-0 ${
                                comp.isFull
                                  ? 'bg-red-100 text-red-800 border-red-300'
                                  : comp.occupiedSlots === 2
                                  ? 'bg-amber-100 text-amber-800 border-amber-300'
                                  : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                              }`}
                            >
                              {comp.occupiedSlots}/{comp.maxSlots}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center justify-between gap-2">
                            <span className="text-[10px] text-slate-500 truncate">{comp.city}</span>
                            {/* Indicador visual de 3 plazas */}
                            <div className="flex items-center gap-1" title={`Cupos: ${comp.quotaLabel}`}>
                              {[0, 1, 2].map((slotIdx) => (
                                <span
                                  key={slotIdx}
                                  className={`w-2.5 h-2.5 rounded-full border ${
                                    slotIdx < comp.occupiedSlots
                                      ? comp.isFull
                                        ? 'bg-red-600 border-red-700'
                                        : 'bg-red-500 border-red-600'
                                      : 'bg-slate-100 border-slate-300'
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => scrollCarousel('right')}
                    aria-label="Deslizar empresas a la derecha"
                    className="p-1.5 rounded-lg bg-white border border-slate-200 hover:border-red-300 text-slate-600 hover:text-red-700 shadow-sm shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Banners de Restricción (Criterio 3 / RN01 / RN02), Error o Éxito (Criterio 4) */}
          {(restrictionBanner || errorBanner || successResult) && (
            <div className="px-5 pt-4 space-y-2">
              {restrictionBanner && (
                <div
                  role="alert"
                  className={`flex items-start justify-between gap-3 p-3.5 rounded-xl bg-red-50 border-2 border-red-400 text-red-900 shadow-sm ${
                    isQuotaBlockedFlash ? 'animate-shakeRevert' : ''
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-red-800">
                        Restricción de Capacidad Empresarial (RN01 — Tope Máximo 3)
                      </p>
                      <p className="text-xs sm:text-sm font-medium mt-0.5">{restrictionBanner}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRestrictionBanner(null)}
                    className="text-red-500 hover:text-red-800 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {errorBanner && (
                <div
                  role="alert"
                  className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm font-semibold">{errorBanner}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorBanner(null)}
                    className="text-amber-600 hover:text-amber-900 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {successResult && (
                <div
                  role="status"
                  className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border-2 border-emerald-400 text-emerald-950 shadow-sm animate-fadeIn"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-black uppercase tracking-wider text-emerald-800">
                        Asignación Formalizada Atómicamente • Lote {successResult.batchId}
                      </p>
                      <p className="text-xs sm:text-sm font-semibold mt-0.5">
                        {successResult.message}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {successResult.assignedPractices.map((ap) => (
                          <span
                            key={ap.practiceId}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-emerald-300 text-[11px] font-bold text-emerald-900"
                          >
                            <UserCheck className="w-3 h-3 text-emerald-600" />
                            {ap.studentName} {ap.studentCode ? `(${ap.studentCode})` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSuccessResult(null)}
                    className="text-emerald-600 hover:text-emerald-900 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ===================================================================== */}
          {/* ÁREA INTERACTIVA DE DOS COLUMNAS + CONTROLES CENTRALES Y LATERALES   */}
          {/* ===================================================================== */}
          <div className="p-5">
            {isLoading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-8 h-8 animate-spin text-red-700" />
                <p className="text-sm font-semibold">
                  Cargando candidatos elegibles, perfiles de skills y cupos empresariales...
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_136px_minmax(0,1fr)_104px] gap-4 items-stretch">
                {/* ------------------------------------------------------------- */}
                {/* COLUMNA IZQUIERDA: Estudiantes Elegibles Disponibles          */}
                {/* ------------------------------------------------------------- */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between mb-1.5 px-1">
                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-red-700" />
                      <span>Estudiantes Elegibles Disponibles ({leftCandidates.length})</span>
                    </h3>
                    {selectedLeftIds.length > 0 && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
                        {selectedLeftIds.length} seleccionado(s)
                      </span>
                    )}
                  </div>

                  <div
                    onDragOver={handleLeftDragOver}
                    onDragLeave={() => setIsLeftDropActive(false)}
                    onDrop={handleLeftDrop}
                    className={`flex-1 flex flex-col rounded-xl border-2 bg-white overflow-hidden transition-all min-h-[460px] max-h-[600px] ${
                      isLeftDropActive
                        ? 'border-indigo-500 ring-2 ring-indigo-200 bg-indigo-50/30'
                        : 'border-slate-300'
                    }`}
                  >
                    {/* Sub-cabecera estilo tabla de referencia */}
                    <div className="bg-gradient-to-b from-rose-50 via-red-50/70 to-rose-100/70 border-b border-red-200 px-3 py-2 grid grid-cols-12 text-[11px] font-extrabold text-red-950 uppercase tracking-wider">
                      <span className="col-span-5">Estudiante / Código / Promedio</span>
                      <span className="col-span-7 text-right sm:text-left">
                        Perfil Técnico (Hard) y Humano (Soft)
                      </span>
                    </div>

                    {/* Lista desplazable de tarjetas compactas */}
                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2.5 space-y-2">
                      {leftCandidates.length === 0 ? (
                        <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center px-6 text-slate-400">
                          <Users className="w-10 h-10 mb-2 text-slate-300" />
                          <p className="text-sm font-bold text-slate-600">
                            No hay estudiantes elegibles con estos filtros
                          </p>
                          <p className="text-xs mt-1">
                            Ajuste los filtros superiores o pulse &quot;Restaurar Opciones&quot;.
                          </p>
                        </div>
                      ) : (
                        leftCandidates.map((candidate) => {
                          const isSelected = selectedLeftIds.includes(candidate.studentId);
                          const isDragging = draggingStudentId === candidate.studentId;
                          return (
                            <div
                              key={candidate.studentId}
                              draggable
                              onDragStart={(e) => handleDragStart(e, candidate.studentId, 'LEFT')}
                              onDragEnd={handleDragEnd}
                              onClick={() => toggleLeftSelection(candidate.studentId)}
                              onDoubleClick={() => stageStudentsToCompany([candidate.studentId])}
                              className={`group rounded-xl border p-3 cursor-grab active:cursor-grabbing transition-all select-none ${
                                isDragging
                                  ? 'opacity-45 scale-[0.98] border-red-400 shadow-lg'
                                  : isSelected
                                  ? 'bg-red-50/70 border-red-500 ring-1 ring-red-300 shadow-sm'
                                  : 'bg-white border-slate-200 hover:border-red-300 hover:shadow-sm'
                              }`}
                            >
                              {/* Encabezado de tarjeta: Nombre, Código y Promedio (Criterio 1a) */}
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2 min-w-0">
                                  <div className="flex items-center gap-1.5 pt-0.5 shrink-0">
                                    <GripVertical className="w-3.5 h-3.5 text-slate-300 group-hover:text-red-500" />
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={() => toggleLeftSelection(candidate.studentId)}
                                      onClick={(e) => e.stopPropagation()}
                                      aria-label={`Seleccionar a ${candidate.name}`}
                                      className="accent-red-700 w-3.5 h-3.5 rounded cursor-pointer"
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                                      {candidate.name}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                                      <span className="font-mono font-bold text-slate-700">
                                        Cód: {candidate.studentCode || 'Sin código'}
                                      </span>
                                      <span>•</span>
                                      <span className="inline-flex items-center gap-1 font-bold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.2 rounded">
                                        Prom:{' '}
                                        {candidate.academicAverage !== null
                                          ? candidate.academicAverage.toFixed(2)
                                          : 'N/A'}
                                      </span>
                                      {candidate.languages.length > 0 && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600">
                                          <Globe className="w-3 h-3 text-slate-400" />
                                          {candidate.languages.join(', ')}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  {/* RN03: Indicador Perfil por completar */}
                                  {!candidate.isProfileComplete && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold">
                                      <AlertCircle className="w-3 h-3 text-amber-700" />
                                      Perfil por completar
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      stageStudentsToCompany([candidate.studentId]);
                                    }}
                                    title="Deslizar / Asignar a la empresa seleccionada"
                                    className="px-2 py-1 rounded-lg bg-rose-50 hover:bg-red-700 text-red-800 hover:text-white border border-red-200 text-[10px] font-extrabold transition-colors flex items-center gap-0.5"
                                  >
                                    <span>Asignar</span>
                                    <ChevronRight className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              {/* Bloques diferenciados: Hard Skills (Índigo) y Soft Skills (Esmeralda) - Criterio 1b y 1c */}
                              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                                {/* Perfil Técnico (Hard Skills) */}
                                <div className="bg-indigo-50/50 border border-indigo-100 rounded-lg p-2">
                                  <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 mb-1">
                                    <Code2 className="w-3 h-3 text-indigo-600" />
                                    <span>Perfil Técnico (Hard Skills)</span>
                                  </div>
                                  {candidate.technicalSkills.length > 0 ? (
                                    <div className="flex flex-wrap gap-1">
                                      {candidate.technicalSkills.map((skill) => (
                                        <span
                                          key={skill}
                                          className="px-1.5 py-0.5 rounded-md bg-indigo-100/90 text-indigo-900 border border-indigo-200 text-[10px] font-bold"
                                        >
                                          {skill}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-[10px] italic text-amber-700 font-semibold">
                                      Sin habilidades técnicas registradas
                                    </span>
                                  )}
                                </div>

                                {/* Perfil Humano (Soft Skills) */}
                                <div className="bg-emerald-50/50 border border-emerald-100 rounded-lg p-2">
                                  <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 mb-1">
                                    <HeartHandshake className="w-3 h-3 text-emerald-600" />
                                    <span>Perfil Humano (Soft Skills)</span>
                                  </div>
                                  {candidate.softSkills.length > 0 ? (
                                    <div className="flex flex-wrap gap-1">
                                      {candidate.softSkills.map((skill) => (
                                        <span
                                          key={skill}
                                          className="px-1.5 py-0.5 rounded-md bg-emerald-100/90 text-emerald-900 border border-emerald-200 text-[10px] font-bold"
                                        >
                                          {skill}
                                        </span>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-[10px] italic text-amber-700 font-semibold">
                                      Sin habilidades humanas registradas
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* ------------------------------------------------------------- */}
                {/* BOTONES CENTRALES DE TRANSFERENCIA (Igual a referencia UFPS)  */}
                {/* ------------------------------------------------------------- */}
                <div className="flex xl:flex-col items-center justify-center gap-2 py-2">
                  <button
                    type="button"
                    onClick={handleFillAvailableQuota}
                    disabled={leftCandidates.length === 0 || !selectedCompany}
                    title="Asignar automáticamente hasta completar los 3 cupos disponibles"
                    className="w-full px-3 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 active:from-red-200 active:to-red-300 border border-red-300 text-red-950 text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <ChevronsRight className="w-3.5 h-3.5 text-red-700 shrink-0" />
                    <span>Llenar Cupo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTransferSelectedRight}
                    disabled={leftCandidates.length === 0 || !selectedCompany}
                    title="Deslizar / Asignar estudiante(s) seleccionado(s) a la empresa"
                    className="w-full px-3 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 active:from-red-200 active:to-red-300 border border-red-300 text-red-950 text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-red-700 shrink-0" />
                    <span>Asignar</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRemoveSelectedFromRight}
                    disabled={stagedStudentIds.length === 0}
                    title="Quitar candidato seleccionado de la cola de asignación"
                    className="w-full px-3 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 active:from-red-200 active:to-red-300 border border-red-300 text-red-950 text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 text-red-700 shrink-0" />
                    <span>Quitar</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleClearAllStaged}
                    disabled={stagedStudentIds.length === 0}
                    title="Quitar todos los candidatos pre-asignados"
                    className="w-full px-3 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 active:from-red-200 active:to-red-300 border border-red-300 text-red-950 text-xs font-extrabold shadow-sm flex items-center justify-center gap-1.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <ChevronsLeft className="w-3.5 h-3.5 text-red-700 shrink-0" />
                    <span>Quitar Todos</span>
                  </button>

                  <p className="hidden xl:block text-[10px] text-center text-slate-400 font-medium mt-2 leading-snug px-1">
                    También puede arrastrar tarjetas entre columnas
                  </p>
                </div>

                {/* ------------------------------------------------------------- */}
                {/* COLUMNA DERECHA: Seleccionados / Asignados a la Empresa       */}
                {/* ------------------------------------------------------------- */}
                <div className="flex flex-col">
                  <div className="flex items-center justify-between mb-1.5 px-1 gap-2">
                    <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5 truncate">
                      <Building2 className="w-4 h-4 text-red-700 shrink-0" />
                      <span className="truncate">
                        Seleccionados • {selectedCompany?.businessName || 'Sin empresa'}
                      </span>
                    </h3>
                    <span
                      className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border shrink-0 ${
                        isProjectedFull
                          ? 'bg-red-100 text-red-800 border-red-300'
                          : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      }`}
                    >
                      Cupo: {totalProjectedCount} / {MAX_PRACTICES_PER_COMPANY}
                    </span>
                  </div>

                  <div
                    onDragOver={handleRightDragOver}
                    onDragLeave={() => setIsRightDropActive(false)}
                    onDrop={handleRightDrop}
                    className={`flex-1 flex flex-col rounded-xl border-2 bg-white overflow-hidden transition-all min-h-[460px] max-h-[600px] ${
                      isQuotaBlockedFlash
                        ? 'border-red-600 ring-4 ring-red-200 animate-shakeRevert'
                        : isRightDropActive && isProjectedFull
                        ? 'border-red-500 ring-2 ring-red-200 bg-red-50/40'
                        : isRightDropActive
                        ? 'border-emerald-500 ring-2 ring-emerald-200 bg-emerald-50/30'
                        : 'border-slate-300'
                    }`}
                  >
                    {/* Sub-cabecera + Medidor Visual de 3 Plazas (RN01) */}
                    <div className="bg-gradient-to-b from-rose-50 via-red-50/70 to-rose-100/70 border-b border-red-200 px-3 py-2 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-extrabold text-red-950 uppercase tracking-wider">
                        <span>Practicantes Asignados / En Cola</span>
                        <span>
                          {remainingSlotsToStage === 0
                            ? 'Capacidad Máxima Alcanzada (3/3)'
                            : `${remainingSlotsToStage} cupo(s) disponible(s)`}
                        </span>
                      </div>
                      {/* 3 slots visuales */}
                      <div className="grid grid-cols-3 gap-1.5">
                        {[0, 1, 2].map((slotIdx) => {
                          const isPersistedSlot = slotIdx < persistedOccupiedCount;
                          const isStagedSlot =
                            !isPersistedSlot && slotIdx < totalProjectedCount;
                          return (
                            <div
                              key={slotIdx}
                              className={`h-2 rounded-full transition-all ${
                                isPersistedSlot
                                  ? 'bg-red-700'
                                  : isStagedSlot
                                  ? 'bg-emerald-500'
                                  : 'bg-white border border-red-200'
                              }`}
                              title={
                                isPersistedSlot
                                  ? `Plaza ${slotIdx + 1}: Ocupada (Activa)`
                                  : isStagedSlot
                                  ? `Plaza ${slotIdx + 1}: Pre-asignada (Por confirmar)`
                                  : `Plaza ${slotIdx + 1}: Disponible`
                              }
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Contenido de la columna derecha */}
                    <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                      {/* Indicador de zona drop mientras arrastra */}
                      {isRightDropActive && (
                        <div
                          className={`rounded-xl border-2 border-dashed p-3 text-center text-xs font-extrabold ${
                            isProjectedFull
                              ? 'border-red-500 bg-red-50 text-red-800'
                              : 'border-emerald-500 bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {isProjectedFull
                            ? `⛔ Bloqueado (RN01): ${selectedCompany?.businessName} ya completó 3/3 practicantes`
                            : `Suelte aquí para asignar a ${selectedCompany?.businessName} (${totalProjectedCount + 1}/${MAX_PRACTICES_PER_COMPANY})`}
                        </div>
                      )}

                      {/* 1. Practicantes ya asignados y activos en la empresa */}
                      {selectedCompany && selectedCompany.assignedInterns.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500 px-1 flex items-center gap-1">
                            <Lock className="w-3 h-3 text-red-700" />
                            Practicantes Activos en la Empresa ({selectedCompany.assignedInterns.length})
                          </p>
                          {selectedCompany.assignedInterns.map((intern, index) => (
                            <div
                              key={intern.practiceId}
                              className="rounded-xl border border-slate-200 bg-slate-50 p-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-red-700 text-white">
                                      #{index + 1}
                                    </span>
                                    <p className="text-xs font-extrabold text-slate-900 truncate">
                                      {intern.name}
                                    </p>
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    Cód: {intern.studentCode || 'N/A'} • Prom:{' '}
                                    {intern.academicAverage !== null
                                      ? intern.academicAverage.toFixed(2)
                                      : 'N/A'}
                                  </p>
                                </div>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200 text-[10px] font-bold shrink-0">
                                  <Lock className="w-2.5 h-2.5" />
                                  Activo ({intern.currentStatus.replace(/_/g, ' ')})
                                </span>
                              </div>

                              {(intern.technicalSkills.length > 0 || intern.softSkills.length > 0) && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {intern.technicalSkills.slice(0, 4).map((s) => (
                                    <span
                                      key={s}
                                      className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-semibold"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                  {intern.softSkills.slice(0, 3).map((s) => (
                                    <span
                                      key={s}
                                      className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* 2. Candidatos pre-asignados en esta sesión (Por Confirmar) */}
                      {stagedCandidates.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-700 px-1 flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            Seleccionados para Confirmación Grupal ({stagedCandidates.length})
                          </p>
                          {stagedCandidates.map((cand, idx) => {
                            const isSelected = selectedRightId === cand.studentId;
                            const slotNumber = persistedOccupiedCount + idx + 1;
                            return (
                              <div
                                key={cand.studentId}
                                draggable
                                onDragStart={(e) => handleDragStart(e, cand.studentId, 'RIGHT')}
                                onDragEnd={handleDragEnd}
                                onClick={() => setSelectedRightId(cand.studentId)}
                                className={`rounded-xl border-2 p-3 cursor-grab active:cursor-grabbing transition-all animate-fadeIn ${
                                  isSelected
                                    ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-200 shadow-sm'
                                    : 'bg-emerald-50/40 border-emerald-300 hover:border-emerald-500'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start gap-2 min-w-0">
                                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-700 text-white shrink-0 mt-0.5">
                                      Cupo #{slotNumber}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                                        {cand.name}
                                      </p>
                                      <p className="text-[11px] text-slate-600">
                                        Cód: {cand.studentCode || 'N/A'} • Prom:{' '}
                                        <strong>
                                          {cand.academicAverage !== null
                                            ? cand.academicAverage.toFixed(2)
                                            : 'N/A'}
                                        </strong>
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {!cand.isProfileComplete && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                        Perfil por completar
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setStagedStudentIds((prev) =>
                                          prev.filter((id) => id !== cand.studentId)
                                        );
                                        if (selectedRightId === cand.studentId) {
                                          setSelectedRightId(null);
                                        }
                                      }}
                                      title="Quitar de la cola"
                                      className="p-1 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                <div className="mt-2 flex flex-wrap gap-1">
                                  {cand.technicalSkills.map((s) => (
                                    <span
                                      key={s}
                                      className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200 text-[10px] font-bold"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                  {cand.softSkills.map((s) => (
                                    <span
                                      key={s}
                                      className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-200 text-[10px] font-bold"
                                    >
                                      {s}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Estado vacío cuando la empresa tiene 0 asignados y 0 en cola */}
                      {(!selectedCompany ||
                        (selectedCompany.assignedInterns.length === 0 &&
                          stagedCandidates.length === 0)) && (
                        <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center px-6 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
                          <Building2 className="w-10 h-10 text-slate-300 mb-2" />
                          <p className="text-sm font-bold text-slate-700">
                            Arrastre o asigne hasta {MAX_PRACTICES_PER_COMPANY} practicantes
                          </p>
                          <p className="text-xs text-slate-500 mt-1 max-w-xs">
                            Arrastre las tarjetas desde la columna izquierda o utilice los botones
                            centrales para postular estudiantes a{' '}
                            <strong>{selectedCompany?.businessName || 'la empresa seleccionada'}</strong>.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* ------------------------------------------------------------- */}
                {/* CONTROLES DE PRIORIDAD / ORDEN (Igual a referencia UFPS)      */}
                {/* ------------------------------------------------------------- */}
                <div className="flex xl:flex-col items-center justify-center gap-2 py-2">
                  <button
                    type="button"
                    onClick={() => moveSelectedRightOrder('FIRST')}
                    disabled={!selectedRightId || stagedStudentIds.length < 2}
                    title="Mover prioridad al primer lugar"
                    className="w-full px-2.5 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 border border-red-300 text-red-950 text-[11px] font-extrabold shadow-sm flex items-center justify-center gap-1 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronsUp className="w-3.5 h-3.5 text-red-700" />
                    <span>Primero</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => moveSelectedRightOrder('UP')}
                    disabled={!selectedRightId || stagedStudentIds.length < 2}
                    title="Subir una posición"
                    className="w-full px-2.5 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 border border-red-300 text-red-950 text-[11px] font-extrabold shadow-sm flex items-center justify-center gap-1 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronUp className="w-3.5 h-3.5 text-red-700" />
                    <span>Arriba</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => moveSelectedRightOrder('DOWN')}
                    disabled={!selectedRightId || stagedStudentIds.length < 2}
                    title="Bajar una posición"
                    className="w-full px-2.5 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 border border-red-300 text-red-950 text-[11px] font-extrabold shadow-sm flex items-center justify-center gap-1 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronDown className="w-3.5 h-3.5 text-red-700" />
                    <span>Abajo</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => moveSelectedRightOrder('LAST')}
                    disabled={!selectedRightId || stagedStudentIds.length < 2}
                    title="Mover prioridad al último lugar"
                    className="w-full px-2.5 py-2 rounded-lg bg-gradient-to-b from-rose-50 to-red-100 hover:from-red-100 hover:to-red-200 border border-red-300 text-red-950 text-[11px] font-extrabold shadow-sm flex items-center justify-center gap-1 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <ChevronsDown className="w-3.5 h-3.5 text-red-700" />
                    <span>Último</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ===================================================================== */}
          {/* PIE DE ACCIÓN ATÓMICA (Confirmar Asignación Grupal / Restaurar)       */}
          {/* ===================================================================== */}
          <div className="bg-slate-50 border-t border-slate-200 px-5 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="w-full md:max-w-md">
              <input
                type="text"
                value={assignmentNotes}
                onChange={(e) => setAssignmentNotes(e.target.value)}
                placeholder="Observación de Comité de Prácticas (opcional)..."
                className="w-full bg-white border border-slate-300 focus:border-red-600 focus:ring-2 focus:ring-red-100 rounded-lg px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleConfirmBulkAssignment}
                disabled={
                  isSubmitting ||
                  !selectedCompany ||
                  stagedCandidates.length === 0 ||
                  totalProjectedCount > MAX_PRACTICES_PER_COMPANY
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 active:bg-red-900 text-white text-xs sm:text-sm font-extrabold shadow-md shadow-red-700/20 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Formalizando Asignación...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Confirmar Asignación Grupal
                      {stagedCandidates.length > 0 ? ` (${stagedCandidates.length})` : ''}
                    </span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleRestoreOptions}
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs sm:text-sm font-bold shadow-sm transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restaurar Opciones</span>
              </button>
            </div>
          </div>
        </section>

        {/* Leyenda de Reglas de Negocio HU22 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-start gap-2.5 shadow-sm">
            <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-slate-900">RN01 • Cupo Estricto (Máx. 3)</p>
              <p className="text-slate-600 mt-0.5">
                Ninguna empresa receptora puede superar 3 practicantes activos simultáneos en el mismo periodo académico.
              </p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-start gap-2.5 shadow-sm">
            <UserCheck className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-slate-900">RN02 • Estudiante Elegible Único</p>
              <p className="text-slate-600 mt-0.5">
                Cada estudiante solo puede figurar asignado activamente a una única empresa durante el periodo lectivo.
              </p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex items-start gap-2.5 shadow-sm">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-slate-900">RN03 • Completitud de Perfiles</p>
              <p className="text-slate-600 mt-0.5">
                Los perfiles sin habilidades técnicas o humanas parametrizadas se señalan con &quot;Perfil por completar&quot;.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
