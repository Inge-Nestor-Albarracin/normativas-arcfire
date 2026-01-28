import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function EvaluationProgressTracker({ status }) {
  const steps = [
    {
      id: 1,
      label: 'Autoevaluación',
      sublabel: 'Por el empleado',
      completed: status === 'autoevaluada' || status === 'verificada'
    },
    {
      id: 2,
      label: 'Evaluación',
      sublabel: 'Por jefe directo',
      completed: status === 'verificada'
    },
    {
      id: 3,
      label: 'Confirmación',
      sublabel: 'Por RRHH',
      completed: status === 'verificada'
    }
  ];

  return (
    <div className="flex items-start gap-1">
      {steps.map((step, index) => (
        <div key={step.id} className="flex items-start">
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2">
              {step.completed ? (
                <CheckCircle2 className="w-5 h-5 text-green-600" />
              ) : (
                <Circle className="w-5 h-5 text-gray-300" />
              )}
              <div className="flex flex-col">
                <span className={cn(
                  "text-xs font-medium",
                  step.completed ? "text-green-700" : "text-gray-400"
                )}>
                  {step.label}
                </span>
                <span className={cn(
                  "text-[10px]",
                  step.completed ? "text-green-600" : "text-gray-400"
                )}>
                  {step.sublabel}
                </span>
              </div>
            </div>
          </div>
          {index < steps.length - 1 && (
            <div className={cn(
              "h-0.5 w-4 mt-2.5",
              step.completed ? "bg-green-600" : "bg-gray-300"
            )} />
          )}
        </div>
      ))}
    </div>
  );
}