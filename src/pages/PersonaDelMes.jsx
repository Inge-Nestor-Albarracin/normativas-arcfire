import React, { useState, useEffect } from 'react';
import { departmentLabel } from '@/lib/departments';
import { base44 } from '@/api/base44Client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Trophy,
  Crown,
  Star,
  Award,
  Calendar,
  Sparkles,
  TrendingUp,
  GraduationCap,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function formatMonth(monthStr) {
  if (!monthStr) return '';
  const [year, month] = monthStr.split('-');
  return `${MONTH_NAMES[parseInt(month) - 1]} ${year}`;
}

const deptColors = {
  administrativo: 'bg-blue-100 text-blue-700',
  operativo: 'bg-emerald-100 text-emerald-700',
  jefe_directo: 'bg-indigo-100 text-indigo-700',
  gestion_humana: 'bg-rose-100 text-rose-700',
  contable: 'bg-amber-100 text-amber-700',
};

export default function PersonaDelMes() {
  const [user, setUser] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const queryClient = useQueryClient();

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const { data: winners = [], isLoading } = useQuery({
    queryKey: ['personOfMonth'],
    queryFn: () => base44.entities.PersonOfTheMonth.list('-month', 50),
  });

  const { data: usersList = [] } = useQuery({
    queryKey: ['users'],
    queryFn: () => base44.entities.User.list(),
  });

  const [selectDialog, setSelectDialog] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [highlights, setHighlights] = useState('');
  const [saving, setSaving] = useState(false);

  const handleManualSelect = async () => {
    const selectedUser = usersList.find(u => u.email === selectedEmail);
    if (!selectedUser) { toast.error('Selecciona una persona'); return; }
    setSaving(true);
    try {
      const existing = winners.filter(w => w.month === selectedMonth);
      for (const w of existing) {
        await base44.entities.PersonOfTheMonth.delete(w.id);
      }
      await base44.entities.PersonOfTheMonth.create({
        month: selectedMonth,
        person_email: selectedUser.email,
        person_name: selectedUser.full_name || selectedEmail,
        department: selectedUser.department || '',
        score: 0,
        completed_trainings: 0,
        evaluation_avg: 0,
        highlights,
      });
      queryClient.invalidateQueries(['personOfMonth']);
      toast.success('Persona del mes seleccionada');
      setSelectDialog(false);
      setSelectedEmail('');
      setHighlights('');
    } catch (err) {
      toast.error('Error al guardar');
    } finally {
      setSaving(false);
    }
  };

  const currentWinner = winners.find((w) => w.month === currentMonth) || winners[0];
  const pastWinners = winners.filter((w) => w.month !== currentWinner?.month);

  const isAdmin = user?.role === 'admin';

  const handleCalculate = async () => {
    setCalculating(true);
    try {
      const res = await base44.functions.invoke('calculatePersonOfMonth', { month: currentMonth });
      if (res.data?.winner) {
        toast.success(`¡Persona del mes calculada: ${res.data.winner.name}!`);
        queryClient.invalidateQueries(['personOfMonth']);
      } else {
        toast.info('No hay actividad registrada para este mes aún');
      }
    } catch (err) {
      toast.error('Error al calcular la persona del mes');
    } finally {
      setCalculating(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
      </div>
    );
  }

  const rankings = currentWinner?.rankings_json
    ? (() => { try { return JSON.parse(currentWinner.rankings_json); } catch { return []; } })()
    : [];

  return (
    <div className="min-h-screen bg-[#F2F2F7]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
              <Trophy className="w-8 h-8 text-amber-500" />
              Persona del Mes
            </h1>
            <p className="text-slate-500 mt-1">
              Reconocimiento a la persona con mayor participación en capacitaciones y actividades
            </p>
          </div>
          {isAdmin && (
            <div className="flex gap-2 flex-wrap">
              <Button onClick={() => { setSelectedMonth(currentMonth); setSelectDialog(true); }} className="gap-2">
                <UserPlus className="w-4 h-4" />
                Elegir persona del mes
              </Button>
              <Button onClick={handleCalculate} disabled={calculating} variant="outline" className="gap-2">
                <RefreshCw className={`w-4 h-4 ${calculating ? 'animate-spin' : ''}`} />
                {calculating ? 'Calculando...' : 'Calcular automáticamente'}
              </Button>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
          </div>
        ) : !currentWinner ? (
          /* Empty state */
          <Card className="border-dashed border-2 border-slate-200">
            <CardContent className="py-16 text-center">
              <Crown className="w-14 h-14 text-slate-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">
                Aún no hay una persona del mes
              </h3>
              <p className="text-slate-500 max-w-md mx-auto mb-6">
                La persona del mes se calcula según las capacitaciones completadas y el desempeño en evaluaciones durante el mes.
              </p>
              {isAdmin && (
                <Button onClick={handleCalculate} disabled={calculating} className="gap-2">
                  <Sparkles className="w-4 h-4" />
                  Calcular ahora
                </Button>
              )}
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Winner Hero */}
            <Card className="mb-8 border-0 shadow-xl overflow-hidden">
              <div className="bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 p-8 text-white relative">
                <div className="absolute top-0 right-0 w-64 h-64 rounded-full bg-white/10 -mr-32 -mt-32" />
                <div className="absolute bottom-0 left-0 w-48 h-48 rounded-full bg-white/5 -ml-24 -mb-24" />

                <div className="relative flex flex-col md:flex-row items-center gap-6">
                  <div className="w-28 h-28 rounded-full bg-white/20 backdrop-blur flex items-center justify-center flex-shrink-0">
                    <Crown className="w-14 h-14 text-white" />
                  </div>
                  <div className="flex-1 text-center md:text-left">
                    <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
                      <Badge className="bg-white/20 text-white border-0 hover:bg-white/30">
                        {formatMonth(currentWinner.month)}
                      </Badge>
                      {currentWinner.department && (
                        <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${deptColors[currentWinner.department] || 'bg-slate-100 text-slate-700'}`}>
                          {departmentLabel(currentWinner.department)}
                        </span>
                      )}
                    </div>
                    <h2 className="text-3xl font-bold mb-1">{currentWinner.person_name}</h2>
                    {currentWinner.highlights && (
                      <p className="text-amber-50 text-sm flex items-center justify-center md:justify-start gap-1.5">
                        <Sparkles className="w-4 h-4" />
                        {currentWinner.highlights}
                      </p>
                    )}
                  </div>
                  <div className="text-center bg-white/15 backdrop-blur rounded-2xl px-6 py-4">
                    <p className="text-4xl font-bold">{currentWinner.score}</p>
                    <p className="text-amber-50 text-sm">puntos</p>
                  </div>
                </div>
              </div>

              {/* Winner stats */}
              <CardContent className="p-6">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50">
                    <GraduationCap className="w-8 h-8 text-emerald-600" />
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{currentWinner.completed_trainings ?? 0}</p>
                      <p className="text-xs text-slate-500">Capacitaciones del mes</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50">
                    <Star className="w-8 h-8 text-amber-600" />
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{currentWinner.evaluation_avg ?? 0}%</p>
                      <p className="text-xs text-slate-500">Promedio evaluación</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-purple-50">
                    <Trophy className="w-8 h-8 text-purple-600" />
                    <div>
                      <p className="text-2xl font-bold text-slate-900">{currentWinner.score}</p>
                      <p className="text-xs text-slate-500">Puntaje total</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Rankings */}
            {rankings.length > 1 && (
              <Card className="mb-8 border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-slate-600" />
                    Ranking del mes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {rankings.map((r, idx) => {
                      const isWinner = idx === 0;
                      return (
                        <div
                          key={`${idx}-${r.name}`}
                          className={`flex items-center gap-4 p-3 rounded-xl transition-colors ${
                            isWinner ? 'bg-amber-50 border border-amber-200' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 ${
                            idx === 0 ? 'bg-amber-400 text-white'
                            : idx === 1 ? 'bg-slate-300 text-slate-700'
                            : idx === 2 ? 'bg-orange-300 text-orange-800'
                            : 'bg-slate-100 text-slate-500'
                          }`}>
                            {idx + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-900 truncate">
                              {r.name}
                              {isWinner && <Crown className="inline w-4 h-4 text-amber-500 ml-2" />}
                            </p>
                            <p className="text-xs text-slate-500">
                              {r.completedThisMonth} capacitaciones
                            </p>
                          </div>
                          <div className="text-right flex-shrink-0">
                            <p className="font-bold text-slate-900">{r.score}</p>
                            <p className="text-xs text-slate-400">pts</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Hall of Fame */}
            {pastWinners.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  Salón de reconocimiento
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {pastWinners.map((w) => (
                    <Card key={w.id} className="border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                      <CardContent className="p-5">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center flex-shrink-0">
                            <Trophy className="w-5 h-5 text-white" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">{w.person_name}</p>
                            <p className="text-xs text-slate-500 flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {formatMonth(w.month)}
                            </p>
                          </div>
                        </div>
                        {w.highlights && (
                          <p className="text-xs text-slate-500 line-clamp-2 mb-2">{w.highlights}</p>
                        )}
                        <div className="flex items-center gap-3 text-xs">
                          {w.department && (
                            <span className={`px-2 py-0.5 rounded-full font-medium ${deptColors[w.department] || 'bg-slate-100 text-slate-700'}`}>
                              {departmentLabel(w.department)}
                            </span>
                          )}
                          <span className="font-bold text-slate-700">{w.score} pts</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* Manual selection dialog */}
        <Dialog open={selectDialog} onOpenChange={(open) => { setSelectDialog(open); if (!open) { setSelectedEmail(''); setHighlights(''); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-500" />
                Elegir Persona del Mes
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Mes</Label>
                <Input type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Persona</Label>
                <Select value={selectedEmail} onValueChange={setSelectedEmail}>
                  <SelectTrigger className="mt-1"><SelectValue placeholder="Selecciona una persona" /></SelectTrigger>
                  <SelectContent>
                    {usersList.map(u => (
                      <SelectItem key={u.email} value={u.email}>{u.full_name || u.email}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Logros destacados (opcional)</Label>
                <Input value={highlights} onChange={e => setHighlights(e.target.value)} placeholder="Ej: Excelente desempeño y liderazgo" className="mt-1" />
              </div>
              <p className="text-xs text-slate-500 bg-slate-50 rounded p-3">
                El puntaje y estadísticas se completarán automáticamente más adelante.
              </p>
              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={() => setSelectDialog(false)}>Cancelar</Button>
                <Button className="gap-2" onClick={handleManualSelect} disabled={saving}>
                  <Crown className="w-4 h-4" />
                  Confirmar persona del mes
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}