import React, { useState, useEffect, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, Plus, Clock, CheckCircle2, XCircle, Calendar, User, MessageSquare, Upload, Image as ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from "@/lib/utils";
import { formatDateRange, daysInRange, monthLabel, monthsOfRange, formatTimestampDate } from '@/lib/dates';
import { REQUEST_GROUPS, REQUEST_TYPES, requestTypeLabel, requestTypeHint, matchesRequestFilter } from '@/lib/requestTypes';

const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp)$/i;

// Muestra el adjunto de una solicitud. Los nuevos están en almacenamiento privado
// (attachment_uri) y se abren con un enlace firmado que caduca; los antiguos
// (attachment_url) siguen siendo públicos hasta que se migren.
function RequestAttachment({ uri, legacyUrl }) {
  const { data: signedUrl, isLoading, isError } = useQuery({
    queryKey: ['request-attachment', uri],
    queryFn: async () => {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 600 });
      return signed_url;
    },
    enabled: !!uri,
    staleTime: 5 * 60 * 1000,
  });

  if (uri && isLoading) return <p className="text-sm text-slate-500">Cargando adjunto...</p>;
  if (uri && isError) return <p className="text-sm text-red-600">No se pudo cargar el adjunto.</p>;

  const href = uri ? signedUrl : legacyUrl;
  if (!href) return null;
  const isImage = IMAGE_EXT.test(uri || legacyUrl || '');

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="block">
      {isImage ? (
        <img src={href} alt="Adjunto" className="max-w-full h-auto rounded-lg border border-gray-200 max-h-96 object-contain" />
      ) : (
        <div className="flex items-center gap-3 p-4 border border-gray-200 rounded-lg hover:bg-gray-50">
          <FileText className="w-6 h-6 text-red-600" />
          <span className="text-sm text-blue-600 hover:underline">Ver documento</span>
        </div>
      )}
    </a>
  );
}

// Opciones agrupadas para los selectores de tipo de solicitud.
const typeOptions = (types = REQUEST_TYPES) => REQUEST_GROUPS.map((g) => (
  <SelectGroup key={g.value}>
    <SelectLabel>{g.label}</SelectLabel>
    {types.filter((t) => t.group === g.value).map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
  </SelectGroup>
));

const statusColors = {
  pendiente: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  aprobada: 'bg-green-100 text-green-700 border-green-200',
  rechazada: 'bg-red-100 text-red-700 border-red-200'
};
const statusLabels = { pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Rechazada' };

const fold = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const daysText = (n) => (n === 1 ? '1 día' : `${n} días calendario`);
const errorMessage = (error, fallback) => error?.response?.data?.error || fallback;

const emptyForm = { request_type: '', subject: '', description: '', start_date: '', end_date: '', attachment_url: '', attachment_uri: '' };

export default function Requests() {
  const [user, setUser] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [responseDialog, setResponseDialog] = useState(null);
  const [responseNotes, setResponseNotes] = useState('');
  const [formData, setFormData] = useState(emptyForm);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [employeeFilter, setEmployeeFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [search, setSearch] = useState('');
  const queryClient = useQueryClient();
  const uploadToken = useRef(0);

  useEffect(() => { base44.auth.me().then(setUser); }, []);

  const isRRHH = user?.role === 'admin';
  const isManager = !isRRHH && user?.department === 'jefe_directo';
  // RRHH ve todo; un jefe directo ve las suyas y las de su equipo.
  const showPeople = isRRHH || isManager;

  const { data: requests = [] } = useQuery({
    queryKey: ['requests', user?.email, isRRHH, isManager],
    queryFn: async () => {
      if (isRRHH) return base44.entities.Request.list('-created_date');
      const [own, team] = await Promise.all([
        base44.entities.Request.filter({ employee_email: user.email }, '-created_date'),
        isManager ? base44.entities.Request.filter({ manager_email: user.email }, '-created_date') : [],
      ]);
      const byId = new Map([...own, ...team].map((r) => [r.id, r]));
      return [...byId.values()].sort((a, b) => String(b.created_date || '').localeCompare(String(a.created_date || '')));
    },
    enabled: !!user
  });
  const refreshRequests = () => queryClient.invalidateQueries({ queryKey: ['requests'] });

  const createMutation = useMutation({
    // El servidor fija quién pide, su jefe directo y el estado "pendiente".
    mutationFn: async (data) => (await base44.functions.invoke('submitRequest', {
      request_type: data.request_type,
      subject: data.subject,
      description: data.description,
      start_date: data.start_date,
      end_date: data.end_date,
      attachment_uri: data.attachment_uri,
    })).data,
    onSuccess: () => { refreshRequests(); toast.success('Solicitud enviada'); closeFormDialog(); },
    onError: (error) => toast.error(errorMessage(error, 'No se pudo enviar la solicitud. Intenta de nuevo.')),
  });

  const editMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Request.update(id, data),
    onSuccess: () => { refreshRequests(); toast.success('Solicitud actualizada'); closeFormDialog(); },
    onError: () => {
      refreshRequests();
      toast.error('No se pudo guardar. Es posible que RRHH ya haya respondido esta solicitud.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Request.delete(id),
    onSuccess: () => { refreshRequests(); toast.success('Solicitud eliminada'); },
    onError: () => {
      refreshRequests();
      toast.error('No se pudo eliminar. Es posible que RRHH ya haya respondido esta solicitud.');
    },
  });

  // La respuesta y el correo los hace el servidor, y solo si la solicitud sigue pendiente:
  // un segundo clic (o la otra opción) no cambia la decisión ni manda un correo contrario.
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status, notes }) =>
      (await base44.functions.invoke('requestNotify', { request_id: id, status, notes })).data,
    onSuccess: (data) => {
      refreshRequests();
      setResponseDialog(null);
      setResponseNotes('');
      toast.success(data?.status === 'rechazada' ? 'Solicitud rechazada' : 'Solicitud aprobada');
      if (data?.sent) toast.success('Se avisó a la persona por correo');
      else if (data?.email_failed) toast.warning('Respuesta guardada, pero no se pudo enviar el correo a la persona.');
    },
    onError: (error) => {
      refreshRequests();
      if (error?.response?.status === 409) {
        setResponseDialog(null);
        setResponseNotes('');
      }
      toast.error(errorMessage(error, 'No se pudo guardar la respuesta. Intenta de nuevo.'));
    },
  });

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    // Si se cierra el formulario antes de que termine, el archivo no se pega en otro.
    const token = uploadToken.current;
    setUploadingFile(true);
    try {
      // Los adjuntos (p. ej. incapacidades médicas) van a almacenamiento privado.
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      if (token !== uploadToken.current) return;
      setFormData(prev => ({ ...prev, attachment_uri: file_uri, attachment_url: '' }));
      toast.success('Archivo adjuntado');
    } catch {
      if (token === uploadToken.current) toast.error('Error al subir archivo');
    } finally {
      if (token === uploadToken.current) setUploadingFile(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.request_type) {
      toast.error('Selecciona el tipo de solicitud.');
      return;
    }
    if (uploadingFile) {
      toast.error('Espera a que termine de subir el archivo.');
      return;
    }
    if (formData.end_date && !formData.start_date) {
      toast.error('Indica la fecha de inicio.');
      return;
    }
    if (formData.start_date && formData.end_date && formData.end_date < formData.start_date) {
      toast.error('La fecha fin no puede ser anterior a la fecha inicio.');
      return;
    }
    if (editingRequest) {
      editMutation.mutate({ id: editingRequest.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const openEdit = (req) => {
    setEditingRequest(req);
    setFormData({ request_type: req.request_type, subject: req.subject, description: req.description, start_date: req.start_date || '', end_date: req.end_date || '', attachment_url: req.attachment_url || '', attachment_uri: req.attachment_uri || '' });
    setIsDialogOpen(true);
  };

  const closeFormDialog = () => {
    uploadToken.current += 1;
    setUploadingFile(false);
    setIsDialogOpen(false);
    setEditingRequest(null);
    setFormData(emptyForm);
  };

  // Filtros (tipo, persona, mes y texto): aplican a todas las pestañas y contadores.
  const requestMonths = (r) => monthsOfRange(r.start_date, r.end_date, r.created_date);
  const monthOptions = [...new Set(requests.flatMap(requestMonths))].sort().reverse();
  const employeeOptions = Object.values(requests.reduce((acc, r) => {
    const key = (r.employee_email || '').trim().toLowerCase();
    if (key && !acc[key]) acc[key] = { email: key, name: r.employee_name || r.employee_email };
    return acc;
  }, {})).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const searchText = fold(search.trim());
  const visibleRequests = requests.filter(r =>
    matchesRequestFilter(r, typeFilter) &&
    (employeeFilter === 'all' || (r.employee_email || '').trim().toLowerCase() === employeeFilter) &&
    (monthFilter === 'all' || requestMonths(r).includes(monthFilter)) &&
    (!searchText || [r.subject, r.description, r.employee_name, r.employee_email, requestTypeLabel(r.request_type)]
      .some((v) => fold(v).includes(searchText)))
  );
  useEffect(() => {
    if (employeeFilter !== 'all' && !employeeOptions.some((p) => p.email === employeeFilter)) setEmployeeFilter('all');
    if (monthFilter !== 'all' && !monthOptions.includes(monthFilter)) setMonthFilter('all');
  }, [employeeFilter, monthFilter, employeeOptions, monthOptions]);
  const filtersActive = typeFilter !== 'all' || employeeFilter !== 'all' || monthFilter !== 'all' || !!searchText;
  const clearFilters = () => { setTypeFilter('all'); setEmployeeFilter('all'); setMonthFilter('all'); setSearch(''); };
  const pendingRequests = visibleRequests.filter(r => r.status === 'pendiente');
  const approvedRequests = visibleRequests.filter(r => r.status === 'aprobada');
  const rejectedRequests = visibleRequests.filter(r => r.status === 'rechazada');

  const renderTable = (list) => (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-50">
              {showPeople && <TableHead>Persona</TableHead>}
              <TableHead>Tipo</TableHead>
              <TableHead>Asunto</TableHead>
              <TableHead>Fechas</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.map((request) => (
              <TableRow key={request.id} className="hover:bg-slate-50/50">
                {showPeople && (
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
                  <Badge variant="outline" className="text-xs">{requestTypeLabel(request.request_type)}</Badge>
                </TableCell>
                <TableCell className="font-medium">{request.subject}</TableCell>
                <TableCell>
                  {(request.start_date || request.end_date) && (
                    <div className="text-sm text-slate-600">
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {formatDateRange(request.start_date, request.end_date)}
                    </div>
                  )}
                </TableCell>
                <TableCell>
                  <Badge className={cn("border", statusColors[request.status])}>{statusLabels[request.status]}</Badge>
                </TableCell>
                <TableCell className="text-sm text-slate-600">{formatTimestampDate(request.created_date)}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="sm" onClick={() => setResponseDialog(request)}>
                      <MessageSquare className="w-4 h-4" />
                    </Button>
                    {(isRRHH || (!isRRHH && request.status === 'pendiente' && request.employee_email === user?.email)) && (
                      <>
                        <Button variant="ghost" size="sm" onClick={() => openEdit(request)}><Pencil className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => { if (confirm(`¿Eliminar "${request.subject}"?`)) deleteMutation.mutate(request.id); }} className="text-red-500 hover:text-red-700 hover:bg-red-50">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {list.length === 0 && (
              <TableRow><TableCell colSpan={showPeople ? 7 : 6} className="text-center py-8 text-slate-500">{filtersActive ? 'No hay solicitudes con estos filtros' : 'No hay solicitudes en esta categoría'}</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">{isRRHH ? 'Solicitudes del Equipo' : isManager ? 'Solicitudes' : 'Mis Solicitudes'}</h1>
            <p className="text-slate-600 mt-1">{isRRHH ? 'Gestiona las solicitudes del personal' : isManager ? 'Tus solicitudes y las de tu equipo' : 'Envía solicitudes de días libres, permisos y más'}</p>
          </div>
          {!isRRHH && (
            <Button className="gap-2 bg-red-600 hover:bg-red-700" onClick={() => setIsDialogOpen(true)}>
              <Plus className="w-4 h-4" />Nueva solicitud
            </Button>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="border-slate-200"><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-600">Pendientes</p><p className="text-2xl font-bold text-slate-900">{pendingRequests.length}</p></div><div className="w-12 h-12 rounded-lg bg-yellow-100 flex items-center justify-center"><Clock className="w-6 h-6 text-yellow-600" /></div></div></CardContent></Card>
          <Card className="border-slate-200"><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-600">Aprobadas</p><p className="text-2xl font-bold text-slate-900">{approvedRequests.length}</p></div><div className="w-12 h-12 rounded-lg bg-green-100 flex items-center justify-center"><CheckCircle2 className="w-6 h-6 text-green-600" /></div></div></CardContent></Card>
          <Card className="border-slate-200"><CardContent className="p-6"><div className="flex items-center justify-between"><div><p className="text-sm text-slate-600">Rechazadas</p><p className="text-2xl font-bold text-slate-900">{rejectedRequests.length}</p></div><div className="w-12 h-12 rounded-lg bg-red-100 flex items-center justify-center"><XCircle className="w-6 h-6 text-red-600" /></div></div></CardContent></Card>
        </div>

        <Card className="border-slate-200 mb-4">
          <CardContent className={cn("p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end", showPeople ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
            <div>
              <Label className="text-xs text-slate-600">Buscar</Label>
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={showPeople ? 'Asunto, persona, tipo o descripción' : 'Asunto, tipo o descripción'} className="bg-white" />
            </div>
            <div>
              <Label className="text-xs text-slate-600">Tipo de solicitud</Label>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
            <SelectContent className="max-h-80">
              <SelectItem value="all">Todos los tipos</SelectItem>
              <SelectSeparator />
              <SelectGroup>
                <SelectLabel>Categorías</SelectLabel>
                {REQUEST_GROUPS.map((g) => <SelectItem key={g.value} value={`group:${g.value}`}>{g.label} (todas)</SelectItem>)}
              </SelectGroup>
              <SelectSeparator />
              {typeOptions()}
            </SelectContent>
          </Select>
            </div>
            {showPeople && (
              <div>
                <Label className="text-xs text-slate-600">Persona</Label>
                <Select value={employeeFilter} onValueChange={setEmployeeFilter}>
                  <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                  <SelectContent className="max-h-80">
                    <SelectItem value="all">Todas las personas</SelectItem>
                    {employeeOptions.map((p) => (
                      <SelectItem key={p.email} value={p.email}>
                        {p.name}{p.name.toLowerCase() !== p.email ? <span className="text-slate-400"> · {p.email}</span> : null}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div>
              <Label className="text-xs text-slate-600">Mes</Label>
              <Select value={monthFilter} onValueChange={setMonthFilter}>
                <SelectTrigger className="bg-white"><SelectValue /></SelectTrigger>
                <SelectContent className="max-h-80">
                  <SelectItem value="all">Todos los meses</SelectItem>
                  {monthOptions.map((m) => <SelectItem key={m} value={m}><span className="capitalize">{monthLabel(m)}</span></SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {filtersActive && (
              <div className="col-span-full flex items-center justify-between text-sm text-slate-600">
                <span>{visibleRequests.length} de {requests.length} solicitudes</span>
                <Button variant="ghost" size="sm" onClick={clearFilters}>Quitar filtros</Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Tabs defaultValue="pendientes" className="space-y-6">
          <TabsList className="bg-white border border-gray-200 p-1 rounded-lg w-full flex overflow-x-auto">
            <TabsTrigger value="pendientes" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">Pendientes ({pendingRequests.length})</TabsTrigger>
            <TabsTrigger value="aprobadas" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">Aprobadas ({approvedRequests.length})</TabsTrigger>
            <TabsTrigger value="rechazadas" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">Rechazadas ({rejectedRequests.length})</TabsTrigger>
            <TabsTrigger value="todas" className="flex-1 min-w-0 text-xs sm:text-sm rounded-md data-[state=active]:bg-red-600 data-[state=active]:text-white">Todas ({visibleRequests.length})</TabsTrigger>
          </TabsList>
          <TabsContent value="pendientes">{renderTable(pendingRequests)}</TabsContent>
          <TabsContent value="aprobadas">{renderTable(approvedRequests)}</TabsContent>
          <TabsContent value="rechazadas">{renderTable(rejectedRequests)}</TabsContent>
          <TabsContent value="todas">{renderTable(visibleRequests)}</TabsContent>
        </Tabs>

        {/* Form Dialog (nueva + editar) */}
        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeFormDialog(); }}>
          <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingRequest ? 'Editar solicitud' : 'Enviar solicitud a RRHH'}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label>Tipo de solicitud *</Label>
                <Select value={formData.request_type} onValueChange={(v) => setFormData(prev => ({ ...prev, request_type: v, subject: !prev.subject || prev.subject === requestTypeLabel(prev.request_type) ? requestTypeLabel(v) : prev.subject }))}>
                  <SelectTrigger><SelectValue placeholder="Selecciona el tipo de permiso o solicitud" /></SelectTrigger>
                  <SelectContent className="max-h-80">
                    {typeOptions()}
                  </SelectContent>
                </Select>
                {requestTypeHint(formData.request_type) && (
                  <p className="text-xs text-amber-700 mt-1">{requestTypeHint(formData.request_type)}</p>
                )}
              </div>
              <div>
                <Label>Asunto *</Label>
                <Input value={formData.subject} onChange={(e) => { const v = e.target.value; setFormData(prev => ({ ...prev, subject: v })); }} placeholder="Ej: Vacaciones de fin de año" required />
              </div>
              <div>
                <Label>Descripción *</Label>
                <Textarea value={formData.description} onChange={(e) => { const v = e.target.value; setFormData(prev => ({ ...prev, description: v })); }} placeholder="Explica el motivo..." rows={4} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Fecha inicio</Label>
                  <Input type="date" value={formData.start_date} onChange={(e) => { const v = e.target.value; setFormData(prev => ({ ...prev, start_date: v, end_date: !prev.end_date || prev.end_date < v ? v : prev.end_date })); }} />
                </div>
                <div>
                  <Label>Fecha fin</Label>
                  <Input type="date" value={formData.end_date} min={formData.start_date || undefined} onChange={(e) => { const v = e.target.value; setFormData(prev => ({ ...prev, end_date: v })); }} />
                </div>
              </div>
              {formData.start_date && (
                <p className="text-sm text-slate-600 -mt-2">
                  Solicitas: <strong>{formatDateRange(formData.start_date, formData.end_date)}</strong>
                  {daysInRange(formData.start_date, formData.end_date) > 0 && ` (${daysText(daysInRange(formData.start_date, formData.end_date))})`}
                </p>
              )}
              <div>
                <Label>Adjuntar documento/foto (opcional)</Label>
                <div className="mt-2">
                  {(formData.attachment_uri || formData.attachment_url) ? (
                    <div className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg">
                      <ImageIcon className="w-5 h-5 text-green-600" />
                      <span className="text-sm text-gray-700 flex-1">Archivo adjunto</span>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setFormData(prev => ({ ...prev, attachment_url: '', attachment_uri: '' }))}>Quitar</Button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-red-500 hover:bg-red-50/50 transition-colors">
                      <Upload className="w-5 h-5 text-gray-500" />
                      <span className="text-sm text-gray-600">{uploadingFile ? 'Subiendo...' : 'Click para adjuntar foto/documento'}</span>
                      <input type="file" accept="image/*,.pdf" onChange={handleFileUpload} disabled={uploadingFile} className="hidden" />
                    </label>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={closeFormDialog}>Cancelar</Button>
                <Button type="submit" className="bg-red-600 hover:bg-red-700" disabled={createMutation.isPending || editMutation.isPending || uploadingFile}>
                  {editingRequest ? 'Guardar cambios' : 'Enviar solicitud'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        {/* Response Dialog */}
        <Dialog open={!!responseDialog} onOpenChange={(open) => { if (!open && !updateStatusMutation.isPending) { setResponseDialog(null); setResponseNotes(''); } }}>
          <DialogContent className="max-w-2xl !p-0 max-h-[90vh]">
            <div className="flex flex-col max-h-[90vh]">
              <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
                <DialogTitle>Detalles de la solicitud</DialogTitle>
              </DialogHeader>
              {responseDialog && (
                <div className="space-y-4 px-6 py-6 overflow-y-auto">
                  <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-lg">
                    <div><p className="text-sm text-slate-600">Solicitante</p><p className="font-medium">{responseDialog.employee_name}</p></div>
                    <div><p className="text-sm text-slate-600">Tipo</p><p className="font-medium">{requestTypeLabel(responseDialog.request_type)}</p></div>
                    <div><p className="text-sm text-slate-600">Estado</p><Badge className={cn("border mt-1", statusColors[responseDialog.status])}>{statusLabels[responseDialog.status]}</Badge></div>
                    <div><p className="text-sm text-slate-600">Fecha solicitud</p><p className="font-medium">{formatTimestampDate(responseDialog.created_date)}</p></div>
                  </div>
                  <div><Label className="text-base font-semibold">Asunto</Label><p className="mt-1 text-slate-700">{responseDialog.subject}</p></div>
                  <div><Label className="text-base font-semibold">Descripción</Label><p className="mt-1 text-slate-700 whitespace-pre-line">{responseDialog.description}</p></div>
                  {(responseDialog.start_date || responseDialog.end_date) && (
                    <div>
                      <Label className="text-base font-semibold">Periodo solicitado</Label>
                      <p className="mt-1 text-slate-700">
                        {formatDateRange(responseDialog.start_date, responseDialog.end_date)}
                        {daysInRange(responseDialog.start_date, responseDialog.end_date) > 0 && (
                          <span className="text-slate-500"> ({daysText(daysInRange(responseDialog.start_date, responseDialog.end_date))})</span>
                        )}
                      </p>
                    </div>
                  )}
                  {(responseDialog.attachment_uri || responseDialog.attachment_url) && (
                    <div>
                      <Label className="text-base font-semibold">Documento adjunto</Label>
                      <div className="mt-2">
                        <RequestAttachment uri={responseDialog.attachment_uri} legacyUrl={responseDialog.attachment_url} />
                      </div>
                    </div>
                  )}
                  {responseDialog.response_notes && (
                    <div className="p-4 bg-blue-50 rounded-lg">
                      <Label className="text-base font-semibold">Respuesta de RRHH</Label>
                      <p className="mt-1 text-slate-700 whitespace-pre-line">{responseDialog.response_notes}</p>
                      {responseDialog.response_date && <p className="text-xs text-slate-500 mt-2">Respondido el {formatTimestampDate(responseDialog.response_date)}</p>}
                    </div>
                  )}
                  {isRRHH && responseDialog.status === 'pendiente' && (
                    <div className="space-y-3">
                      <div>
                        <Label>Notas de respuesta (opcional)</Label>
                        <Textarea value={responseNotes} onChange={(e) => setResponseNotes(e.target.value)} placeholder="Agrega comentarios sobre tu decisión..." rows={3} />
                      </div>
                      <div className="flex justify-end gap-3">
                        <Button variant="outline" disabled={updateStatusMutation.isPending} onClick={() => updateStatusMutation.mutate({ id: responseDialog.id, status: 'rechazada', notes: responseNotes })} className="text-red-600 border-red-200 hover:bg-red-50">
                          <XCircle className="w-4 h-4 mr-2" />Rechazar
                        </Button>
                        <Button disabled={updateStatusMutation.isPending} onClick={() => updateStatusMutation.mutate({ id: responseDialog.id, status: 'aprobada', notes: responseNotes })} className="bg-green-600 hover:bg-green-700">
                          <CheckCircle2 className="w-4 h-4 mr-2" />Aprobar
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