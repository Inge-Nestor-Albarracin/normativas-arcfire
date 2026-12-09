import React from 'react';
import { departmentLabel } from '@/lib/departments';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, Clock, AlertCircle, Mail, User } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function UserProgressTable({ 
  users, 
  trainings, 
  progressData,
  onSendReminder,
  isLoading,
  isError
}) {
  const getUserStats = (userEmail) => {
    const userProgress = progressData.filter(p => p.user_email === userEmail);
    const totalTrainings = trainings.length;
    const completedTrainings = userProgress.filter(p => p.fully_completed).length;
    const inProgressTrainings = userProgress.filter(p => p.video_progress > 0 && !p.fully_completed).length;
    
    return {
      completed: completedTrainings,
      inProgress: inProgressTrainings,
      pending: totalTrainings - completedTrainings - inProgressTrainings,
      percentage: totalTrainings > 0 ? Math.round((completedTrainings / totalTrainings) * 100) : 0
    };
  };

  const getStatusBadge = (stats) => {
    const percentage = stats.percentage;
    if (percentage === 100) {
      return <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">Completo</Badge>;
    }
    if (percentage >= 50) {
      return <Badge className="bg-blue-100 text-blue-700 border-blue-200">En progreso</Badge>;
    }
    if (percentage > 0) {
      return <Badge className="bg-amber-100 text-amber-700 border-amber-200">Iniciado</Badge>;
    }
    return <Badge className="bg-red-100 text-red-700 border-red-200">Sin iniciar</Badge>;
  };

  return (
    <div className="rounded-xl border border-slate-200 overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-slate-50">
            <TableHead className="font-semibold">Persona</TableHead>
            <TableHead className="font-semibold">Departamento</TableHead>
            <TableHead className="font-semibold">Progreso</TableHead>
            <TableHead className="font-semibold text-center">Completados</TableHead>
            <TableHead className="font-semibold text-center">Pendientes</TableHead>
            <TableHead className="font-semibold">Estado</TableHead>
            <TableHead className="font-semibold text-right">Acciones</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading && (
            <TableRow>
              <TableCell colSpan={7} className="text-center py-12 text-slate-400">
                <div className="flex flex-col items-center gap-2">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-slate-300" />
                  <span className="text-sm">Cargando personas...</span>
                </div>
              </TableCell>
            </TableRow>
          )}
          {isError && !isLoading && (
            <TableRow>
              <TableCell colSpan={7} className="text-center py-12">
                <div className="flex flex-col items-center gap-2 text-red-500">
                  <AlertCircle className="w-8 h-8" />
                  <span className="text-sm">Error al cargar las personas. Intenta recargar la página.</span>
                </div>
              </TableCell>
            </TableRow>
          )}
          {!isLoading && !isError && users.length === 0 && (
            <TableRow>
              <TableCell colSpan={7} className="text-center py-12 text-slate-400">
                <div className="flex flex-col items-center gap-2">
                  <User className="w-8 h-8 text-slate-300" />
                  <span className="text-sm">No se encontraron personas.</span>
                </div>
              </TableCell>
            </TableRow>
          )}
          {!isLoading && !isError && users.map((user) => {
            const stats = getUserStats(user.email);
            
            return (
              <TableRow key={user.id} className="hover:bg-slate-50/50">
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center">
                      <User className="w-4 h-4 text-slate-500" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{user.full_name}</p>
                      <p className="text-xs text-slate-500">{user.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <Badge variant="outline" className="capitalize">
                    {departmentLabel(user.department)}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Progress value={stats.percentage} className="w-24 h-2" />
                    <span className="text-sm font-medium text-slate-600">{stats.percentage}%</span>
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    {stats.completed}
                  </span>
                </TableCell>
                <TableCell className="text-center">
                  <span className={cn(
                    "inline-flex items-center gap-1 font-medium",
                    stats.pending > 0 ? "text-red-600" : "text-slate-400"
                  )}>
                    <AlertCircle className="w-4 h-4" />
                    {stats.pending}
                  </span>
                </TableCell>
                <TableCell>
                  {getStatusBadge(stats)}
                </TableCell>
                <TableCell className="text-right">
                  {stats.percentage < 100 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSendReminder?.(user)}
                      className="text-slate-600 hover:text-blue-600"
                    >
                      <Mail className="w-4 h-4 mr-1" />
                      Recordar
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}