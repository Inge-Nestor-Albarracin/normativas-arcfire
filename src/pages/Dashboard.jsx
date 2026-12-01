import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Users,
  GraduationCap,
  CheckCircle2,
  Clock,
  FileText,
  FolderOpen,
  Receipt,
  UserCircle,
  Shield,
  Video,
  TrendingUp,
  AlertCircle,
  CalendarDays,
} from 'lucide-react';
import QuickAccessCard from '@/components/dashboard/QuickAccessCard';
import StatsCard from '@/components/dashboard/StatsCard';
import PersonOfMonthCard from '@/components/dashboard/PersonOfMonthCard';

export default function Dashboard() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const isAdmin = user?.role === 'admin';
  const isManager = user?.department === 'jefe_directo' && !isAdmin;

  // ---- Datos para ADMIN ----
  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
    enabled: !!user && isAdmin,
  });

  const { data: allTrainings = [] } = useQuery({
    queryKey: ['trainings-admin'],
    queryFn: () => base44.entities.Training.filter({ is_active: true }),
    enabled: !!user && isAdmin,
  });

  const { data: allProgress = [] } = useQuery({
    queryKey: ['allProgress-admin'],
    queryFn: () => base44.entities.UserProgress.list(),
    enabled: !!user && isAdmin,
  });

  const { data: allRequests = [] } = useQuery({
    queryKey: ['requests-admin'],
    queryFn: () => base44.entities.Request.filter({ status: 'pendiente' }),
    enabled: !!user && isAdmin,
  });

  const { data: allEvaluations = [] } = useQuery({
    queryKey: ['evaluations-admin'],
    queryFn: () => base44.entities.Evaluation.list(),
    enabled: !!user && isAdmin,
  });

  // ---- Datos para EMPLEADO ----
  const { data: myTrainings = [] } = useQuery({
    queryKey: ['trainings-emp', user?.department],
    queryFn: () => base44.entities.Training.filter({
      is_active: true,
      $or: [
        { target_audience: user?.department },
        { target_audience: 'todos' }
      ]
    }),
    enabled: !!user && !isAdmin,
  });

  const { data: myProgress = [] } = useQuery({
    queryKey: ['progress-emp', user?.email],
    queryFn: () => base44.entities.UserProgress.filter({ user_email: user?.email }),
    enabled: !!user?.email && !isAdmin,
  });

  const { data: myRequests = [] } = useQuery({
    queryKey: ['requests-emp', user?.email],
    queryFn: () => base44.entities.Request.filter({ employee_email: user?.email }),
    enabled: !!user?.email && !isAdmin,
  });

  const { data: myEvaluations = [] } = useQuery({
    queryKey: ['evaluations-emp', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ employee_email: user?.email }),
    enabled: !!user?.email && !isAdmin,
  });

  const { data: myProfile } = useQuery({
    queryKey: ['profile-emp', user?.email],
    queryFn: () => base44.entities.EmployeeProfile.filter({ user_email: user?.email }),
    enabled: !!user?.email && !isAdmin,
  });

  // ---- Datos para JEFE ----
  const { data: teamEvaluations = [] } = useQuery({
    queryKey: ['evaluations-manager', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ manager_email: user?.email }),
    enabled: !!user?.email && isManager,
  });

  const { data: teamRequests = [] } = useQuery({
    queryKey: ['requests-manager', user?.email],
    queryFn: () => base44.entities.Request.filter({ status: 'pendiente', manager_email: user?.email }),
    enabled: !!user && isManager,
  });

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
      </div>
    );
  }

  const firstName = user.full_name?.split(' ')[0] || '';

  // ---- Cálculos ADMIN ----
  const totalUsers = users.length;
  const totalTrainings = allTrainings.length;
  const totalCompletions = allProgress.filter(p => p.fully_completed).length;
  const expectedCompletions = totalUsers * totalTrainings;
  const globalCompletionRate = expectedCompletions > 0
    ? Math.round((totalCompletions / expectedCompletions) * 100)
    : 0;
  const pendingRequestsAdmin = allRequests.length;
  const pendingEvalsAdmin = allEvaluations.filter(e => e.status === 'subida' || e.status === 'autoevaluada').length;

  // ---- Cálculos EMPLEADO ----
  const myCompleted = myProgress.filter(p => p.fully_completed).length;
  const myPendingTrainings = myTrainings.length - myCompleted;
  const completionPct = myTrainings.length > 0 ? Math.round((myCompleted / myTrainings.length) * 100) : 0;
  const myPendingRequests = myRequests.filter(r => r.status === 'pendiente').length;
  const myLastEval = myEvaluations[0];
  const vacationDays = myProfile?.[0]?.vacation_days ?? 0;

  // ---- Cálculos JEFE ----
  const pendingTeamEvals = teamEvaluations.filter(e => e.status === 'autoevaluada').length;
  const pendingTeamRequests = teamRequests.length;

  const roleBadge = isAdmin
    ? { label: 'Administrador', variant: 'bg-purple-100 text-purple-700', icon: Shield }
    : isManager
      ? { label: 'Jefe directo', variant: 'bg-indigo-100 text-indigo-700', icon: Users }
      : { label: 'Persona', variant: 'bg-blue-100 text-blue-700', icon: UserCircle };

  const RoleIcon = roleBadge.icon;

  return (
    <div className="min-h-screen bg-[#F2F2F7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-[34px] font-bold text-slate-900 tracking-tight">
                ¡Hola, {firstName}! 👋
              </h1>
              <p className="text-slate-500 mt-1 text-[15px]">Tu panel de resumen con accesos rápidos</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${roleBadge.variant}`}>
                <RoleIcon className="w-4 h-4" />
                {roleBadge.label}
              </span>
              {user.department && !isAdmin && (
                <span className="px-3 py-1.5 bg-slate-100 text-slate-600 rounded-full text-sm font-medium capitalize">
                  {user.department}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ===== ADMIN ===== */}
        {isAdmin && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <StatsCard title="Personas" value={totalUsers} icon={Users} color="blue" />
              <StatsCard title="Capacitaciones" value={totalTrainings} icon={GraduationCap} color="purple" />
              <StatsCard title="Cumplimiento" value={`${globalCompletionRate}%`} icon={TrendingUp} color="emerald" />
              <StatsCard title="Solicitudes pendientes" value={pendingRequestsAdmin} icon={FileText} color="amber" />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-4">
              <QuickAccessCard title="Panel RRHH" description="Seguimiento de capacitaciones" icon={TrendingUp} page="AdminDashboard" color="blue" />
              <QuickAccessCard title="Evaluaciones" description={`${pendingEvalsAdmin} pendientes de revisar`} icon={FileText} page="AdminEvaluations" color="amber" badge={pendingEvalsAdmin || null} />
              <QuickAccessCard title="Capacitaciones" description="Gestionar contenido" icon={Video} page="ManageTrainings" color="purple" />
              <QuickAccessCard title="Personas" description="Gestión de usuarios" icon={Users} page="ManageUsers" color="emerald" />
              <QuickAccessCard title="Facturas" description="Procesar facturas" icon={Receipt} page="Facturas" color="rose" />
              <QuickAccessCard title="Documentos" description="Biblioteca SIG" icon={FolderOpen} page="Documents" color="indigo" />
              <QuickAccessCard title="Solicitudes" description={`${pendingRequestsAdmin} por aprobar`} icon={FileText} page="Requests" color="slate" badge={pendingRequestsAdmin || null} />
            </div>
          </>
        )}

        {/* ===== EMPLEADO ===== */}
        {!isAdmin && !isManager && (
          <>
            <div className="mb-8">
              <PersonOfMonthCard />
            </div>

            <Card className="mb-8 border-0 shadow-sm bg-gradient-to-r from-red-600 to-red-700 text-white overflow-hidden rounded-2xl">
              <CardContent className="p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <GraduationCap className="w-5 h-5 text-red-200" />
                      <span className="text-sm font-medium text-red-100">Tu progreso de capacitaciones</span>
                    </div>
                    <div className="flex items-end gap-2">
                      <span className="text-4xl font-bold">{completionPct}%</span>
                      <span className="text-red-200 mb-1">completado</span>
                    </div>
                  </div>
                  <div className="flex gap-6 text-sm">
                    <div>
                      <p className="text-2xl font-bold">{myCompleted}</p>
                      <p className="text-red-200">Completadas</p>
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{myPendingTrainings}</p>
                      <p className="text-red-200">Pendientes</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              <StatsCard title="Capacitaciones pendientes" value={myPendingTrainings} icon={Clock} color="red" />
              <StatsCard title="Completadas" value={myCompleted} icon={CheckCircle2} color="emerald" />
              <StatsCard title="Solicitudes activas" value={myPendingRequests} icon={FileText} color="amber" />
              <StatsCard title="Días de vacaciones" value={vacationDays} icon={CalendarDays} color="blue" />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-4">
              <QuickAccessCard title="Capacitaciones" description="Continúa tu programa" icon={Video} page="Home" color="red" badge={myPendingTrainings || null} />
              <QuickAccessCard title="Solicitudes" description="Permisos y novedades" icon={FileText} page="Requests" color="blue" badge={myPendingRequests || null} />
              <QuickAccessCard title="Documentos" description="Manuales y políticas" icon={FolderOpen} page="Documents" color="indigo" />
              <QuickAccessCard title="Evaluación" description={myLastEval ? `Última: ${myLastEval.month}` : 'Sin evaluaciones'} icon={FileText} page="Evaluation" color="amber" />
              <QuickAccessCard title="Facturas" description="Caja menor y gastos" icon={Receipt} page="Facturas" color="rose" />
              <QuickAccessCard title="Mi Perfil" description={`${vacationDays} días de vacaciones`} icon={UserCircle} page="EmployeeProfile" color="emerald" />
            </div>
          </>
        )}

        {/* ===== JEFE DIRECTO ===== */}
        {isManager && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
              <StatsCard title="Evaluaciones por revisar" value={pendingTeamEvals} icon={FileText} color="amber" />
              <StatsCard title="Solicitudes del equipo" value={pendingTeamRequests} icon={AlertCircle} color="red" />
              <StatsCard title="Equipo evaluado" value={teamEvaluations.filter(e => e.status === 'verificada').length} icon={CheckCircle2} color="emerald" />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
              <QuickAccessCard title="Evaluación" description={`${pendingTeamEvals} pendientes de revisar`} icon={FileText} page="Evaluation" color="amber" badge={pendingTeamEvals || null} />
              <QuickAccessCard title="Solicitudes" description="Revisar solicitudes" icon={FileText} page="Requests" color="blue" badge={pendingTeamRequests || null} />
              <QuickAccessCard title="Documentos" description="Manuales y políticas" icon={FolderOpen} page="Documents" color="indigo" />
            </div>
          </>
        )}
      </div>
    </div>
  );
}