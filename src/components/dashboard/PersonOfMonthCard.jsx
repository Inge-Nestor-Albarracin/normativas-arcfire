import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from "@/components/ui/card";
import { Trophy, Crown, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

function formatMonth(monthStr) {
  if (!monthStr) return '';
  const [year, month] = monthStr.split('-');
  return `${MONTH_NAMES[parseInt(month) - 1]} ${year}`;
}

export default function PersonOfMonthCard() {
  const currentMonth = new Date().toISOString().slice(0, 7);

  const { data: winners = [] } = useQuery({
    queryKey: ['personOfMonth'],
    queryFn: () => base44.entities.PersonOfTheMonth.list('-month', 50),
  });

  const currentWinner = winners.find((w) => w.month === currentMonth) || winners[0];

  if (!currentWinner) {
    return (
      <Card className="border-dashed border-2 border-amber-200">
        <CardContent className="py-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
            <Crown className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <p className="font-semibold text-slate-900">Persona del Mes</p>
            <p className="text-sm text-slate-400">Aún no se ha calculado la persona del mes</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Link to={createPageUrl('PersonaDelMes')}>
      <Card className="border-0 shadow-md hover:shadow-lg transition-shadow cursor-pointer overflow-hidden">
        <div className="bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 p-5 text-white relative">
          <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-white/10 -mr-16 -mt-16" />
          <div className="relative flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur flex items-center justify-center flex-shrink-0">
              <Crown className="w-8 h-8 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1">
                <Trophy className="w-4 h-4 text-amber-100" />
                <span className="text-xs font-medium text-amber-50 uppercase tracking-wide">Persona del Mes</span>
              </div>
              <h3 className="text-xl font-bold truncate">{currentWinner.person_name}</h3>
              <p className="text-amber-50 text-xs flex items-center gap-1 mt-0.5">
                <Sparkles className="w-3 h-3" />
                {formatMonth(currentWinner.month)}
                {currentWinner.highlights && ` · ${currentWinner.highlights}`}
              </p>
            </div>
            <div className="text-center bg-white/15 backdrop-blur rounded-xl px-4 py-3 flex-shrink-0">
              <p className="text-2xl font-bold leading-none">{currentWinner.score}</p>
              <p className="text-amber-50 text-xs mt-0.5">puntos</p>
            </div>
          </div>
        </div>
      </Card>
    </Link>
  );
}