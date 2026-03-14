import React, { useState, useMemo, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { User, TrendingDown, AlertTriangle, Pencil, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

const formatNum = (num) => {
  if (!num && num !== 0) return '0';
  return Number(num).toLocaleString('es-CO');
};

const parseDate = (dateStr) => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (!isNaN(d)) return d;
  const parts = dateStr.split('/');
  if (parts.length === 3) return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
  return null;
};

const getStartDate = (period) => {
  const now = new Date();
  if (period === '7d') return new Date(new Date().setDate(now.getDate() - 7));
  if (period === '30d') return new Date(new Date().setDate(now.getDate() - 30));
  if (period === '3m') return new Date(new Date().setMonth(now.getMonth() - 3));
  if (period === '6m') return new Date(new Date().setMonth(now.getMonth() - 6));
  if (period === '1y') return new Date(new Date().setFullYear(now.getFullYear() - 1));
  return null;
};

const currentMonth = format(new Date(), 'yyyy-MM');

const statusConfig = {
  pendiente_firma: { label: 'Pendiente firma', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  firmado: { label: 'Firmado', color: 'bg-blue-100 text-blue-700', icon: CheckCircle2 },
  aprobado: { label: 'Aprobado', color: 'bg-green-100 text-green-700', icon: ShieldCheck },
};

export default function PersonalDashboard() {
  const [period, setPeriod] = useState('30d');
  const [assignDialog, setAssignDialog] = useState(null); // { email, name, currentAssignment }
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetMonth, setBudgetMonth] = useState(currentMonth);
  const [budgetNotes, setBudgetNotes] = useState('');
  const queryClient = useQueryClient();

  const [currentUser, setCurrentUser] = useState(null);
  React.useEffect(() => { base44.auth.me().then(setCurrentUser); }, []);

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => base44.entities.Invoice.list('-created_date')
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list()
  });

  const { data: budgetAssignments = [] } = useQuery({
    queryKey: ['budget-assignments'],
    queryFn: () => base44.entities.BudgetAssignment.list('-created_date')
  });

  const createAssignmentMutation = useMutation({
    mutationFn: (data) => base44.entities.BudgetAssignment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['budget-assignments']);
      toast.success('Presupuesto asignado. El empleado deberá firmarlo.');
      setAssignDialog(null);
    }
  });

  const updateAssignmentMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.BudgetAssignment.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['budget-assignments']);
      toast.success('Actualizado correctamente');
      setAssignDialog(null);
    }
  });

  const filtered = useMemo(() => {
    let list = invoices.filter(inv => inv.uploaded_by_email);
    if (period !== 'all') {
      const start = getStartDate(period);
      if (start) {
        list = list.filter(inv => {
          const d = parseDate(inv.date) || new Date(inv.created_date);
          return d && d >= start;
        });
      }
    }
    return list;
  }, [invoices, period]);

  const currentMonthByPerson = useMemo(() => {
    const now = new Date();
    const map = {};
    invoices.filter(inv => inv.uploaded_by_email).forEach(inv => {
      const d = parseDate(inv.date) || new Date(inv.created_date);
      if (!d || d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return;
      const email = inv.uploaded_by_email;
      if (!map[email]) map[email] = 0;
      map[email] += Number(inv.total) || 0;
    });
    return map;
  }, [invoices]);

  const byPerson = useMemo(() => {
    const map = {};
    filtered.forEach(inv => {
      const email = inv.uploaded_by_email;
      if (!map[email]) {
        map[email] = { email, name: inv.uploaded_by_name || email, total: 0, count: 0 };
      }
      map[email].total += Number(inv.total) || 0;
      map[email].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [filtered]);

  const getActiveBudget = (email) => {
    // Get the latest assignment for this person for the current or selected month
    return budgetAssignments
      .filter(b => b.user_email === email)
      .sort((a, b) => b.created_date?.localeCompare(a.created_date))[0] || null;
  };

  const openAssignDialog = (email, name) => {
    const current = getActiveBudget(email);
    setAssignDialog({ email, name, current });
    setBudgetAmount(current?.amount || '');
    setBudgetMonth(current?.month || currentMonth);
    setBudgetNotes('');
  };

  const handleSaveAssignment = () => {
    if (!budgetAmount || !budgetMonth) { toast.error('Completa monto y mes'); return; }
    createAssignmentMutation.mutate({
      user_email: assignDialog.email,
      user_name: assignDialog.name,
      amount: Number(budgetAmount),
      month: budgetMonth,
      status: 'pendiente_firma',
      assigned_by_name: currentUser?.full_name || '',
      assigned_by_email: currentUser?.email || '',
      notes: budgetNotes,
    });
  };

  const handleApprove = (assignment) => {
    updateAssignmentMutation.mutate({
      id: assignment.id,
      data: {
        status: 'aprobado',
        approved_by_name: currentUser?.full_name || '',
        approved_by_email: currentUser?.email || '',
        approved_date: new Date().toISOString(),
      }
    });
  };

  const totalSpent = byPerson.reduce((s, p) => s + p.total, 0);

  return (
    <div className="space-y-6">
      {/* Filter */}
      <Card>
        <CardContent className="py-4">
          <div className="flex items-center gap-4 flex-wrap">
            <Label className="text-sm text-slate-500 shrink-0">Período:</Label>
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Últimos 7 días</SelectItem>
                <SelectItem value="30d">Últimos 30 días</SelectItem>
                <SelectItem value="3m">Últimos 3 meses</SelectItem>
                <SelectItem value="6m">Últimos 6 meses</SelectItem>
                <SelectItem value="1y">Último año</SelectItem>
                <SelectItem value="all">Todo el tiempo</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 mb-1">Total gastado (período)</p>
                <p className="text-2xl font-bold text-slate-900">${formatNum(totalSpent)}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                <TrendingDown className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 mb-1">Personas con facturas</p>
                <p className="text-2xl font-bold text-slate-900">{byPerson.length}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <User className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Person cards */}
      {byPerson.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-slate-400">
            <User className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No hay facturas con datos de persona en este período</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {byPerson.map(({ email, name, total, count }) => {
            const budget = getActiveBudget(email);
            const spentThisMonth = currentMonthByPerson[email] || 0;
            const monthlyBudget = budget?.status === 'aprobado' ? budget.amount : 0;
            const budgetPct = monthlyBudget > 0 ? Math.min((spentThisMonth / monthlyBudget) * 100, 100) : 0;
            const statusCfg = budget ? statusConfig[budget.status] : null;
            const StatusIcon = statusCfg?.icon;

            return (
              <Card key={email} className="border-0 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex items-start gap-3 mb-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center shrink-0">
                      <User className="w-5 h-5 text-slate-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{name}</p>
                      <p className="text-xs text-slate-400 truncate">{email}</p>
                    </div>
                    <Button size="sm" variant="outline" className="shrink-0" onClick={() => openAssignDialog(email, name)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  <div className="space-y-1.5 mb-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Gastado (período)</span>
                      <span className="font-semibold text-slate-800">${formatNum(total)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">N° facturas</span>
                      <span className="font-semibold text-slate-800">{count}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Gastado este mes</span>
                      <span className="font-semibold text-slate-800">${formatNum(spentThisMonth)}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100">
                    {budget ? (
                      <>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-slate-500">Presupuesto: <span className="font-semibold text-slate-700">${formatNum(budget.amount)}</span></span>
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium ${statusCfg?.color}`}>
                            {StatusIcon && <StatusIcon className="w-3 h-3" />}
                            {statusCfg?.label}
                          </span>
                        </div>

                        {/* Workflow steps */}
                        <div className="flex items-center gap-1 mb-2">
                          <div className={`flex-1 text-center text-xs py-1 rounded ${budget.status === 'pendiente_firma' ? 'bg-yellow-100 text-yellow-700 font-semibold' : 'bg-slate-100 text-slate-400 line-through'}`}>
                            Asignado
                          </div>
                          <div className="text-slate-300 text-xs">→</div>
                          <div className={`flex-1 text-center text-xs py-1 rounded ${budget.status === 'firmado' ? 'bg-blue-100 text-blue-700 font-semibold' : budget.status === 'aprobado' ? 'bg-slate-100 text-slate-400 line-through' : 'bg-slate-50 text-slate-400'}`}>
                            Firmado
                          </div>
                          <div className="text-slate-300 text-xs">→</div>
                          <div className={`flex-1 text-center text-xs py-1 rounded ${budget.status === 'aprobado' ? 'bg-green-100 text-green-700 font-semibold' : 'bg-slate-50 text-slate-400'}`}>
                            Aprobado
                          </div>
                        </div>

                        {/* Admin can approve if signed */}
                        {budget.status === 'firmado' && (
                          <Button
                            size="sm"
                            className="w-full bg-green-600 hover:bg-green-700 gap-1 mt-1"
                            onClick={() => handleApprove(budget)}
                            disabled={updateAssignmentMutation.isPending}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Autorizar presupuesto
                          </Button>
                        )}

                        {budget.status === 'aprobado' && monthlyBudget > 0 && (
                          <>
                            <div className="flex justify-between text-xs text-slate-500 mb-1">
                              <span>Uso del mes</span>
                              <span className={budgetPct >= 100 ? 'text-red-600 font-semibold' : ''}>
                                ${formatNum(spentThisMonth)} / ${formatNum(monthlyBudget)}
                              </span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                              <div
                                className={`h-2 rounded-full transition-all ${budgetPct >= 100 ? 'bg-red-500' : budgetPct >= 80 ? 'bg-amber-500' : 'bg-green-500'}`}
                                style={{ width: `${budgetPct}%` }}
                              />
                            </div>
                            {budgetPct >= 80 && (
                              <div className="flex items-center gap-1 mt-1 text-xs text-amber-600">
                                <AlertTriangle className="w-3 h-3" />
                                {budgetPct >= 100 ? 'Presupuesto excedido' : 'Cerca del límite'}
                              </div>
                            )}
                          </>
                        )}
                      </>
                    ) : (
                      <Button size="sm" variant="outline" className="w-full gap-1" onClick={() => openAssignDialog(email, name)}>
                        <Pencil className="w-3.5 h-3.5" />
                        Asignar presupuesto
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Assign Budget Dialog */}
      <Dialog open={!!assignDialog} onOpenChange={() => setAssignDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Asignar presupuesto — {assignDialog?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {assignDialog?.current && (
              <div className={`p-3 rounded-lg text-sm ${statusConfig[assignDialog.current.status]?.color}`}>
                Presupuesto actual ({assignDialog.current.month}): <strong>${formatNum(assignDialog.current.amount)}</strong> — {statusConfig[assignDialog.current.status]?.label}
              </div>
            )}
            <div>
              <Label>Mes de aplicación</Label>
              <Input type="month" value={budgetMonth} onChange={e => setBudgetMonth(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Monto del presupuesto (COP)</Label>
              <Input type="number" min="0" placeholder="Ej: 500000" value={budgetAmount} onChange={e => setBudgetAmount(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Notas (opcional)</Label>
              <Input placeholder="Observaciones..." value={budgetNotes} onChange={e => setBudgetNotes(e.target.value)} className="mt-1" />
            </div>
            <p className="text-xs text-slate-500 bg-slate-50 rounded p-3">
              Al guardar, se enviará al empleado para que lo <strong>firme</strong>. Después deberás <strong>autorizarlo</strong> para que quede vigente.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setAssignDialog(null)}>Cancelar</Button>
              <Button className="bg-red-600 hover:bg-red-700" onClick={handleSaveAssignment} disabled={createAssignmentMutation.isPending}>
                Asignar y enviar a firma
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}