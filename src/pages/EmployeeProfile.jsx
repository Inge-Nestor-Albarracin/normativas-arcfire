import React, { useState, useEffect } from 'react';
import { parseDateOnly } from '@/lib/dates';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Umbrella, FileText, CalendarCheck, Clock, User,
  Pencil, Plus, Trash2, ChevronLeft, ChevronRight, AlertCircle, Upload, Receipt, Wallet, CheckCircle2
} from 'lucide-react';
import { toast } from 'sonner';
import BudgetSignature from '@/components/facturas/BudgetSignature';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, isSameMonth, parseISO, addMonths, subMonths } from 'date-fns';
import { es } from 'date-fns/locale';

export default function EmployeeProfile() {
  const [currentUser, setCurrentUser] = useState(null);
  const [targetUser, setTargetUser] = useState(null);
  const [calendarMonth, setCalendarMonth] = useState(new Date());
  const [isBudgetDialogOpen, setIsBudgetDialogOpen] = useState(false);
  const [monthlyBudget, setMonthlyBudget] = useState('');
  const [isVacationDialogOpen, setIsVacationDialogOpen] = useState(false);
  const [isTimeDebtDialogOpen, setIsTimeDebtDialogOpen] = useState(false);
  const [isDescriptiveDialogOpen, setIsDescriptiveDialogOpen] = useState(false);
  const [vacationDays, setVacationDays] = useState('');
  const [timeDebtForm, setTimeDebtForm] = useState({ date: '', minutes: '', reason: '' });
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const queryClient = useQueryClient();

  const urlParams = new URLSearchParams(window.location.search);
  const profileEmail = urlParams.get('email');

  useEffect(() => {
    const load = async () => {
      const me = await base44.auth.me();
      setCurrentUser(me);
    };
    load();
  }, []);

  const isAdmin = currentUser?.role === 'admin';
  // Solo un administrador puede ver el perfil de otra persona (?email=...).
  const viewingEmail = (isAdmin && profileEmail) || currentUser?.email;

  const { data: allUsers = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
    enabled: !!currentUser
  });

  useEffect(() => {
    if (allUsers.length > 0 && viewingEmail) {
      const found = allUsers.find(u => u.email === viewingEmail);
      setTargetUser(found || null);
    }
  }, [allUsers, viewingEmail]);

  const { data: profiles = [] } = useQuery({
    queryKey: ['employee-profile', viewingEmail],
    queryFn: () => base44.entities.EmployeeProfile.filter({ user_email: viewingEmail }),
    enabled: !!viewingEmail
  });

  const { data: requests = [] } = useQuery({
    queryKey: ['requests-profile', viewingEmail],
    queryFn: () => base44.entities.Request.filter({ employee_email: viewingEmail }),
    enabled: !!viewingEmail
  });

  const { data: myInvoices = [] } = useQuery({
    queryKey: ['invoices-profile', viewingEmail],
    queryFn: () => base44.entities.Invoice.filter({ uploaded_by_email: viewingEmail }),
    enabled: !!viewingEmail
  });

  const { data: timeDebts = [] } = useQuery({
    queryKey: ['time-debts', viewingEmail],
    queryFn: () => base44.entities.TimeDebt.filter({ user_email: viewingEmail }),
    enabled: !!viewingEmail
  });

  const profile = profiles[0];

  const updateProfileMutation = useMutation({
    mutationFn: async (data) => {
      if (profile) {
        return base44.entities.EmployeeProfile.update(profile.id, data);
      } else {
        return base44.entities.EmployeeProfile.create({ user_email: viewingEmail, ...data });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['employee-profile', viewingEmail]);
      toast.success('Perfil actualizado');
      setIsVacationDialogOpen(false);
      setIsDescriptiveDialogOpen(false);
    }
  });

  const createTimeDebtMutation = useMutation({
    mutationFn: (data) => base44.entities.TimeDebt.create({ user_email: viewingEmail, ...data }),
    onSuccess: () => {
      queryClient.invalidateQueries(['time-debts', viewingEmail]);
      toast.success('Registro de tiempo añadido');
      setIsTimeDebtDialogOpen(false);
      setTimeDebtForm({ date: '', minutes: '', reason: '' });
    }
  });

  const deleteTimeDebtMutation = useMutation({
    mutationFn: (id) => base44.entities.TimeDebt.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['time-debts', viewingEmail]);
      toast.success('Registro eliminado');
    }
  });

  const handlePdfUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadingPdf(true);
    const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
    await updateProfileMutation.mutateAsync({ job_description_url: file_url, job_description_name: file.name });
    setUploadingPdf(false);
  };

  const totalDebtMinutes = timeDebts.reduce((sum, t) => sum + (t.minutes || 0), 0);

  // Calendar helpers
  const monthStart = startOfMonth(calendarMonth);
  const monthEnd = endOfMonth(calendarMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
  const startPadding = getDay(monthStart); // 0=Sun

  const debtByDate = {};
  timeDebts.forEach(t => {
    if (t.date) debtByDate[t.date] = (debtByDate[t.date] || 0) + t.minutes;
  });

  const requestTypeLabels = {
    dia_libre: 'Día libre',
    horas_extra: 'Horas extra',
    asistencia_medica: 'Asistencia médica',
    falta_justificada: 'Falta justificada',
    permiso_personal: 'Permiso personal',
    otro: 'Otro'
  };

  const statusColors = {
    pendiente: 'bg-yellow-100 text-yellow-700',
    aprobada: 'bg-green-100 text-green-700',
    rechazada: 'bg-red-100 text-red-700'
  };

  if (!currentUser || !viewingEmail) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          {isAdmin && profileEmail && (
            <Button variant="outline" size="sm" onClick={() => window.history.back()}>
              <ChevronLeft className="w-4 h-4 mr-1" /> Volver
            </Button>
          )}
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-red-100 to-red-200 flex items-center justify-center">
            <User className="w-8 h-8 text-red-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{targetUser?.full_name || viewingEmail}</h1>
            <p className="text-slate-500">{targetUser?.position || 'Sin cargo asignado'}</p>
            <p className="text-sm text-slate-400">{viewingEmail}</p>
          </div>
        </div>

        <Tabs defaultValue="vacaciones">
          <TabsList className="mb-6 w-full overflow-x-auto">
            <TabsTrigger value="vacaciones" className="gap-1.5">
              <Umbrella className="w-4 h-4" /> Vacaciones
            </TabsTrigger>
            <TabsTrigger value="descriptivo" className="gap-1.5">
              <FileText className="w-4 h-4" /> Descriptivo
            </TabsTrigger>
            <TabsTrigger value="permisos" className="gap-1.5">
              <CalendarCheck className="w-4 h-4" /> Permisos
            </TabsTrigger>
            <TabsTrigger value="tiempo" className="gap-1.5">
              <Clock className="w-4 h-4" /> Tiempo Debe
            </TabsTrigger>
            <TabsTrigger value="facturas" className="gap-1.5">
              <Receipt className="w-4 h-4" /> Facturas
            </TabsTrigger>
          </TabsList>

          {/* VACACIONES */}
          <TabsContent value="vacaciones">
            <Card className="border-0 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Umbrella className="w-5 h-5 text-blue-500" />
                  Días de Vacaciones
                </CardTitle>
                {isAdmin && (
                  <Button size="sm" onClick={() => { setVacationDays(profile?.vacation_days || ''); setIsVacationDialogOpen(true); }}>
                    <Pencil className="w-4 h-4 mr-1" /> Editar
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-center py-12">
                  <div className="text-center">
                    <div className="text-7xl font-bold text-blue-600 mb-2">
                      {profile?.vacation_days ?? '-'}
                    </div>
                    <p className="text-slate-500 text-lg">días disponibles</p>
                    {!profile?.vacation_days && (
                      <p className="text-slate-400 text-sm mt-2">RRHH aún no ha asignado días de vacaciones</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* DESCRIPTIVO */}
          <TabsContent value="descriptivo">
            <Card className="border-0 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <FileText className="w-5 h-5 text-purple-500" />
                  Descriptivo del Cargo
                </CardTitle>
                {isAdmin && (
                  <Button size="sm" onClick={() => setIsDescriptiveDialogOpen(true)}>
                    <Upload className="w-4 h-4 mr-1" /> Subir PDF
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {profile?.job_description_url ? (
                  <div className="flex items-center gap-4 p-4 bg-purple-50 rounded-xl border border-purple-100">
                    <FileText className="w-10 h-10 text-purple-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-800 truncate">{profile.job_description_name || 'Descriptivo del cargo'}</p>
                      <p className="text-sm text-slate-500">Documento del cargo y responsabilidades</p>
                    </div>
                    <div className="flex gap-2">
                      <a href={profile.job_description_url} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm">Ver PDF</Button>
                      </a>
                      {isAdmin && (
                        <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => updateProfileMutation.mutate({ job_description_url: null, job_description_name: null })}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-12 text-slate-400">
                    <FileText className="w-12 h-12 mx-auto mb-3 opacity-40" />
                    <p>No hay descriptivo del cargo subido todavía</p>
                    {isAdmin && <p className="text-sm mt-1">Usa el botón "Subir PDF" para añadirlo</p>}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* PERMISOS */}
          <TabsContent value="permisos">
            <Card className="border-0 shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <CalendarCheck className="w-5 h-5 text-green-500" />
                  Historial de Permisos y Solicitudes
                </CardTitle>
              </CardHeader>
              <CardContent>
                {requests.length === 0 ? (
                  <div className="text-center py-12 text-slate-400">
                    <CalendarCheck className="w-12 h-12 mx-auto mb-3 opacity-40" />
                    <p>No hay solicitudes registradas</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div key={req.id} className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 hover:bg-slate-50">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-slate-800">{req.subject}</span>
                            <Badge variant="outline" className="text-xs">{requestTypeLabels[req.request_type] || req.request_type}</Badge>
                          </div>
                          <p className="text-sm text-slate-500 mt-0.5 line-clamp-1">{req.description}</p>
                          {(req.start_date || req.end_date) && (
                            <p className="text-xs text-slate-400 mt-1">
                              {req.start_date} {req.end_date && req.end_date !== req.start_date ? `→ ${req.end_date}` : ''}
                            </p>
                          )}
                        </div>
                        <Badge className={statusColors[req.status] || 'bg-slate-100 text-slate-600'}>
                          {req.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TIEMPO DEBE */}
          <TabsContent value="tiempo">
            <div className="space-y-6">
              {/* Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
...
              </div>

              {/* Records list + add button */}
              <Card className="border-0 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Registros</CardTitle>
                  {isAdmin && (
                    <Button size="sm" onClick={() => setIsTimeDebtDialogOpen(true)}>
                      <Plus className="w-4 h-4 mr-1" /> Añadir registro
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {timeDebts.length === 0 ? (
                    <p className="text-center text-slate-400 py-8">No hay registros de tiempo</p>
                  ) : (
                    <div className="space-y-2">
                      {[...timeDebts].sort((a, b) => b.date?.localeCompare(a.date)).map((t) => (
                        <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{t.date}</p>
                            <p className="text-xs text-slate-500">{t.reason || 'Sin descripción'}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`font-semibold text-sm ${t.minutes > 0 ? 'text-red-600' : 'text-green-600'}`}>
                              {t.minutes > 0 ? '+' : ''}{t.minutes} min
                            </span>
                            {isAdmin && (
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-red-500"
                                onClick={() => deleteTimeDebtMutation.mutate(t.id)}>
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Calendar */}
              <Card className="border-0 shadow-sm">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-base">Calendario del mes</CardTitle>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" onClick={() => setCalendarMonth(subMonths(calendarMonth, 1))}>
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    <span className="text-sm font-medium capitalize min-w-[120px] text-center">
                      {format(calendarMonth, 'MMMM yyyy', { locale: es })}
                    </span>
                    <Button variant="ghost" size="icon" onClick={() => setCalendarMonth(addMonths(calendarMonth, 1))}>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-7 gap-1 text-center text-xs text-slate-400 mb-2">
                    {['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'].map(d => (
                      <div key={d} className="py-1 font-medium">{d}</div>
                    ))}
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: startPadding }).map((_, i) => <div key={`pad-${i}`} />)}
                    {days.map((day) => {
                      const dateStr = format(day, 'yyyy-MM-dd');
                      const debt = debtByDate[dateStr];
                      return (
                        <div
                          key={dateStr}
                          className={`aspect-square flex flex-col items-center justify-center rounded-lg text-xs p-1 ${
                            debt > 0 ? 'bg-red-100 text-red-700 font-semibold' :
                            debt < 0 ? 'bg-green-100 text-green-700 font-semibold' :
                            'text-slate-600'
                          }`}
                        >
                          <span>{format(day, 'd')}</span>
                          {debt && <span className="text-[9px] mt-0.5">{debt}m</span>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-4 mt-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-100 inline-block" /> Tiempo debe</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-100 inline-block" /> A favor</span>
                  </div>
                </CardContent>
              </Card>

            </div>
          </TabsContent>
          {/* FACTURAS */}
          <TabsContent value="facturas">
            <div className="space-y-6">
              {/* Budget summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="border-0 shadow-sm">
                  <CardContent className="py-5 text-center">
                    <p className="text-xs text-slate-500 mb-1">Total gastado (histórico)</p>
                    <p className="text-3xl font-bold text-slate-900">
                      ${myInvoices.reduce((s, i) => s + (Number(i.total) || 0), 0).toLocaleString('es-CO')}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">{myInvoices.length} facturas emitidas</p>
                  </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                  <CardContent className="py-5 text-center">
                    <p className="text-xs text-slate-500 mb-1">Gastado este mes</p>
                    <p className="text-3xl font-bold text-red-600">
                      ${(() => {
                        const now = new Date();
                        return myInvoices.filter(inv => {
                          const d = parseDateOnly(inv.date) || new Date(inv.created_date);
                          return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
                        }).reduce((s, i) => s + (Number(i.total) || 0), 0).toLocaleString('es-CO');
                      })()}
                    </p>
                  </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                  <CardContent className="py-5">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <p className="text-xs text-slate-500">Presupuesto mensual</p>
                        <p className="text-3xl font-bold text-slate-900">
                          ${(profile?.monthly_budget || 0).toLocaleString('es-CO')}
                        </p>
                      </div>
                      {isAdmin && (
                        <Button size="sm" variant="outline" onClick={() => { setMonthlyBudget(profile?.monthly_budget || ''); setIsBudgetDialogOpen(true); }}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                    {!profile?.monthly_budget && (
                      <p className="text-xs text-slate-400">Sin presupuesto asignado</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Budget signature flow */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-amber-500" />
                  Presupuestos asignados
                </h3>
                <BudgetSignature userEmail={viewingEmail} userName={targetUser?.full_name} isAdmin={isAdmin} />
              </div>

              {/* Invoices list */}
              <Card className="border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-red-500" />
                    Facturas emitidas
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {myInvoices.length === 0 ? (
                    <div className="text-center py-10 text-slate-400">
                      <Receipt className="w-10 h-10 mx-auto mb-3 opacity-30" />
                      <p>No hay facturas emitidas por esta persona</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {[...myInvoices].sort((a, b) => (b.date || '').localeCompare(a.date || '')).map(inv => (
                        <div key={inv.id} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                          <div>
                            <p className="text-sm font-medium text-slate-800">{inv.supplier_name || 'Sin proveedor'}</p>
                            <p className="text-xs text-slate-500">{inv.date || '-'} {inv.invoice_number ? `· N° ${inv.invoice_number}` : ''}</p>
                          </div>
                          <span className="font-semibold text-sm text-slate-800">
                            ${(Number(inv.total) || 0).toLocaleString('es-CO')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Vacation Dialog */}
      <Dialog open={isVacationDialogOpen} onOpenChange={setIsVacationDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar días de vacaciones</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Días disponibles</Label>
              <Input type="number" min="0" value={vacationDays} onChange={(e) => setVacationDays(e.target.value)} placeholder="Ej: 15" />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsVacationDialogOpen(false)}>Cancelar</Button>
              <Button className="bg-red-600 hover:bg-red-700" onClick={() => updateProfileMutation.mutate({ vacation_days: Number(vacationDays) })}>
                Guardar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* PDF Dialog */}
      <Dialog open={isDescriptiveDialogOpen} onOpenChange={setIsDescriptiveDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Subir descriptivo del cargo</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Label>Seleccionar PDF</Label>
            <input type="file" accept=".pdf" onChange={handlePdfUpload} className="w-full text-sm" disabled={uploadingPdf} />
            {uploadingPdf && <p className="text-sm text-slate-500">Subiendo archivo...</p>}
          </div>
        </DialogContent>
      </Dialog>

      {/* Budget Dialog */}
      <Dialog open={isBudgetDialogOpen} onOpenChange={setIsBudgetDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar presupuesto mensual</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Presupuesto mensual (COP)</Label>
              <Input type="number" min="0" value={monthlyBudget} onChange={(e) => setMonthlyBudget(e.target.value)} placeholder="Ej: 500000" />
              <p className="text-xs text-slate-400 mt-1">Presupuesto asignado para caja menor de esta persona</p>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsBudgetDialogOpen(false)}>Cancelar</Button>
              <Button className="bg-red-600 hover:bg-red-700" onClick={() => { updateProfileMutation.mutate({ monthly_budget: Number(monthlyBudget) }); setIsBudgetDialogOpen(false); }}>
                Guardar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Time Debt Dialog */}
      <Dialog open={isTimeDebtDialogOpen} onOpenChange={setIsTimeDebtDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Añadir registro de tiempo</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Fecha</Label>
              <Input type="date" value={timeDebtForm.date} onChange={(e) => setTimeDebtForm({ ...timeDebtForm, date: e.target.value })} />
            </div>
            <div>
              <Label>Minutos (positivo = debe, negativo = a favor)</Label>
              <Input type="number" placeholder="Ej: 30" value={timeDebtForm.minutes} onChange={(e) => setTimeDebtForm({ ...timeDebtForm, minutes: e.target.value })} />
            </div>
            <div>
              <Label>Razón</Label>
              <Input placeholder="Ej: Llegó 30 min tarde" value={timeDebtForm.reason} onChange={(e) => setTimeDebtForm({ ...timeDebtForm, reason: e.target.value })} />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setIsTimeDebtDialogOpen(false)}>Cancelar</Button>
              <Button className="bg-red-600 hover:bg-red-700" onClick={() => createTimeDebtMutation.mutate({ ...timeDebtForm, minutes: Number(timeDebtForm.minutes) })}>
                Guardar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}