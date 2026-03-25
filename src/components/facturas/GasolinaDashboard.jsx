import React, { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Fuel, TrendingUp, Receipt, Calendar } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const formatNum = (n) => Number(n || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', minimumFractionDigits: 0 });

export default function GasolinaDashboard({ invoices }) {
  const [rangeMonths, setRangeMonths] = useState('6');

  const gasolinaInvoices = useMemo(() => invoices.filter(i => i.is_gasolina), [invoices]);

  const filtered = useMemo(() => {
    if (rangeMonths === 'all') return gasolinaInvoices;
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - parseInt(rangeMonths));
    return gasolinaInvoices.filter(i => {
      const d = i.date ? new Date(i.date) : new Date(i.created_date);
      return d >= cutoff;
    });
  }, [gasolinaInvoices, rangeMonths]);

  const totalGasto = filtered.reduce((s, i) => s + (Number(i.total) || 0), 0);
  const avgGasto = filtered.length ? totalGasto / filtered.length : 0;

  // Agrupar por mes
  const byMonth = useMemo(() => {
    const map = {};
    filtered.forEach(i => {
      const raw = i.date || i.created_date?.substring(0, 10);
      const key = raw ? raw.substring(0, 7) : 'Sin fecha';
      if (!map[key]) map[key] = { month: key, total: 0, count: 0 };
      map[key].total += Number(i.total) || 0;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
  }, [filtered]);

  // Por proveedor
  const bySupplier = useMemo(() => {
    const map = {};
    filtered.forEach(i => {
      const key = i.supplier_name || 'Desconocido';
      if (!map[key]) map[key] = { name: key, total: 0, count: 0 };
      map[key].total += Number(i.total) || 0;
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 8);
  }, [filtered]);

  return (
    <div className="space-y-6">
      {/* Header controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <Fuel className="w-5 h-5 text-red-600" /> Dashboard de Gasolina
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">{filtered.length} facturas de gasolina en el período</p>
        </div>
        <Select value={rangeMonths} onValueChange={setRangeMonths}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Último mes</SelectItem>
            <SelectItem value="3">Últimos 3 meses</SelectItem>
            <SelectItem value="6">Últimos 6 meses</SelectItem>
            <SelectItem value="12">Último año</SelectItem>
            <SelectItem value="all">Todo el tiempo</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-red-100 bg-red-50">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-red-600 font-medium uppercase tracking-wide">Total gastado</p>
                <p className="text-2xl font-bold text-red-700 mt-1">{formatNum(totalGasto)}</p>
              </div>
              <Fuel className="w-8 h-8 text-red-300" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Promedio por recarga</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{formatNum(avgGasto)}</p>
              </div>
              <TrendingUp className="w-8 h-8 text-slate-200" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Total recargas</p>
                <p className="text-2xl font-bold text-slate-800 mt-1">{filtered.length}</p>
              </div>
              <Receipt className="w-8 h-8 text-slate-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Gráfico por mes */}
      {byMonth.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <Calendar className="w-4 h-4" /> Consumo mensual
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={byMonth} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => [formatNum(v), 'Total']} />
                <Bar dataKey="total" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Top proveedores */}
      {bySupplier.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-slate-700">Top estaciones / proveedores</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {bySupplier.map((s, i) => {
              const pct = totalGasto > 0 ? (s.total / totalGasto) * 100 : 0;
              return (
                <div key={s.name} className="flex items-center gap-3">
                  <span className="w-5 text-xs text-slate-400 font-medium">{i + 1}.</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-medium text-slate-700 truncate">{s.name}</span>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        <Badge variant="outline" className="text-xs">{s.count} recargas</Badge>
                        <span className="text-sm font-bold text-slate-800">{formatNum(s.total)}</span>
                      </div>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-1.5">
                      <div className="bg-red-500 h-1.5 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {filtered.length === 0 && (
        <Card>
          <CardContent className="py-16 text-center text-slate-400">
            <Fuel className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No hay facturas de gasolina en el período seleccionado</p>
            <p className="text-sm mt-1">Marca "Es factura de gasolina" al subir una factura</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}