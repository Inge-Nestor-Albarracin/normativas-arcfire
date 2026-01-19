import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Upload, 
  Download, 
  Send,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';

export default function Evaluation() {
  const [user, setUser] = useState(null);
  const [viewingEvaluation, setViewingEvaluation] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    self_evaluation_notes: '',
    self_evaluation_file_url: ''
  });

  const [managerFormData, setManagerFormData] = useState({
    manager_feedback: '',
    manager_evaluation_file_url: ''
  });

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const isEmployee = user?.department === 'administrativo' || user?.department === 'operativo';
  const isManager = user?.department === 'jefe_directo';

  // Evaluaciones del empleado
  const { data: myEvaluations = [] } = useQuery({
    queryKey: ['myEvaluations', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ employee_email: user?.email }, '-created_date'),
    enabled: !!user && isEmployee
  });

  // Evaluaciones para jefes
  const { data: teamEvaluations = [] } = useQuery({
    queryKey: ['teamEvaluations', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ manager_email: user?.email }, '-created_date'),
    enabled: !!user && isManager
  });

  const submitSelfEvaluationMutation = useMutation({
    mutationFn: async ({ evaluationId, data }) => {
      const evaluation = await base44.entities.Evaluation.update(evaluationId, {
        self_evaluation_file_url: data.self_evaluation_file_url,
        self_evaluation_notes: data.self_evaluation_notes,
        self_evaluation_date: new Date().toISOString(),
        status: 'autoevaluada'
      });

      // Enviar correo al jefe directo
      const evalData = myEvaluations.find(e => e.id === evaluationId);
      await base44.integrations.Core.SendEmail({
        to: evalData.manager_email,
        subject: `Autoevaluación completada - ${user.full_name} - ${evalData.month}`,
        body: `
Hola ${evalData.manager_name},

${user.full_name} (${user.position}) ha completado su autoevaluación del mes ${evalData.month}.

Por favor, ingresa al sistema para revisar y completar la evaluación.

Saludos,
Sistema de Evaluaciones - ARCFIRE
        `
      });

      return evaluation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['myEvaluations']);
      toast.success('Autoevaluación enviada a tu jefe directo');
      setViewingEvaluation(null);
      setFormData({ self_evaluation_notes: '', self_evaluation_file_url: '' });
    }
  });

  const submitManagerEvaluationMutation = useMutation({
    mutationFn: async ({ evaluationId, data }) => {
      const evaluation = await base44.entities.Evaluation.update(evaluationId, {
        manager_evaluation_file_url: data.manager_evaluation_file_url,
        manager_feedback: data.manager_feedback,
        manager_evaluation_date: new Date().toISOString(),
        status: 'verificada'
      });

      // Enviar correo a RRHH
      const evalData = teamEvaluations.find(e => e.id === evaluationId);
      const rrhh = await base44.entities.User.filter({ role: 'admin' });
      
      for (const admin of rrhh) {
        await base44.integrations.Core.SendEmail({
          to: admin.email,
          subject: `Evaluación completada - ${evalData.employee_name} - ${evalData.month}`,
          body: `
Hola,

La evaluación de ${evalData.employee_name} (${evalData.position}) para el mes ${evalData.month} ha sido completada por su jefe directo.

Estado: Verificada
Jefe directo: ${user.full_name}

Puedes revisar el documento final en el sistema.

Saludos,
Sistema de Evaluaciones - ARCFIRE
          `
        });
      }

      return evaluation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['teamEvaluations']);
      toast.success('Evaluación completada y enviada a RRHH');
      setViewingEvaluation(null);
      setManagerFormData({ manager_feedback: '', manager_evaluation_file_url: '' });
    }
  });

  const handleFileUpload = async (e, isManager = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    
    if (isManager) {
      setManagerFormData({ ...managerFormData, manager_evaluation_file_url: file_url });
    } else {
      setFormData({ ...formData, self_evaluation_file_url: file_url });
    }
    setUploadingFile(false);
    toast.success('Archivo subido exitosamente');
  };

  const handleSubmitSelfEvaluation = (e) => {
    e.preventDefault();
    submitSelfEvaluationMutation.mutate({
      evaluationId: viewingEvaluation.id,
      data: formData
    });
  };

  const handleSubmitManagerEvaluation = (e) => {
    e.preventDefault();
    submitManagerEvaluationMutation.mutate({
      evaluationId: viewingEvaluation.id,
      data: managerFormData
    });
  };

  const statusConfig = {
    subida: { color: 'bg-blue-100 text-blue-700', icon: Upload, label: 'Pendiente autoevaluación' },
    autoevaluada: { color: 'bg-amber-100 text-amber-700', icon: Clock, label: 'Pendiente jefe' },
    verificada: { color: 'bg-green-100 text-green-700', icon: CheckCircle2, label: 'Completada' }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">
            {isManager ? 'Evaluaciones de Mi Equipo' : 'Mis Evaluaciones'}
          </h1>
          <p className="text-slate-600 mt-1">
            {isManager ? 'Revisar y completar evaluaciones de empleados' : 'Gestión de autoevaluaciones mensuales'}
          </p>
        </div>

        {/* Vista para Empleados */}
        {isEmployee && (
          <div className="grid gap-4">
            {myEvaluations.map((evaluation) => {
              const status = statusConfig[evaluation.status];
              const StatusIcon = status.icon;
              
              return (
                <Card key={evaluation.id} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          <span className="font-semibold">{evaluation.month}</span>
                          <Badge className={status.color}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {status.label}
                          </Badge>
                        </div>
                        <p className="text-sm text-slate-600">Jefe: {evaluation.manager_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {evaluation.initial_file_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={evaluation.initial_file_url} target="_blank" rel="noopener noreferrer">
                              <Download className="w-4 h-4 mr-1" />
                              Descargar evaluación
                            </a>
                          </Button>
                        )}
                        {evaluation.status === 'subida' && (
                          <Button 
                            size="sm" 
                            className="bg-red-600 hover:bg-red-700"
                            onClick={() => {
                              setViewingEvaluation(evaluation);
                              setFormData({
                                self_evaluation_notes: evaluation.self_evaluation_notes || '',
                                self_evaluation_file_url: evaluation.self_evaluation_file_url || ''
                              });
                            }}
                          >
                            <Upload className="w-4 h-4 mr-1" />
                            Subir autoevaluación
                          </Button>
                        )}
                        {evaluation.status === 'autoevaluada' && evaluation.self_evaluation_file_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={evaluation.self_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                              <Download className="w-4 h-4 mr-1" />
                              Mi autoevaluación
                            </a>
                          </Button>
                        )}
                        {evaluation.status === 'verificada' && evaluation.manager_evaluation_file_url && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={evaluation.manager_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                              <Download className="w-4 h-4 mr-1" />
                              Evaluación final
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                    {evaluation.manager_feedback && evaluation.status === 'verificada' && (
                      <div className="mt-4 p-3 bg-green-50 rounded-lg border border-green-200">
                        <p className="text-sm font-medium text-green-900 mb-1">Retroalimentación del jefe:</p>
                        <p className="text-sm text-green-800">{evaluation.manager_feedback}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            {myEvaluations.length === 0 && (
              <Card className="border-0 shadow-sm">
                <CardContent className="py-12 text-center text-slate-500">
                  No hay evaluaciones asignadas
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Vista para Jefes Directos */}
        {isManager && (
          <Card className="border-0 shadow-sm">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="bg-slate-50">
                    <TableHead>Empleado</TableHead>
                    <TableHead>Mes</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Fecha autoevaluación</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamEvaluations.map((evaluation) => {
                    const status = statusConfig[evaluation.status];
                    const StatusIcon = status.icon;
                    
                    return (
                      <TableRow key={evaluation.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{evaluation.employee_name}</p>
                            <p className="text-xs text-slate-500">{evaluation.position}</p>
                          </div>
                        </TableCell>
                        <TableCell>{evaluation.month}</TableCell>
                        <TableCell>
                          <Badge className={status.color}>
                            <StatusIcon className="w-3 h-3 mr-1" />
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-slate-600">
                          {evaluation.self_evaluation_date ? 
                            new Date(evaluation.self_evaluation_date).toLocaleDateString() : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          {evaluation.status === 'autoevaluada' && (
                            <Button
                              size="sm"
                              className="bg-red-600 hover:bg-red-700"
                              onClick={() => {
                                setViewingEvaluation(evaluation);
                                setManagerFormData({
                                  manager_feedback: evaluation.manager_feedback || '',
                                  manager_evaluation_file_url: evaluation.manager_evaluation_file_url || ''
                                });
                              }}
                            >
                              Evaluar
                            </Button>
                          )}
                          {evaluation.status === 'verificada' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setViewingEvaluation(evaluation);
                                setManagerFormData({
                                  manager_feedback: evaluation.manager_feedback || '',
                                  manager_evaluation_file_url: evaluation.manager_evaluation_file_url || ''
                                });
                              }}
                            >
                              Ver
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {teamEvaluations.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12 text-slate-500">
                        No hay evaluaciones pendientes
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Dialog: Autoevaluación Empleado */}
        {isEmployee && viewingEvaluation && viewingEvaluation.status === 'subida' && (
          <Dialog open={!!viewingEvaluation} onOpenChange={() => setViewingEvaluation(null)}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Autoevaluación - {viewingEvaluation.month}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium text-blue-900 mb-2">Documento de evaluación:</p>
                  <Button variant="outline" size="sm" asChild>
                    <a href={viewingEvaluation.initial_file_url} target="_blank" rel="noopener noreferrer">
                      <Download className="w-4 h-4 mr-1" />
                      Descargar PDF
                    </a>
                  </Button>
                </div>

                <form onSubmit={handleSubmitSelfEvaluation} className="space-y-4">
                  <div>
                    <Label>Subir autoevaluación completa (PDF)</Label>
                    <Input
                      type="file"
                      accept=".pdf"
                      onChange={(e) => handleFileUpload(e, false)}
                      disabled={uploadingFile}
                      required
                      className="mt-1"
                    />
                    {formData.self_evaluation_file_url && (
                      <p className="text-sm text-green-600 mt-1">✓ Archivo subido</p>
                    )}
                  </div>

                  <div>
                    <Label>Comentarios adicionales</Label>
                    <Textarea
                      value={formData.self_evaluation_notes}
                      onChange={(e) => setFormData({ ...formData, self_evaluation_notes: e.target.value })}
                      placeholder="Comentarios sobre tu desempeño..."
                      rows={4}
                      className="mt-1"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setViewingEvaluation(null)}>
                      Cancelar
                    </Button>
                    <Button type="submit" className="bg-red-600 hover:bg-red-700">
                      <Send className="w-4 h-4 mr-2" />
                      Enviar a jefe directo
                    </Button>
                  </div>
                </form>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Dialog: Evaluación Jefe Directo */}
        {isManager && viewingEvaluation && (
          <Dialog open={!!viewingEvaluation} onOpenChange={() => setViewingEvaluation(null)}>
            <DialogContent className="max-w-3xl">
              <DialogHeader>
                <DialogTitle>
                  Evaluación de {viewingEvaluation.employee_name} - {viewingEvaluation.month}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="p-4 bg-slate-50 rounded-lg">
                  <h3 className="font-semibold mb-3">Autoevaluación del empleado:</h3>
                  {viewingEvaluation.self_evaluation_notes && (
                    <p className="text-sm text-slate-700 mb-3">{viewingEvaluation.self_evaluation_notes}</p>
                  )}
                  <Button variant="outline" size="sm" asChild>
                    <a href={viewingEvaluation.self_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                      <Download className="w-4 h-4 mr-1" />
                      Ver autoevaluación (PDF)
                    </a>
                  </Button>
                </div>

                {viewingEvaluation.status === 'autoevaluada' && (
                  <form onSubmit={handleSubmitManagerEvaluation} className="space-y-4">
                    <div>
                      <Label>Subir evaluación final (PDF)</Label>
                      <Input
                        type="file"
                        accept=".pdf"
                        onChange={(e) => handleFileUpload(e, true)}
                        disabled={uploadingFile}
                        required
                        className="mt-1"
                      />
                      {managerFormData.manager_evaluation_file_url && (
                        <p className="text-sm text-green-600 mt-1">✓ Archivo subido</p>
                      )}
                    </div>

                    <div>
                      <Label>Retroalimentación</Label>
                      <Textarea
                        value={managerFormData.manager_feedback}
                        onChange={(e) => setManagerFormData({ ...managerFormData, manager_feedback: e.target.value })}
                        placeholder="Retroalimentación sobre el desempeño del empleado..."
                        rows={5}
                        className="mt-1"
                        required
                      />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                      <Button type="button" variant="outline" onClick={() => setViewingEvaluation(null)}>
                        Cancelar
                      </Button>
                      <Button type="submit" className="bg-red-600 hover:bg-red-700">
                        <CheckCircle2 className="w-4 h-4 mr-2" />
                        Completar y enviar a RRHH
                      </Button>
                    </div>
                  </form>
                )}

                {viewingEvaluation.status === 'verificada' && (
                  <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <h3 className="font-semibold text-green-900 mb-2">Tu retroalimentación:</h3>
                    <p className="text-sm text-green-800 mb-3">{viewingEvaluation.manager_feedback}</p>
                    <Button variant="outline" size="sm" asChild>
                      <a href={viewingEvaluation.manager_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                        <Download className="w-4 h-4 mr-1" />
                        Ver evaluación final (PDF)
                      </a>
                    </Button>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>
    </div>
  );
}