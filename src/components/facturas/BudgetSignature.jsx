import React from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Clock, ShieldCheck, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { format } from 'date-fns';

const formatNum = (num) => {
  if (!num && num !== 0) return '0';
  return Number(num).toLocaleString('es-CO');
};

const statusConfig = {
  pendiente_firma: { label: 'Pendiente tu firma', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  firmado: { label: 'Firmado — Pendiente autorización RRHH', color: 'bg-blue-100 text-blue-700', icon: CheckCircle2 },
  aprobado: { label: 'Aprobado y vigente', color: 'bg-green-100 text-green-700', icon: ShieldCheck },
};

export default function BudgetSignature({ userEmail, userName, isAdmin }) {
  const queryClient = useQueryClient();

  const { data: assignments = [] } = useQuery({
    queryKey: ['budget-assignments-user', userEmail],
    queryFn: () => base44.entities.BudgetAssignment.filter({ user_email: userEmail }),
    enabled: !!userEmail
  });

  const signMutation = useMutation({
    mutationFn: ({ id }) => base44.functions.invoke('signBudget', { id }),
    onSuccess: () => {
      queryClient.invalidateQueries(['budget-assignments-user', userEmail]);
      queryClient.invalidateQueries(['budget-assignments']);
      toast.success('Presupuesto firmado correctamente');
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error || 'No se pudo firmar el presupuesto');
    }
  });

  const sorted = [...assignments].sort((a, b) => (b.created_date || '').localeCompare(a.created_date || ''));

  if (sorted.length === 0) return (
    <Card className="border-0 shadow-sm">
      <CardContent className="py-10 text-center text-slate-400">
        <Wallet className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p>No hay presupuestos asignados</p>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-3">
      {sorted.map(assignment => {
        const cfg = statusConfig[assignment.status] || statusConfig.pendiente_firma;
        const Icon = cfg.icon;
        const canSign = assignment.status === 'pendiente_firma' && !isAdmin;

        return (
          <Card key={assignment.id} className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="font-semibold text-slate-900 text-lg">${formatNum(assignment.amount)} COP</span>
                    <span className="text-sm text-slate-400">{assignment.month}</span>
                  </div>
                  {assignment.assigned_by_name && (
                    <p className="text-xs text-slate-500">Asignado por: <span className="font-medium">{assignment.assigned_by_name}</span></p>
                  )}
                  {assignment.notes && (
                    <p className="text-xs text-slate-500 mt-1">Nota: {assignment.notes}</p>
                  )}

                  {/* Workflow */}
                  <div className="flex items-center gap-1 mt-3">
                    <div className={`flex-1 text-center text-xs py-1.5 rounded font-medium ${assignment.status !== 'pendiente_firma' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
                      ✓ Asignado
                    </div>
                    <div className="text-slate-300 text-xs">→</div>
                    <div className={`flex-1 text-center text-xs py-1.5 rounded font-medium ${assignment.status === 'firmado' ? 'bg-blue-100 text-blue-700' : assignment.status === 'aprobado' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-400'}`}>
                      {assignment.status === 'firmado' || assignment.status === 'aprobado' ? '✓ ' : ''}Firmado
                    </div>
                    <div className="text-slate-300 text-xs">→</div>
                    <div className={`flex-1 text-center text-xs py-1.5 rounded font-medium ${assignment.status === 'aprobado' ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-400'}`}>
                      {assignment.status === 'aprobado' ? '✓ ' : ''}Autorizado
                    </div>
                  </div>

                  {assignment.signed_date && (
                    <p className="text-xs text-slate-400 mt-2">Firmado: {format(new Date(assignment.signed_date), 'dd/MM/yyyy HH:mm')}</p>
                  )}
                  {assignment.approved_date && (
                    <p className="text-xs text-slate-400">Autorizado por: {assignment.approved_by_name} — {format(new Date(assignment.approved_date), 'dd/MM/yyyy HH:mm')}</p>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${cfg.color}`}>
                    <Icon className="w-3 h-3" />
                    {cfg.label}
                  </span>
                  {canSign && (
                    <Button
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700 gap-1"
                      onClick={() => signMutation.mutate({ id: assignment.id })}
                      disabled={signMutation.isPending}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Firmar
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}