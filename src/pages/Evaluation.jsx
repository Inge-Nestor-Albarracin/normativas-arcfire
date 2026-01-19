import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  FileText, 
  Send,
  Calendar,
  User,
  CheckCircle2,
  Clock,
  AlertCircle
} from 'lucide-react';
import { toast } from 'sonner';

export default function Evaluation() {
  const [user, setUser] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [isDialogOpen, setIsDialogOpen] = useState(false);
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

  // Evaluaciones del empleado
  const { data: myEvaluations = [] } = useQuery({
    queryKey: ['myEvaluations', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ employee_email: user?.email }, '-created_date'),
    enabled: !!user
  });

  // Evaluaciones para jefes
  const { data: teamEvaluations = [] } = useQuery({
    queryKey: ['teamEvaluations', user?.email],
    queryFn: () => base44.entities.Evaluation.filter({ manager_email: user?.email }, '-created_date'),
    enabled: !!user && user.department === 'jefe_directo'
  });

  const createEvaluationMutation = useMutation({
    mutationFn: async (data) => {
      const manager = await base44.entities.User.filter({ email: user.manager_email });
      
      const evaluation = await base44.entities.Evaluation.create({
        employee_email: user.email,
        employee_name: user.full_name,
        manager_email: user.manager_email,
        manager_name: manager[0]?.full_name || 'Sin asignar',
        month: selectedMonth,
        position: user.position,
        ...data,
        self_evaluation_date: new Date().toISOString(),
        status: 'enviada'
      });

      // Enviar correo al jefe directo
      await base44.integrations.Core.SendEmail({
        to: user.manager_email,
        subject: `Nueva evaluación de ${user.full_name} - ${selectedMonth}`,
        body: `
Hola,

${user.full_name} (${user.position}) ha completado su autoevaluación del mes ${selectedMonth}.

Por favor, ingresa al sistema de evaluaciones para revisar y proporcionar retroalimentación.

Saludos,
Sistema de Evaluaciones - ARCFIRE
        `
      });

      return evaluation;
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['myEvaluations']);
      toast.success('Evaluación enviada a tu jefe directo');
      setIsDialogOpen(false);
      setFormData({ self_evaluation_notes: '', self_evaluation_file_url: '' });
    }
  });

  const updateEvaluationMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Evaluation.update(id, {
      ...data,
      manager_evaluation_date: new Date().toISOString(),
      status: 'evaluada'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['teamEvaluations']);
      toast.success('Evaluación completada');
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

  const handleSubmitEvaluation = (e) => {
    e.preventDefault();
    createEvaluationMutation.mutate(formData);
  };

  const handleManagerEvaluation = (e) => {
    e.preventDefault();
    updateEvaluationMutation.mutate({
      id: viewingEvaluation.id,
      data: managerFormData
    });
  };

  const statusConfig = {
    pendiente: { color: 'bg-gray-100 text-gray-700', icon: Clock, label: 'Pendiente' },
    enviada: { color: 'bg-blue-100 text-blue-700', icon: Send, label: 'Enviada' },
    evaluada: { color: 'bg-green-100 text-green-700', icon: CheckCircle2, label: 'Evaluada' }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Evaluaciones de Desempeño</h1>
          <p className="text-slate-600 mt-1">Gestión mensual de evaluaciones y retroalimentación</p>
        </div>

        {!user.manager_email && user.role !== 'admin' && (
          <Card className="mb-6 border-amber-200 bg-amber-50">
            <CardContent className="py-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
                <div>
                  <p className="font-medium text-amber-900">Jefe directo no asignado</p>
                  <p className="text-sm text-amber-700">
                    Contacta a RRHH para que te asignen un jefe directo y puedas enviar evaluaciones.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="my-evaluations" className="space-y-6">
          <TabsList className="bg-white border border-slate-200 p-1 rounded-xl">
            <TabsTrigger value="my-evaluations" className="rounded-lg">
              <FileText className="w-4 h-4 mr-2" />
              Mis evaluaciones
            </TabsTrigger>
            {user.department === 'jefe_directo' && (
              <TabsTrigger value="team-evaluations" className="rounded-lg">
                <User className="w-4 h-4 mr-2" />
                Evaluaciones de mi equipo
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="my-evaluations">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-3">
                <Label>Mes:</Label>
                <Input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-48"
                />
              </div>
              {user.manager_email && (
                <Button onClick={() => setIsDialogOpen(true)} className="bg-red-600 hover:bg-red-700">
                  <Upload className="w-4 h-4 mr-2" />
                  Nueva evaluación
                </Button>
              )}
            </div>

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
                          {evaluation.self_evaluation_notes && (
                            <p className="text-sm text-slate-500 mt-2">{evaluation.self_evaluation_notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {evaluation.self_evaluation_file_url && (
                            <Button variant="outline" size="sm" asChild>
                              <a href={evaluation.self_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                                <Download className="w-4 h-4 mr-1" />
                                Mi evaluación
                              </a>
                            </Button>
                          )}
                          {evaluation.manager_evaluation_file_url && (
                            <Button variant="outline" size="sm" asChild>
                              <a href={evaluation.manager_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                                <Download className="w-4 h-4 mr-1" />
                                Retroalimentación
                              </a>
                            </Button>
                          )}
                        </div>
                      </div>
                      {evaluation.manager_feedback && (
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
                    No hay evaluaciones registradas
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {user.department === 'jefe_directo' && (
            <TabsContent value="team-evaluations">
              <Card className="border-0 shadow-sm">
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50">
                        <TableHead>Empleado</TableHead>
                        <TableHead>Mes</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Fecha envío</TableHead>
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
                                {evaluation.status === 'evaluada' ? 'Ver' : 'Evaluar'}
                              </Button>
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
            </TabsContent>
          )}
        </Tabs>

        {/* Dialog: Nueva evaluación */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Nueva evaluación - {selectedMonth}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmitEvaluation} className="space-y-4">
              <div>
                <Label>Subir PDF de evaluación</Label>
                <Input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => handleFileUpload(e, false)}
                  disabled={uploadingFile}
                  className="mt-1"
                />
                {formData.self_evaluation_file_url && (
                  <p className="text-sm text-green-600 mt-1">✓ Archivo subido</p>
                )}
              </div>

              <div>
                <Label>Comentarios sobre tu desempeño del mes</Label>
                <Textarea
                  value={formData.self_evaluation_notes}
                  onChange={(e) => setFormData({ ...formData, self_evaluation_notes: e.target.value })}
                  placeholder="Describe tus logros, metas alcanzadas y áreas de mejora..."
                  rows={5}
                  className="mt-1"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" className="bg-red-600 hover:bg-red-700">
                  <Send className="w-4 h-4 mr-2" />
                  Enviar a jefe
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Dialog: Evaluar empleado (Jefe) */}
        <Dialog open={!!viewingEvaluation} onOpenChange={() => setViewingEvaluation(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>
                Evaluación de {viewingEvaluation?.employee_name} - {viewingEvaluation?.month}
              </DialogTitle>
            </DialogHeader>
            {viewingEvaluation && (
              <div className="space-y-4">
                {/* Autoevaluación del empleado */}
                <div className="p-4 bg-slate-50 rounded-lg">
                  <h3 className="font-semibold mb-2">Autoevaluación del empleado:</h3>
                  {viewingEvaluation.self_evaluation_notes && (
                    <p className="text-sm text-slate-700 mb-3">{viewingEvaluation.self_evaluation_notes}</p>
                  )}
                  {viewingEvaluation.self_evaluation_file_url && (
                    <Button variant="outline" size="sm" asChild>
                      <a href={viewingEvaluation.self_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                        <Download className="w-4 h-4 mr-1" />
                        Ver PDF de autoevaluación
                      </a>
                    </Button>
                  )}
                </div>

                {viewingEvaluation.status !== 'evaluada' && (
                  <form onSubmit={handleManagerEvaluation} className="space-y-4">
                    <div>
                      <Label>Subir PDF evaluado</Label>
                      <Input
                        type="file"
                        accept=".pdf"
                        onChange={(e) => handleFileUpload(e, true)}
                        disabled={uploadingFile}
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
                        placeholder="Proporciona retroalimentación sobre el desempeño del empleado..."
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
                        Completar evaluación
                      </Button>
                    </div>
                  </form>
                )}

                {viewingEvaluation.status === 'evaluada' && (
                  <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                    <h3 className="font-semibold text-green-900 mb-2">Tu retroalimentación:</h3>
                    <p className="text-sm text-green-800 mb-3">{viewingEvaluation.manager_feedback}</p>
                    {viewingEvaluation.manager_evaluation_file_url && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={viewingEvaluation.manager_evaluation_file_url} target="_blank" rel="noopener noreferrer">
                          <Download className="w-4 h-4 mr-1" />
                          Ver PDF evaluado
                        </a>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}