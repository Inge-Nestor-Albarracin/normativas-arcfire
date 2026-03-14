import React, { useState, useMemo } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { User, TrendingDown, Receipt, AlertTriangle } from 'lucide-react';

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

export default function PersonalDashboard() {
  const [period, setPeriod] = useState('30d');

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => base44.entities.Invoice.list('-created_date')
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ['all-employee-profiles'],
    queryFn: () => base44.entities.EmployeeProfile.list()
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list()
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

  const getProfile = (email) => profiles.find(p => p.user_email === email);
  const getUser = (email) => users.find(u => u.email === email);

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
            <p className="text-sm mt-1">Las facturas nuevas quedarán registradas con el emisor automáticamente</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {byPerson.map(({ email, name, total, count }) => {
            const profile = getProfile(email);
            const userData = getUser(email);
            const monthlyBudget = profile?.monthly_budget || 0;
            const spentThisMonth = currentMonthByPerson[email] || 0;
            const budgetPct = monthlyBudget > 0 ? Math.min((spentThisMonth / monthlyBudget) * 100, 100) : 0;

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
                      {userData?.position && <p className="text-xs text-slate-500">{userData.position}</p>}
                    </div>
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

                  {monthlyBudget > 0 ? (
                    <div className="pt-3 border-t border-slate-100">
                      <div className="flex justify-between text-xs text-slate-500 mb-1.5">
                        <span>Presupuesto mensual</span>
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
                        <div className="flex items-center gap-1 mt-1.5 text-xs text-amber-600">
                          <AlertTriangle className="w-3 h-3" />
                          {budgetPct >= 100 ? 'Presupuesto excedido' : 'Cerca del límite'}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-slate-100">
                      <p className="text-xs text-slate-400 text-center">Sin presupuesto asignado</p>
                      <p className="text-xs text-slate-400 text-center">Asígnalo desde el perfil del empleado</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}