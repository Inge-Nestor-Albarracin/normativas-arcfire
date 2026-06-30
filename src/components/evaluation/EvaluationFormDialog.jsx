import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Send, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { EVALUATION_MODULES, calculateScore, getScoreLevel, getModuleScore } from './evaluationSchema';
import { toast } from 'sonner';

const SCALE_LABELS = {
  1: 'Deficiente',
  2: 'Regular',
  3: 'Aceptable',
  4: 'Bueno',
  5: 'Excelente'
};

function ScoreInput({ itemId, value, onChange, disabled }) {
  return (
    <div className="flex gap-1.5 flex-wrap">
      {[1, 2, 3, 4, 5].map((score) => (
        <button
          key={score}
          type="button"
          disabled={disabled}
          onClick={() => !disabled && onChange(itemId, score)}
          className={`w-9 h-9 rounded-lg text-sm font-semibold border-2 transition-all
            ${value === score
              ? 'bg-red-600 border-red-600 text-white shadow-sm'
              : disabled
                ? 'bg-slate-50 border-slate-200 text-slate-300 cursor-default'
                : 'bg-white border-slate-200 text-slate-500 hover:border-red-300 hover:text-red-600'
            }`}
          title={SCALE_LABELS[score]}
        >
          {score}
        </button>
      ))}
    </div>
  );
}

function ModuleSection({ module, selfScores, managerScores, onChangeManager, onChangeSelf, isManager, readOnly }) {
  const [open, setOpen] = useState(true);

  const selfPct = selfScores ? getModuleScore(module.id, selfScores) : null;
  const managerPct = managerScores ? getModuleScore(module.id, managerScores) : null;
  const displayPct = isManager ? managerPct : selfPct;

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 transition-colors"
      >
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-800 text-sm">{module.title}</span>
          {displayPct !== null && (
            <Badge className={`text-xs ${getScoreLevel(displayPct).bg} ${getScoreLevel(displayPct).color} border`}>
              {displayPct}%
            </Badge>
          )}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
      </button>

      {open && (
        <div className="p-4 space-y-4">
          {/* Header de columnas */}
          <div className="grid grid-cols-[1fr_auto_auto] gap-4 items-center pb-1 border-b border-slate-100">
            <span className="text-xs font-medium text-slate-500">Ítem</span>
            {selfScores !== undefined && <span className="text-xs font-medium text-slate-500 text-center w-48">Autoevaluación</span>}
            {isManager && <span className="text-xs font-medium text-red-600 text-center w-48">Evaluación Jefe</span>}
          </div>

          {module.items.map((item) => (
            <div key={item.id} className="grid grid-cols-[1fr_auto_auto] gap-4 items-center">
              <p className="text-sm text-slate-700">{item.label}</p>
              {selfScores !== undefined && (
                <ScoreInput
                  itemId={item.id}
                  value={selfScores?.[item.id] || 0}
                  onChange={onChangeSelf || (() => {})}
                  disabled={isManager || readOnly}
                />
              )}
              {isManager && (
                <ScoreInput
                  itemId={item.id}
                  value={managerScores?.[item.id] || 0}
                  onChange={onChangeManager || (() => {})}
                  disabled={readOnly}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ScoreSummary({ selfPct, managerPct }) {
  const level = getScoreLevel(managerPct ?? selfPct ?? 0);
  return (
    <div className={`rounded-xl border p-4 ${level.bg}`}>
      <div className="flex items-center justify-between mb-3">
        <span className={`font-semibold text-sm ${level.color}`}>{level.label}</span>
        <span className={`text-2xl font-bold ${level.color}`}>{managerPct ?? selfPct ?? 0}%</span>
      </div>
      <div className="w-full bg-white rounded-full h-3 overflow-hidden">
        <div
          className={`h-3 rounded-full transition-all ${level.bar}`}
          style={{ width: `${managerPct ?? selfPct ?? 0}%` }}
        />
      </div>
      {selfPct !== null && managerPct !== null && (
        <div className="flex justify-between text-xs mt-2">
          <span className="text-slate-500">Autoevaluación: <strong>{selfPct}%</strong></span>
          <span className="text-slate-500">Evaluación Jefe: <strong>{managerPct}%</strong></span>
        </div>
      )}
    </div>
  );
}

export default function EvaluationFormDialog({ open, onClose, evaluation, isManager, onSubmit, isSubmitting }) {
  const [scores, setScores] = useState(() => {
    const base = isManager
      ? (evaluation?.manager_evaluation_scores ? JSON.parse(evaluation.manager_evaluation_scores) : {})
      : (evaluation?.self_evaluation_scores ? JSON.parse(evaluation.self_evaluation_scores) : {});
    return base;
  });
  const [notes, setNotes] = useState(
    isManager ? (evaluation?.manager_feedback || '') : (evaluation?.self_evaluation_notes || '')
  );

  const selfScores = evaluation?.self_evaluation_scores
    ? JSON.parse(evaluation.self_evaluation_scores) : null;

  const readOnly = isManager
    ? evaluation?.status === 'verificada'
    : evaluation?.status !== 'subida';

  const handleScoreChange = (itemId, value) => {
    setScores(prev => ({ ...prev, [itemId]: value }));
  };

  const selfPct = selfScores ? calculateScore(selfScores) : null;
  const currentPct = calculateScore(scores);

  const allItemsFilled = () => {
    const allItems = EVALUATION_MODULES.flatMap(m => m.items.map(i => i.id));
    return allItems.every(id => scores[id] > 0);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!allItemsFilled()) {
      toast.error('Por favor califica todos los ítems antes de enviar');
      return;
    }
    onSubmit({ scores: JSON.stringify(scores), notes, scorePct: currentPct });
  };

  if (!evaluation) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isManager
              ? `Evaluación de ${evaluation.employee_name} — ${evaluation.month}`
              : `Autoevaluación — ${evaluation.month}`}
          </DialogTitle>
        </DialogHeader>

        <div className="text-xs text-slate-500 bg-slate-50 rounded-lg px-4 py-2 mb-2">
          Escala de valoración: <strong>1</strong> = Deficiente · <strong>2</strong> = Regular · <strong>3</strong> = Aceptable · <strong>4</strong> = Bueno · <strong>5</strong> = Excelente
        </div>

        {/* Score en tiempo real */}
        {!readOnly && (
          <ScoreSummary selfPct={isManager ? selfPct : null} managerPct={isManager ? (currentPct > 0 ? currentPct : null) : null} />
        )}
        {readOnly && evaluation.manager_score_pct && (
          <ScoreSummary selfPct={evaluation.self_score_pct} managerPct={evaluation.manager_score_pct} />
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {EVALUATION_MODULES.map((module) => (
            <ModuleSection
              key={module.id}
              module={module}
              selfScores={isManager ? selfScores : scores}
              managerScores={isManager ? scores : undefined}
              onChangeSelf={!isManager && !readOnly ? handleScoreChange : null}
              onChangeManager={isManager && !readOnly ? handleScoreChange : null}
              isManager={isManager}
              readOnly={readOnly}
            />
          ))}

          <div>
            <Label>{isManager ? 'Retroalimentación general' : 'Comentarios adicionales'}</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isManager
                ? 'Retroalimentación sobre el desempeño de la persona...'
                : 'Comentarios sobre tu desempeño, logros y áreas de mejora...'}
              rows={4}
              className="mt-1"
              disabled={readOnly}
            />
          </div>

          {!readOnly && (
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" className="bg-red-600 hover:bg-red-700" disabled={isSubmitting}>
                {isManager
                  ? <><CheckCircle2 className="w-4 h-4 mr-2" />Completar evaluación</>
                  : <><Send className="w-4 h-4 mr-2" />Enviar autoevaluación</>}
              </Button>
            </div>
          )}
          {readOnly && (
            <div className="flex justify-end">
              <Button type="button" variant="outline" onClick={onClose}>Cerrar</Button>
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}