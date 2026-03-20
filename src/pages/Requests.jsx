import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  FileText,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  Calendar,
  User,
  MessageSquare,
  Upload,
  Image as ImageIcon
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from "@/lib/utils";

const requestTypes = [
  { value: 'dia_libre', label: 'Día libre / Vacaciones' },
  { value: 'horas_extra', label: 'Horas extra' },
  { value: 'asistencia_medica', label: 'Asistencia médica' },
  { value: 'falta_justificada', label: 'Falta justificada' },
  { value: 'permiso_personal', label: 'Permiso personal' },
  { value: 'otro', label: 'Otro' }
];

const statusColors = {
  pendiente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  aprobada: 'bg-green-100 text-green-700 border-green-200',
  rechazada: 'bg-red-100 text-red-700 border-red-200'
};

const statusLabels = {
  pendiente: 'Pendiente',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada'
};

export default function Requests() {
  const [user, setUser] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [responseDialog, setResponseDialog] = useState(null);
  const [responseNotes, setResponseNotes] = useState('');
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    request_type: 'dia_libre',
    subject: '',
    description: '',
    start_date: '',
    end_date: '',
    attachment_url: ''
  });
  const [uploadingFile, setUploadingFile] = useState(false);

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const isRRHH = user?.role === 'admin';

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ['requests', user?.email],
    queryFn: () => isRRHH 
      ? base44.entities.Request.list('-created_date')
      : base44.entities.Request.filter({ employee_email: user?.email }, '-created_date'),
    enabled: !!user
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Request.create({
      ...data,
      employee_email: user.email,
      employee_name: user.full_name,
      status: 'pendiente'
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['requests']);
      toast.success('Solicitud enviada exitosamente');
      setIsDialogOpen(false);
      resetForm();
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: ({ id, status, notes }) => base44.entities.Request.update(id, {
      status,
      response_notes: notes,
      response_date: new Date().toISOString()
    }),
    onSuccess: () => {
      queryClient.invalidateQueries(['requests']);
      toast.success('Solicitud actualizada');
      setResponseDialog(null);
      setResponseNotes('');
    }
  });

  const resetForm = () => {
    setFormData({
      request_type: 'dia_libre',
      subject: '',
      description: '',
      start_date: '',
      end_date: '',
      attachment_url: ''
    });
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData({ ...formData, attachment_url: file_url });
      toast.success('Archivo adjuntado exitosamente');
    } catch (error) {
      toast.error('Error al subir archivo');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const handleResponse = (status) => {
    if (!responseDialog) return;
    updateStatusMutation.mutate({
      id: responseDialog.id,
      status,
      notes: responseNotes
    });
  };

  const pendingRequests = requests.filter(r => r.status === 'pendiente');
  const approvedRequests = requests.filter(r => r.status === 'aprobada');
  const rejectedRequests = requests.filter(r => r.status === 'rechazada');

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 overflow-x-hidden">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              {isRRHH ? 'Solicitudes de Empleados' : 'Mis Solicitudes'}
            </h1>
            <p className="text-slate-600 mt-1">
              {isRRHH 
                ? 'Gestiona las solicitudes del personal' 
                : 'Envía solicitudes de días libres, permisos y más'}
            </p>
          </div>
          {!isRRHH && (
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button className="gap-2 bg-red-600 hover:bg-red-700">
                  <Plus className="w-4 h-4" />
                  Nueva solicitud
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-xl">
                <DialogHeader>
                  <DialogTitle>Enviar solicitud a RRHH</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label>Tipo de solicitud *</Label>
                    <Select
                      value={formData.request_type}
                      onValueChange={(value) => setFormData({ ...formData, request_type: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {requestTypes.map(type => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="subject">Asunto *</Label>
                    <Input
                      id="subject"
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      placeholder="Ej: Solicitud de vacaciones"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">Descripción *</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Explica el motivo de tu solicitud..."
                      rows={4}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="start_date">Fecha inicio</Label>
                      <Input
                        id="start_date"
                        type="date"
                        value={formData.start_date}
                        onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="end_date">Fecha fin</Label>
                      <Input
                        id="end_date"
                        type="date"
                        value={formData.end_date}
                        onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="attachment">Adjuntar documento/foto (opcional)</Label>
                    <div className="mt-2">
                      {formData.attachment_url ? (
                        <div className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg">
                          <ImageIcon className="w-5 h-5 text-green-600" />
                          <span className="text-sm text-gray-700 flex-1">Archivo adjunto</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setFormData({ ...formData, attachment_url: '' })}
                          >
                            Quitar
                          </Button>
                        </div>
                      ) : (
                        <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-red-500 hover:bg-red-50/50 transition-colors">
                          <Upload className="w-5 h-5 text-gray-500" />
                          <span className="text-sm text-gray-600">
                            {uploadingFile ? 'Subiendo...' : 'Click para adjuntar foto/documento'}
                          </span>
                          <input
                            id="attachment"
                            type="file"
                            accept="image/*,.pdf"
                            onChange={handleFileUpload}
                            disabled={uploadingFile}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Sube comprobantes médicos, fotos, o documentos de respaldo
                    </p>
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" className="bg-red-600 hover:bg-red-700">
                      Enviar solicitud
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600">Pendientes</p>
                  <p className="text-2xl font-bold text-slate-900">{pendingRequests.length}</p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-yellow-100 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600">Aprobadas</p>
                  <p className="text-2xl font-bold text-slate-900">{approvedRequests.length}</p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-green-100 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-600">Rechazadas</p>
                  <p className="text-2xl font-bold text-slate-900">{rejectedRequests.length}</p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-red-100 flex items-center justify-center">
                  <XCircle className="w-6 h-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Requests Table */}
        <Tabs defaultValue="pendientes" className="space-y-6">
          <TabsList className="bg-white border border-gray-200 p-1 rounded-lg w-full flex overflow-x-auto">
            <TabsTrigger value="pendientes" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Pendientes ({pendingRequests.length})
            </TabsTrigger>
            <TabsTrigger value="aprobadas" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Aprobadas ({approvedRequests.length})
            </TabsTrigger>
            <TabsTrigger value="rechazadas" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Rechazadas ({rejectedRequests.length})
            </TabsTrigger>
            <TabsTrigger value="todas" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">
              Todas ({requests.length})
            </TabsTrigger>
          </TabsList>

          {[
            { value: 'pendientes', list: pendingRequests },
            { value: 'aprobadas', list: approvedRequests },
            { value: 'rechazadas', list: rejectedRequests },
            { value: 'todas', list: requests }
          ].map(({ value, list }) => (
            <TabsContent key={value} value={value}>
              <Card className="border-slate-200 shadow-sm">
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-slate-50">
                        {isRRHH && <TableHead>Empleado</TableHead>}
                        <TableHead>Tipo</TableHead>
                        <TableHead>Asunto</TableHead>
                        <TableHead>Fechas</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Fecha solicitud</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {list.map((request) => (
                        <TableRow key={request.id} className="hover:bg-slate-50/50">
                          {isRRHH && (
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-slate-400" />
                                <div>
                                  <p className="font-medium text-sm">{request.employee_name}</p>
                                  <p className="text-xs text-slate-500">{request.employee_email}</p>
                                </div>
                              </div>
                            </TableCell>
                          )}
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {requestTypes.find(t => t.value === request.request_type)?.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium">{request.subject}</TableCell>
                          <TableCell>
                            {request.start_date && (
                              <div className="text-sm text-slate-600">
                                <Calendar className="w-3 h-3 inline mr-1" />
                                {new Date(request.start_date).toLocaleDateString('es-ES')}
                                {request.end_date && ` - ${new Date(request.end_date).toLocaleDateString('es-ES')}`}
                              </div>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge className={cn("border", statusColors[request.status])}>
                              {statusLabels[request.status]}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-slate-600">
                            {new Date(request.created_date).toLocaleDateString('es-ES')}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setResponseDialog(request)}
                            >
                              <MessageSquare className="w-4 h-4 mr-1" />
                              Ver detalles
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                      {list.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={isRRHH ? 7 : 6} className="text-center py-8 text-slate-500">
                            No hay solicitudes en esta categoría
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>

        {/* Response Dialog */}
        <Dialog open={!!responseDialog} onOpenChange={() => setResponseDialog(null)}>
          <DialogContent className="max-w-2xl !p-0 max-h-[90vh]">
            <div className="flex flex-col max-h-[90vh]">
              <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
                <DialogTitle>Detalles de la solicitud</DialogTitle>
              </DialogHeader>
              {responseDialog && (
                <div className="space-y-4 px-6 py-6 overflow-y-auto">
                  <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg">
                    <div>
                      <p className="text-sm text-slate-600">Empleado</p>
                      <p className="font-medium">{responseDialog.employee_name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Tipo</p>
                      <p className="font-medium">
                        {requestTypes.find(t => t.value === responseDialog.request_type)?.label}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Estado</p>
                      <Badge className={cn("border mt-1", statusColors[responseDialog.status])}>
                        {statusLabels[responseDialog.status]}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm text-slate-600">Fecha solicitud</p>
                      <p className="font-medium">
                        {new Date(responseDialog.created_date).toLocaleDateString('es-ES')}
                      </p>
                    </div>
                  </div>

                  <div>
                    <Label className="text-base font-semibold">Asunto</Label>
                    <p className="mt-1 text-slate-700">{responseDialog.subject}</p>
                  </div>

                  <div>
                    <Label className="text-base font-semibold">Descripción</Label>
                    <p className="mt-1 text-slate-700 whitespace-pre-line">{responseDialog.description}</p>
                  </div>

                  {(responseDialog.start_date || responseDialog.end_date) && (
                    <div>
                      <Label className="text-base font-semibold">Periodo solicitado</Label>
                      <p className="mt-1 text-slate-700">
                        {responseDialog.start_date && new Date(responseDialog.start_date).toLocaleDateString('es-ES')}
                        {responseDialog.end_date && ` - ${new Date(responseDialog.end_date).toLocaleDateString('es-ES')}`}
                      </p>
                    </div>
                  )}

                  {responseDialog.attachment_url && (
                    <div>
                      <Label className="text-base font-semibold">Documento adjunto</Label>
                      <div className="mt-2">
                        <a 
                          href={responseDialog.attachment_url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="block"
                        >
                          {responseDialog.attachment_url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                            <img 
                              src={responseDialog.attachment_url} 
                              alt="Documento adjunto" 
                              className="max-w-full h-auto rounded-lg border border-gray-200 max-h-96 object-contain"
                            />
                          ) : (
                            <div className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
                              <FileText className="w-6 h-6 text-red-600" />
                              <span className="text-sm text-blue-600 hover:underline">Ver documento</span>
                            </div>
                          )}
                        </a>
                      </div>
                    </div>
                  )}

                  {responseDialog.response_notes && (
                    <div className="p-4 bg-blue-50 rounded-lg">
                      <Label className="text-base font-semibold">Respuesta de RRHH</Label>
                      <p className="mt-1 text-slate-700">{responseDialog.response_notes}</p>
                      {responseDialog.response_date && (
                        <p className="text-xs text-slate-500 mt-2">
                          Respondido el {new Date(responseDialog.response_date).toLocaleDateString('es-ES')}
                        </p>
                      )}
                    </div>
                  )}

                  {isRRHH && responseDialog.status === 'pendiente' && (
                    <div className="space-y-3">
                      <div>
                        <Label>Notas de respuesta (opcional)</Label>
                        <Textarea
                          value={responseNotes}
                          onChange={(e) => setResponseNotes(e.target.value)}
                          placeholder="Agrega comentarios sobre tu decisión..."
                          rows={3}
                        />
                      </div>
                      <div className="flex justify-end gap-3">
                        <Button
                          variant="outline"
                          onClick={() => handleResponse('rechazada')}
                          className="text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <XCircle className="w-4 h-4 mr-2" />
                          Rechazar
                        </Button>
                        <Button
                          onClick={() => handleResponse('aprobada')}
                          className="bg-green-600 hover:bg-green-700"
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Aprobar
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}