import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Users, 
  GraduationCap, 
  CheckCircle2, 
  AlertCircle,
  Search,
  Download,
  Mail,
  Filter,
  TrendingUp,
  BarChart3
} from 'lucide-react';
import { toast } from 'sonner';
import StatsCard from '@/components/dashboard/StatsCard';
import UserProgressTable from '@/components/dashboard/UserProgressTable';

export default function AdminDashboard() {
  const [user, setUser] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const queryClient = useQueryClient();

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: users = [], isLoading: usersLoading, isError: usersError } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
    enabled: !!user,
  });

  const { data: trainings = [] } = useQuery({
    queryKey: ['trainings'],
    queryFn: () => base44.entities.Training.filter({ is_active: true }),
    enabled: !!user,
  });

  const { data: progressData = [] } = useQuery({
    queryKey: ['allProgress'],
    queryFn: () => base44.entities.UserProgress.list(),
    enabled: !!user,
  });

  const sendReminderMutation = useMutation({
    mutationFn: async (targetUser) => {
      await base44.integrations.Core.SendEmail({
        to: targetUser.email,
        subject: 'Recordatorio: Capacitaciones pendientes - ARCFIRE',
        body: `
Hola, ¿cómo estás?

Solo te quería recordar por favor que tienes unas capacitaciones pendientes por hacer, y este es un recordatorio para que por favor las termines, porque es importante.

Quiero que tengas en cuenta que todos tus emails se van juntando y se van llenando, entonces para que lo tengas pendiente. Porque cuando te mande tres emails o cuatro emails y tú sigas en el mismo proceso, te voy a llamar la atención por favor, y todo va a quedar registrado.

Saludos,
Carolina
ARCFIRE - Recursos Humanos
        `
      });
      
      await base44.entities.Notification.create({
        user_email: targetUser.email,
        user_name: targetUser.full_name,
        type: 'reminder',
        message: 'Recordatorio de capacitaciones pendientes enviado',
        sent: true,
        sent_date: new Date().toISOString()
      });
    },
    onSuccess: () => {
      toast.success('Recordatorio enviado exitosamente');
    },
    onError: () => {
      toast.error('Error al enviar recordatorio');
    }
  });

  // Filtrar usuarios
  const filteredUsers = users.filter(u => {
    const matchesSearch = u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         u.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDepartment = departmentFilter === 'all' || u.department === departmentFilter;
    return matchesSearch && matchesDepartment;
  });

  // Calcular estadísticas
  const totalUsers = users.length;
  const totalTrainings = trainings.length;
  
  const usersWithFullCompletion = users.filter(u => {
    const userProgress = progressData.filter(p => p.user_email === u.email);
    const completed = userProgress.filter(p => p.fully_completed).length;
    return completed === totalTrainings && totalTrainings > 0;
  }).length;

  const totalCompletions = progressData.filter(p => p.fully_completed).length;
  const expectedCompletions = totalUsers * totalTrainings;
  const globalCompletionRate = expectedCompletions > 0 
    ? Math.round((totalCompletions / expectedCompletions) * 100) 
    : 0;

  const pendingCompletions = expectedCompletions - totalCompletions;

  // Exportar reporte
  const handleExportReport = () => {
    const reportData = users.map(u => {
      const userProgress = progressData.filter(p => p.user_email === u.email);
      const completed = userProgress.filter(p => p.fully_completed).length;
      
      return {
        nombre: u.full_name,
        email: u.email,
        departamento: u.department || 'Sin asignar',
        capacitaciones_completadas: completed,
        capacitaciones_totales: totalTrainings,
        porcentaje: totalTrainings > 0 ? Math.round((completed / totalTrainings) * 100) : 0
      };
    });

    const csv = [
      Object.keys(reportData[0] || {}).join(','),
      ...reportData.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `reporte_capacitaciones_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-800"></div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Acceso restringido</h2>
            <p className="text-slate-500">Solo los administradores pueden acceder a esta sección.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Panel de Control RRHH</h1>
            <p className="text-slate-600 mt-1">Gestión y seguimiento de capacitaciones corporativas</p>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={handleExportReport} variant="outline" className="gap-2">
              <Download className="w-4 h-4" />
              Exportar reporte
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatsCard
          title="Personas"
          value={totalUsers}
          icon={Users}
          color="blue"
          />
          <StatsCard
            title="Capacitaciones"
            value={totalTrainings}
            icon={GraduationCap}
            color="purple"
          />
          <StatsCard
            title="Cumplimiento total"
            value={usersWithFullCompletion}
            subtitle={`de ${totalUsers} personas`}
            icon={CheckCircle2}
            color="emerald"
          />
          <StatsCard
            title="Completitud global"
            value={`${globalCompletionRate}%`}
            icon={TrendingUp}
            color="amber"
          />
        </div>

        {/* Main Content */}
        <Tabs defaultValue="users" className="space-y-6">
          <TabsList className="bg-white border border-slate-200 p-1 rounded-xl">
            <TabsTrigger value="users" className="rounded-lg">
              <Users className="w-4 h-4 mr-2" />
              Seguimiento por persona
            </TabsTrigger>
            <TabsTrigger value="trainings" className="rounded-lg">
              <GraduationCap className="w-4 h-4 mr-2" />
              Por capacitación
            </TabsTrigger>
            <TabsTrigger value="compliance" className="rounded-lg">
              <BarChart3 className="w-4 h-4 mr-2" />
              Cumplimiento ISO
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            {/* Filters */}
            <Card className="border-0 shadow-sm mb-6">
              <CardContent className="py-4">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      placeholder="Buscar por nombre o email..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                    <SelectTrigger className="w-full md:w-48">
                      <Filter className="w-4 h-4 mr-2" />
                      <SelectValue placeholder="Departamento" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="administrativo">Administrativo</SelectItem>
                      <SelectItem value="operativo">Operativo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <UserProgressTable
              users={filteredUsers}
              trainings={trainings}
              progressData={progressData}
              onSendReminder={(user) => sendReminderMutation.mutate(user)}
              isLoading={usersLoading}
              isError={usersError}
            />
          </TabsContent>

          <TabsContent value="trainings">
            <div className="grid gap-4">
              {trainings.map(training => {
                const trainingProgress = progressData.filter(p => p.training_id === training.id);
                const completed = trainingProgress.filter(p => p.fully_completed).length;
                const percentage = totalUsers > 0 ? Math.round((completed / totalUsers) * 100) : 0;

                return (
                  <Card key={training.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                    <CardContent className="py-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <h3 className="font-semibold text-slate-900">{training.title}</h3>
                          <p className="text-sm text-slate-500 capitalize">
                            {training.target_audience} • {training.category}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-2xl font-bold text-slate-900">{percentage}%</p>
                          <p className="text-sm text-slate-500">{completed}/{totalUsers} completados</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="compliance">
            <Card className="border-0 shadow-lg">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  Resumen de cumplimiento ISO 9001
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                      <p className="text-sm text-emerald-600 font-medium">Personas al día</p>
                      <p className="text-3xl font-bold text-emerald-700">{usersWithFullCompletion}</p>
                      <p className="text-sm text-emerald-600">{totalUsers > 0 ? Math.round((usersWithFullCompletion/totalUsers)*100) : 0}% del total</p>
                    </div>
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                      <p className="text-sm text-amber-600 font-medium">En progreso</p>
                      <p className="text-3xl font-bold text-amber-700">
                        {users.filter(u => {
                          const userProgress = progressData.filter(p => p.user_email === u.email);
                          const completed = userProgress.filter(p => p.fully_completed).length;
                          return completed > 0 && completed < totalTrainings;
                        }).length}
                      </p>
                      <p className="text-sm text-amber-600">Capacitaciones parciales</p>
                    </div>
                    <div className="p-4 rounded-xl bg-red-50 border border-red-200">
                      <p className="text-sm text-red-600 font-medium">Sin iniciar</p>
                      <p className="text-3xl font-bold text-red-700">
                        {users.filter(u => {
                          const userProgress = progressData.filter(p => p.user_email === u.email);
                          return userProgress.filter(p => p.fully_completed).length === 0;
                        }).length}
                      </p>
                      <p className="text-sm text-red-600">Requieren atención</p>
                    </div>
                  </div>

                  <div className="border-t pt-6">
                    <h4 className="font-semibold mb-4">Evidencias para auditoría</h4>
                    <p className="text-sm text-slate-600 mb-4">
                      Todas las evidencias de cumplimiento se registran automáticamente con fecha, hora y usuario.
                    </p>
                    <Button onClick={handleExportReport} className="gap-2">
                      <Download className="w-4 h-4" />
                      Descargar reporte completo
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}