import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingDown, DollarSign, Receipt, Users, Wallet, AlertTriangle, Save } from 'lucide-react';

const formatNum = (num) => {
  if (!num && num !== 0) return '0';
  return Number(num).toLocaleString('es-CO');
};

const parseDate = (dateStr) => {
  if (!dateStr) return null;
  // Try different formats
  const d = new Date(dateStr);
  if (!isNaN(d)) return d;
  // Try dd/mm/yyyy
  const parts = dateStr.split('/');
  if (parts.length === 3) return new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
  return null;
};

const getStartDate = (period) => {
  const now = new Date();
  if (period === '7d') return new Date(now.setDate(now.getDate() - 7));
  if (period === '30d') return new Date(now.setDate(now.getDate() - 30));
  if (period === '3m') return new Date(now.setMonth(now.getMonth() - 3));
  if (period === '6m') return new Date(now.setMonth(now.getMonth() - 6));
  if (period === '1y') return new Date(now.setFullYear(now.getFullYear() - 1));
  return null; // 'all'
};

export default function FacturasDashboard({ invoices }) {
  const [period, setPeriod] = useState('30d');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [budget, setBudget] = useState(() => localStorage.getItem('cajaMenorBudget') || '');
  const [budgetSaved, setBudgetSaved] = useState(false);

  const saveBudget = () => {
    localStorage.setItem('cajaMenorBudget', budget);
    setBudgetSaved(true);
    setTimeout(() => setBudgetSaved(false), 2000);
  };

  // ---- FILTERED FOR TOP TWO SECTIONS (period OR custom range + supplier) ----
  const filtered = useMemo(() => {
    let list = [...invoices];

    // Period filter (only if no custom dates)
    if (!dateFrom && !dateTo && period !== 'all') {
      const start = getStartDate(period);
      if (start) {
        list = list.filter(inv => {
          const d = new Date(inv.upload_date || inv.created_date);
          return d && d >= start;
        });
      }
    }

    // Custom date range
    if (dateFrom) {
      const from = new Date(dateFrom);
      list = list.filter(inv => {
        const d = new Date(inv.upload_date || inv.created_date);
        return d && d >= from;
      });
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59);
      list = list.filter(inv => {
        const d = new Date(inv.upload_date || inv.created_date);
        return d && d <= to;
      });
    }

    // Supplier filter
    if (supplierFilter) {
      list = list.filter(inv =>
        (inv.supplier_name || '').toLowerCase().includes(supplierFilter.toLowerCase())
      );
    }

    return list;
  }, [invoices, period, supplierFilter, dateFrom, dateTo]);

  // ---- CAJA MENOR: uses ALL invoices of current calendar month ----
  const currentMonthInvoices = useMemo(() => {
    const now = new Date();
    return invoices.filter(inv => {
      const d = new Date(inv.upload_date || inv.created_date);
      return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
  }, [invoices]);

  const totalFiltered = filtered.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
  const countFiltered = filtered.length;

  // Group by supplier
  const bySupplier = useMemo(() => {
    const map = {};
    filtered.forEach(inv => {
      const key = inv.supplier_name || 'Sin nombre';
      if (!map[key]) map[key] = 0;
      map[key] += Number(inv.total) || 0;
    });
    return Object.entries(map)
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [filtered]);

  // Group by week/month for chart
  const chartData = useMemo(() => {
    const map = {};
    filtered.forEach(inv => {
      const d = new Date(inv.upload_date || inv.created_date);
      if (!d) return;
      let key;
      if (period === '7d' || period === '30d') {
        key = `${d.getDate()}/${d.getMonth() + 1}`;
      } else {
        key = `${d.getMonth() + 1}/${d.getFullYear()}`;
      }
      if (!map[key]) map[key] = 0;
      map[key] += Number(inv.total) || 0;
    });
    return Object.entries(map).map(([label, total]) => ({ label, total }));
  }, [filtered, period]);

  // Caja menor
  const budgetNum = Number(budget) || 0;
  const spentThisMonth = currentMonthInvoices.reduce((sum, inv) => sum + (Number(inv.total) || 0), 0);
  const remaining = budgetNum - spentThisMonth;
  const budgetPercent = budgetNum > 0 ? Math.min((spentThisMonth / budgetNum) * 100, 100) : 0;

  // Unique suppliers for reference
  const uniqueSuppliers = [...new Set(invoices.map(i => i.supplier_name).filter(Boolean))];

  return (
    <div className="space-y-8">

      {/* === FILTERS === */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base text-slate-700 flex items-center gap-2">
            <TrendingDown className="w-4 h-4 text-red-600" />
            Filtros de análisis
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Intervalo rápido</Label>
              <Select value={period} onValueChange={(v) => { setPeriod(v); setDateFrom(''); setDateTo(''); }}>
                <SelectTrigger>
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
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Desde</Label>
              <Input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPeriod('all'); }} className="h-9" />
            </div>
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Hasta</Label>
              <Input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPeriod('all'); }} className="h-9" />
            </div>
            <div>
              <Label className="text-xs text-slate-500 mb-1 block">Filtrar por proveedor</Label>
              <Input
                placeholder="Buscar proveedor..."
                value={supplierFilter}
                onChange={e => setSupplierFilter(e.target.value)}
                className="h-9"
                list="suppliers-list"
              />
              <datalist id="suppliers-list">
                {uniqueSuppliers.map(s => <option key={s} value={s} />)}
              </datalist>
            </div>
          </div>
          {(dateFrom || dateTo || supplierFilter) && (
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 text-xs text-slate-500"
              onClick={() => { setDateFrom(''); setDateTo(''); setSupplierFilter(''); setPeriod('30d'); }}
            >
              Limpiar filtros
            </Button>
          )}
        </CardContent>
      </Card>

      {/* === STATS CARDS === */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 mb-1">Total gastado</p>
                <p className="text-2xl font-bold text-slate-900">${formatNum(totalFiltered)}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                <DollarSign className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 mb-1">Facturas en el período</p>
                <p className="text-2xl font-bold text-slate-900">{countFiltered}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center">
                <Receipt className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 mb-1">Promedio por factura</p>
                <p className="text-2xl font-bold text-slate-900">
                  ${formatNum(countFiltered > 0 ? Math.round(totalFiltered / countFiltered) : 0)}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center">
                <TrendingDown className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* === CHART + BY SUPPLIER === */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-700">Flujo de gasto en el tiempo</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <div className="flex items-center justify-center h-40 text-slate-400 text-sm">Sin datos para el período</div>
            ) : (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(val) => [`$${formatNum(val)}`, 'Total']} />
                  <Bar dataKey="total" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* By Supplier */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <Users className="w-4 h-4 text-red-600" />
              Gasto por proveedor
            </CardTitle>
          </CardHeader>
          <CardContent>
            {bySupplier.length === 0 ? (
              <div className="flex items-center justify-center h-40 text-slate-400 text-sm">Sin datos</div>
            ) : (
              <div className="space-y-3">
                {bySupplier.map(({ name, total }) => {
                  const pct = totalFiltered > 0 ? (total / totalFiltered) * 100 : 0;
                  return (
                    <div key={name}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-slate-700 font-medium truncate max-w-[60%]">{name}</span>
                        <span className="text-slate-900 font-semibold">${formatNum(total)}</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2">
                        <div
                          className="bg-red-500 h-2 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">{pct.toFixed(1)}% del total</p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* === CAJA MENOR (independent) === */}
      <Card className="border-2 border-dashed border-amber-300 bg-amber-50">
        <CardHeader>
          <CardTitle className="text-base text-amber-800 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-amber-600" />
            Caja Menor — Presupuesto mensual
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <Label className="text-xs text-amber-700 mb-1 block font-semibold">
                Presupuesto de caja menor este mes ($)
              </Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Ej: 500000"
                  value={budget}
                  onChange={e => { setBudget(e.target.value); setBudgetSaved(false); }}
                  className="h-10 bg-white border-amber-300 focus:border-amber-500"
                />
                <Button onClick={saveBudget} className="h-10 bg-amber-500 hover:bg-amber-600 text-white shrink-0 gap-1.5">
                  <Save className="w-4 h-4" />
                  {budgetSaved ? '¡Fijado!' : 'Fijar'}
                </Button>
              </div>
              <p className="text-xs text-amber-600 mt-1">{localStorage.getItem('cajaMenorBudget') ? '✓ Presupuesto fijo guardado' : 'Ingresa el monto y presiona Fijar para guardarlo.'}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-xl p-3 border border-amber-200 text-center">
                <p className="text-xs text-slate-500 mb-1">Gastado este mes</p>
                <p className="text-lg font-bold text-red-600">${formatNum(spentThisMonth)}</p>
                <p className="text-xs text-slate-400">{currentMonthInvoices.length} facturas</p>
              </div>
              <div className={`rounded-xl p-3 border text-center ${remaining < 0 ? 'bg-red-50 border-red-200' : 'bg-white border-amber-200'}`}>
                <p className="text-xs text-slate-500 mb-1">Saldo restante</p>
                <p className={`text-lg font-bold ${remaining < 0 ? 'text-red-600' : 'text-green-600'}`}>
                  ${formatNum(Math.abs(remaining))}
                </p>
                <p className="text-xs text-slate-400">{remaining < 0 ? 'Excedido' : 'Disponible'}</p>
              </div>
            </div>
          </div>

          {budgetNum > 0 && (
            <div>
              <div className="flex justify-between text-xs text-amber-700 mb-1">
                <span>Uso del presupuesto</span>
                <span>{budgetPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-amber-100 rounded-full h-4 overflow-hidden">
                <div
                  className={`h-4 rounded-full transition-all ${budgetPercent >= 100 ? 'bg-red-500' : budgetPercent >= 80 ? 'bg-amber-500' : 'bg-green-500'}`}
                  style={{ width: `${budgetPercent}%` }}
                />
              </div>
              {budgetPercent >= 80 && (
                <div className="flex items-center gap-1.5 mt-2 text-xs text-amber-700">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {budgetPercent >= 100 ? 'Presupuesto excedido este mes.' : 'Estás cerca del límite del presupuesto.'}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}