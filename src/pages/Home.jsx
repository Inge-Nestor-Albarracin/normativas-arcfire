import React, { useState, useEffect } from 'react';
import { departmentLabel } from '@/lib/departments';
import { base44 } from '@/api/base44Client';
import { fetchCompanyTrainings } from '@/api/companyContent';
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
  Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import TrainingCard from '@/components/training/TrainingCard';
import StatsCard from '@/components/dashboard/StatsCard';

export default function Home() {
  const [user, setUser] = useState(null);
  
  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      
      // Redirigir a AdminDashboard si es RRHH (admin)
      if (currentUser?.role === 'admin') {
        window.location.href = createPageUrl('AdminDashboard');
        return;
      }
      
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: trainings = [], isLoading: loadingTrainings } = useQuery({
    // Filtradas en el servidor por empresa y público objetivo.
    queryKey: ['company-trainings', user?.email],
    queryFn: fetchCompanyTrainings,
    enabled: !!user
  });

  const { data: progress = [] } = useQuery({
    queryKey: ['progress', user?.email],
    queryFn: () => base44.entities.UserProgress.filter({ user_email: user?.email }),
    enabled: !!user?.email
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
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F2F2F7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-[34px] font-bold text-slate-900 tracking-tight">
                ¡Hola, {user.full_name?.split(' ')[0]}! 👋
              </h1>
              <p className="text-slate-500 mt-1 text-[15px]">
                Continúa con tu programa de capacitación
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">Departamento:</span>
              <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium capitalize">
                {departmentLabel(user.department)}
              </span>
            </div>
          </div>
        </div>

        {/* Progress Overview */}
        <Card className="mb-8 border-0 shadow-sm bg-gradient-to-r from-red-600 to-red-700 text-white overflow-hidden rounded-2xl">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-5 h-5 text-yellow-300" />
                  <span className="text-blue-100 text-sm font-medium">Tu progreso general</span>
                </div>
                <div className="flex items-end gap-3 mb-4">
                  <span className="text-5xl font-bold">{completionPercentage}%</span>
                  <span className="text-blue-200 mb-1">completado</span>
                </div>
                <Progress value={completionPercentage} className="h-3 bg-white/20" />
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
                  <Button className="bg-white text-red-600 hover:bg-red-50 shadow-lg">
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
            color="slate"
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
            color="red"
          />
        </div>

        {/* Trainings Tabs */}
        <Tabs defaultValue="pending" className="space-y-6">
          <TabsList className="bg-white border border-slate-200 p-1 rounded-xl">
            <TabsTrigger value="pending" className="rounded-lg data-[state=active]:bg-slate-900 data-[state=active]:text-white">
              Pendientes ({pendingTrainings.length})
            </TabsTrigger>
            <TabsTrigger value="completed" className="rounded-lg data-[state=active]:bg-slate-900 data-[state=active]:text-white">
              Completados ({completedTrainings.length})
            </TabsTrigger>
            <TabsTrigger value="all" className="rounded-lg data-[state=active]:bg-slate-900 data-[state=active]:text-white">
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