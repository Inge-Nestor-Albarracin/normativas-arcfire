import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Upload, Download, CheckCircle2, Clock, Calendar, Star, FileDown } from 'lucide-react';
import { toast } from 'sonner';
import EvaluationFormDialog from '@/components/evaluation/EvaluationFormDialog';
import { calculateScore, getScoreLevel } from '@/components/evaluation/evaluationSchema';
import { generateEvaluationPDF } from '@/components/evaluation/EvaluationPdfExport';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Evaluation() {
  const [user, setUser] = useState(null);
  const [viewingEvaluation, setViewingEvaluation] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(setUser);
  }, []);

  const isEmployee = user?.department === 'administrativo' || user?.department === 'operativo';
  const isManager = user?.department === 'jefe_directo';

  const { data: myEvaluations = [] } = useQuery({
    queryKey: ['myEvaluations', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ employee_email: user?.email }, '-created_date'),
    enabled: !!user && isEmployee
  });

  const { data: teamEvaluations = [] } = useQuery({
    queryKey: ['teamEvaluations', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ manager_email: user?.email }, '-created_date'),
    enabled: !!user && isManager
  });

  const submitSelfEvaluationMutation = useMutation({
    mutationFn: async ({ evaluationId, scores, notes, scorePct }) => {
      await base44.entities.Evaluation.update(evaluationId, {
        self_evaluation_scores: scores,
        self_evaluation_notes: notes,
        self_evaluation_date: new Date().toISOString(),
        self_score_pct: scorePct,
        status: 'autoevaluada'
      });
      const evalData = myEvaluations.find(e => e.id === evaluationId);
      if (evalData?.manager_email) {
        await base44.integrations.Core.SendEmail({
          to: evalData.manager_email,
          subject: `Autoevaluación completada - ${user.full_name} - ${evalData.month}`,
          body: `Hola ${evalData.manager_name},\n\n${user.full_name} ha completado su autoevaluación del mes ${evalData.month} con un puntaje del ${scorePct}%.\n\nPor favor ingresa al sistema para completar la evaluación.\n\nSaludos,\nSistema ARCFIRE`
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['myEvaluations']);
      toast.success('Autoevaluación enviada exitosamente');
      setViewingEvaluation(null);
    }
  });

  const submitManagerEvaluationMutation = useMutation({
    mutationFn: async ({ evaluationId, scores, notes, scorePct }) => {
      await base44.entities.Evaluation.update(evaluationId, {
        manager_evaluation_scores: scores,
        manager_feedback: notes,
        manager_evaluation_date: new Date().toISOString(),
        manager_score_pct: scorePct,
        status: 'verificada'
      });
      const evalData = teamEvaluations.find(e => e.id === evaluationId);
      // Notificar al empleado que su evaluación fue completada
      if (evalData?.employee_email) {
        await base44.integrations.Core.SendEmail({
          to: evalData.employee_email,
          subject: `Evaluación completada - ${evalData.month}`,
          body: `Hola ${evalData.employee_name},\n\nTu evaluación de desempeño del mes ${evalData.month} ha sido completada por tu jefe directo.\nResultado final: ${scorePct}%\n\nIngresa al sistema para ver los detalles.\n\nSaludos,\nSistema ARCFIRE`
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['teamEvaluations']);
      toast.success('Evaluación completada y enviada a RRHH');
      setViewingEvaluation(null);
    }
  });

  const statusConfig = {
    subida: { color: 'bg-blue-100 text-blue-700', icon: Upload, label: 'Pendiente autoevaluación' },
    autoevaluada: { color: 'bg-amber-100 text-amber-700', icon: Clock, label: 'Pendiente jefe' },
    verificada: { color: 'bg-green-100 text-green-700', icon: CheckCircle2, label: 'Completada' }
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            {isManager ? 'Evaluaciones de Mi Equipo' : 'Mis Evaluaciones'}
          </h1>
          <p className="text-slate-600 mt-1">
            {isManager ? 'Revisar y completar evaluaciones de desempeño' : 'Gestiona tus autoevaluaciones de desempeño'}
          </p>
        </div>

        {/* Vista Empleado */}
        {isEmployee && (
          <div className="grid gap-4">
            {myEvaluations.map((evaluation) => {
              const status = statusConfig[evaluation.status];
              const StatusIcon = status.icon;
              const selfPct = evaluation.self_score_pct;
              const managerPct = evaluation.manager_score_pct;
              const displayPct = managerPct ?? selfPct;
              const level = displayPct ? getScoreLevel(displayPct) : null;

              return (
                <Card key={evaluation.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                  <CardContent className="py-4 px-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          <span className="font-semibold">{evaluation.month}</span>
                          <Badge className={status.color}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {status.label}
                          </Badge>
                          {displayPct && level && (
                            <Badge className={`${level.bg} ${level.color} border text-xs`}>
                              <Star className="w-3 h-3 mr-1" />{displayPct}% — {level.label}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-slate-500">Jefe: {evaluation.manager_name || 'No asignado'}</p>
                        {evaluation.manager_feedback && evaluation.status === 'verificada' && (
                          <p className="text-xs text-slate-500 mt-1 italic">"{evaluation.manager_feedback.substring(0, 80)}..."</p>
                        )}
                      </div>
                      <div className="flex gap-2 shrink-0">
                        {evaluation.status === 'subida' && (
                          <Button size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => setViewingEvaluation(evaluation)}>
                            <Upload className="w-4 h-4 mr-1" />Iniciar autoevaluación
                          </Button>
                        )}
                        {(evaluation.status === 'autoevaluada' || evaluation.status === 'verificada') && (
                          <Button size="sm" variant="outline" onClick={() => setViewingEvaluation(evaluation)}>
                            Ver evaluación
                          </Button>
                        )}
                        {evaluation.status === 'verificada' && (
                          <Button size="sm" variant="outline" onClick={() => generateEvaluationPDF(evaluation)}>
                            <FileDown className="w-4 h-4 mr-1" />PDF
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
            {myEvaluations.length === 0 && (
              <Card className="border-0 shadow-sm">
                <CardContent className="py-12 text-center text-slate-500">No hay evaluaciones asignadas</CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Vista Jefe Directo */}
        {isManager && (
          <Card className="border-0 shadow-sm">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Empleado</TableHead>
                    <TableHead>Mes</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Autoevaluación</TableHead>
                    <TableHead>Resultado Final</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamEvaluations.map((evaluation) => {
                    const status = statusConfig[evaluation.status];
                    const StatusIcon = status.icon;
                    const managerPct = evaluation.manager_score_pct;
                    const level = managerPct ? getScoreLevel(managerPct) : null;
                    return (
                      <TableRow key={evaluation.id}>
                        <TableCell>
                          <p className="font-medium">{evaluation.employee_name}</p>
                          <p className="text-xs text-slate-500">{evaluation.position}</p>
                        </TableCell>
                        <TableCell>{evaluation.month}</TableCell>
                        <TableCell>
                          <Badge className={status.color}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {evaluation.self_score_pct
                            ? <span className="font-semibold text-slate-700">{evaluation.self_score_pct}%</span>
                            : <span className="text-slate-400">—</span>}
                        </TableCell>
                        <TableCell>
                          {managerPct && level
                            ? <span className={`font-semibold ${level.color}`}>{managerPct}%</span>
                            : <span className="text-slate-400">—</span>}
                        </TableCell>
                        <TableCell className="text-right">
                          {evaluation.status === 'autoevaluada' && (
                            <Button size="sm" className="bg-red-600 hover:bg-red-700" onClick={() => setViewingEvaluation(evaluation)}>
                              Evaluar
                            </Button>
                          )}
                          {evaluation.status === 'verificada' && (
                            <div className="flex gap-2">
                              <Button size="sm" variant="outline" onClick={() => setViewingEvaluation(evaluation)}>
                                Ver resultado
                              </Button>
                              <Button size="sm" variant="outline" onClick={() => generateEvaluationPDF(evaluation)}>
                                <FileDown className="w-4 h-4 mr-1" />PDF
                              </Button>
                            </div>
                          )}
                          {evaluation.status === 'subida' && (
                            <span className="text-xs text-slate-400">Esperando autoevaluación</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {teamEvaluations.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-slate-500">
                        No hay evaluaciones pendientes
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Dialog de formulario */}
        {viewingEvaluation && (
          <EvaluationFormDialog
            open={!!viewingEvaluation}
            onClose={() => setViewingEvaluation(null)}
            evaluation={viewingEvaluation}
            isManager={isManager}
            isSubmitting={submitSelfEvaluationMutation.isPending || submitManagerEvaluationMutation.isPending}
            onSubmit={({ scores, notes, scorePct }) => {
              if (isManager) {
                submitManagerEvaluationMutation.mutate({ evaluationId: viewingEvaluation.id, scores, notes, scorePct });
              } else {
                submitSelfEvaluationMutation.mutate({ evaluationId: viewingEvaluation.id, scores, notes, scorePct });
              }
            }}
          />
        )}
      </div>
    </div>
  );
}