import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  GraduationCap, 
  PlayCircle, 
  CheckCircle2, 
  Clock, 
  Trophy,
  ChevronRight,
  Sparkles,
  Users,
  TrendingUp,
  BarChart3
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import TrainingCard from '@/components/training/TrainingCard';
import StatsCard from '@/components/dashboard/StatsCard';
import UserProgressTable from '@/components/dashboard/UserProgressTable';

export default function Home() {
  const [user, setUser] = useState(null);
  
  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const isRRHH = user?.role === 'admin';

  const { data: trainings = [], isLoading: loadingTrainings } = useQuery({
    queryKey: ['trainings', user?.department],
    queryFn: () => isRRHH 
      ? base44.entities.Training.filter({ is_active: true })
      : base44.entities.Training.filter({
          is_active: true,
          $or: [
            { target_audience: user?.department },
            { target_audience: 'todos' }
          ]
        }),
    enabled: !!user
  });

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
    enabled: isRRHH
  });

  const { data: allProgress = [] } = useQuery({
    queryKey: ['allProgress'],
    queryFn: () => base44.entities.UserProgress.list(),
    enabled: isRRHH
  });

  const { data: progress = [] } = useQuery({
    queryKey: ['progress', user?.email],
    queryFn: () => base44.entities.UserProgress.filter({ user_email: user?.email }),
    enabled: !!user?.email && !isRRHH
  });

  const getProgressForTraining = (trainingId) => {
    return progress.find(p => p.training_id === trainingId);
  };

  const stats = {
    total: trainings.length,
    completed: progress.filter(p => p.fully_completed).length,
    inProgress: progress.filter(p => p.video_progress > 0 && !p.fully_completed).length,
    pending: trainings.length - progress.filter(p => p.fully_completed).length - progress.filter(p => p.video_progress > 0 && !p.fully_completed).length
  };

  const completionPercentage = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  const pendingTrainings = trainings.filter(t => {
    const p = getProgressForTraining(t.id);
    return !p?.fully_completed;
  });

  const completedTrainings = trainings.filter(t => {
    const p = getProgressForTraining(t.id);
    return p?.fully_completed;
  });

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-900"></div>
      </div>
    );
  }

  // Vista para RRHH (Admin)
  if (isRRHH) {
    const totalUsers = allUsers.length;
    const totalTrainings = trainings.length;
    const usersWithFullCompletion = allUsers.filter(u => {
      const userProgress = allProgress.filter(p => p.user_email === u.email);
      const completed = userProgress.filter(p => p.fully_completed).length;
      return completed === totalTrainings && totalTrainings > 0;
    }).length;
    const totalCompletions = allProgress.filter(p => p.fully_completed).length;
    const expectedCompletions = totalUsers * totalTrainings;
    const globalCompletionRate = expectedCompletions > 0 
      ? Math.round((totalCompletions / expectedCompletions) * 100) 
      : 0;

    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Panel de Recursos Humanos</h1>
            <p className="text-gray-600 mt-1">Gestión y seguimiento de capacitaciones del personal</p>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatsCard
              title="Empleados"
              value={totalUsers}
              icon={Users}
              color="slate"
            />
            <StatsCard
              title="Capacitaciones"
              value={totalTrainings}
              icon={GraduationCap}
              color="blue"
            />
            <StatsCard
              title="Cumplimiento"
              value={`${globalCompletionRate}%`}
              icon={TrendingUp}
              color="emerald"
            />
            <StatsCard
              title="Al día"
              value={usersWithFullCompletion}
              subtitle={`de ${totalUsers} empleados`}
              icon={CheckCircle2}
              color="blue"
            />
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            <Link to={createPageUrl('ManageTrainings')}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-1">Gestionar Capacitaciones</h3>
                      <p className="text-sm text-gray-600">Agregar, editar o eliminar videos y formularios</p>
                    </div>
                    <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
                      <GraduationCap className="w-6 h-6 text-blue-900" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link to={createPageUrl('Documents')}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-1">Documentación</h3>
                      <p className="text-sm text-gray-600">Subir y gestionar documentos RRHH</p>
                    </div>
                    <div className="w-12 h-12 rounded-lg bg-blue-100 flex items-center justify-center">
                      <BarChart3 className="w-6 h-6 text-blue-900" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Progress Table */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Progreso del Personal</CardTitle>
            </CardHeader>
            <CardContent>
              <UserProgressTable
                users={allUsers}
                trainings={trainings}
                progressData={allProgress}
                onSendReminder={async (targetUser) => {
                  await base44.integrations.Core.SendEmail({
                    to: targetUser.email,
                    subject: 'Recordatorio: Capacitaciones pendientes',
                    body: `Hola ${targetUser.full_name}, tienes capacitaciones pendientes por completar.`
                  });
                }}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Vista para Empleados
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                ¡Hola, {user.full_name?.split(' ')[0]}! 👋
              </h1>
              <p className="text-slate-500 mt-1">
                Continúa con tu programa de capacitación
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">Departamento:</span>
              <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium capitalize">
                {user.department || 'Sin asignar'}
              </span>
            </div>
          </div>
        </div>

        {/* Progress Overview */}
        <Card className="mb-8 shadow-md bg-blue-900 text-white overflow-hidden">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-5 h-5 text-yellow-400" />
                  <span className="text-blue-100 text-sm font-medium">Tu progreso general</span>
                </div>
                <div className="flex items-end gap-3 mb-4">
                  <span className="text-5xl font-bold">{completionPercentage}%</span>
                  <span className="text-blue-100 mb-1">completado</span>
                </div>
                <Progress value={completionPercentage} className="h-3 bg-blue-800" />
                <div className="flex items-center gap-6 mt-4 text-sm">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    {stats.completed} completados
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4 text-amber-300" />
                    {stats.inProgress} en progreso
                  </span>
                  <span className="flex items-center gap-1">
                    <PlayCircle className="w-4 h-4 text-red-300" />
                    {stats.pending} pendientes
                  </span>
                </div>
              </div>
              
              {completionPercentage === 100 ? (
                <div className="flex flex-col items-center text-center p-4 bg-white/10 rounded-2xl backdrop-blur">
                  <Sparkles className="w-12 h-12 text-yellow-300 mb-2" />
                  <p className="font-semibold">¡Felicidades!</p>
                  <p className="text-sm text-blue-200">Has completado todas las capacitaciones</p>
                </div>
              ) : pendingTrainings.length > 0 && (
                <Link to={createPageUrl(`TrainingDetail?id=${pendingTrainings[0].id}`)}>
                  <Button className="bg-white text-blue-900 hover:bg-blue-50 shadow-lg">
                    Continuar aprendiendo
                    <ChevronRight className="w-4 h-4 ml-1" />
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatsCard
            title="Total"
            value={stats.total}
            icon={GraduationCap}
            color="blue"
          />
          <StatsCard
            title="Completados"
            value={stats.completed}
            icon={CheckCircle2}
            color="emerald"
          />
          <StatsCard
            title="En Progreso"
            value={stats.inProgress}
            icon={Clock}
            color="amber"
          />
          <StatsCard
            title="Pendientes"
            value={stats.pending}
            icon={PlayCircle}
            color="slate"
          />
        </div>

        {/* Trainings Tabs */}
        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList className="bg-white border border-gray-200 p-1 rounded-lg">
            <TabsTrigger value="pending" className="rounded-md data-[state=active]:bg-blue-900 data-[state=active]:text-white">
              Pendientes ({pendingTrainings.length})
            </TabsTrigger>
            <TabsTrigger value="completed" className="rounded-md data-[state=active]:bg-blue-900 data-[state=active]:text-white">
              Completados ({completedTrainings.length})
            </TabsTrigger>
            <TabsTrigger value="all" className="rounded-md data-[state=active]:bg-blue-900 data-[state=active]:text-white">
              Todos ({trainings.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            {pendingTrainings.length === 0 ? (
              <Card className="border-dashed border-2 border-slate-200">
                <CardContent className="py-12 text-center">
                  <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    ¡No tienes capacitaciones pendientes!
                  </h3>
                  <p className="text-slate-500">
                    Has completado todas tus capacitaciones asignadas.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {pendingTrainings.map(training => (
                  <TrainingCard 
                    key={training.id} 
                    training={training}
                    progress={getProgressForTraining(training.id)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed">
            {completedTrainings.length === 0 ? (
              <Card className="border-dashed border-2 border-slate-200">
                <CardContent className="py-12 text-center">
                  <PlayCircle className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    Aún no has completado capacitaciones
                  </h3>
                  <p className="text-slate-500">
                    Comienza viendo los videos y completando las encuestas.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {completedTrainings.map(training => (
                  <TrainingCard 
                    key={training.id} 
                    training={training}
                    progress={getProgressForTraining(training.id)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="all">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {trainings.map(training => (
                <TrainingCard 
                  key={training.id} 
                  training={training}
                  progress={getProgressForTraining(training.id)}
                />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}