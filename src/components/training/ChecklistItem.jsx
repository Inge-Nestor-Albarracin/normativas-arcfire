import React from 'react';
import { CheckCircle2, Circle, Clock, AlertCircle } from 'lucide-react';
import { cn } from "@/lib/utils";

export default function ChecklistItem({ 
  label, 
  completed, 
  inProgress = false,
  date,
  required = true 
}) {
  return (
    <div className={cn(
      "flex items-center gap-3 p-3 rounded-lg transition-colors",
      completed ? "bg-emerald-50" : inProgress ? "bg-amber-50" : "bg-slate-50"
    )}>
      <div className={cn(
        "w-8 h-8 rounded-full flex items-center justify-center",
        completed ? "bg-emerald-100" : inProgress ? "bg-amber-100" : "bg-slate-200"
      )}>
        {completed ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
        ) : inProgress ? (
          <Clock className="w-5 h-5 text-amber-600" />
        ) : (
          <Circle className="w-5 h-5 text-slate-400" />
        )}
      </div>
      
      <div className="flex-1">
        <p className={cn(
          "font-medium",
          completed ? "text-emerald-700" : inProgress ? "text-amber-700" : "text-slate-600"
        )}>
          {label}
        </p>
        {date && (
          <p className="text-xs text-slate-500 mt-0.5">
            {new Date(date).toLocaleDateString('es-ES', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}
          </p>
        )}
      </div>

      {required && !completed && (
        <span className="text-xs text-red-500 font-medium flex items-center gap-1">
          <AlertCircle className="w-3 h-3" />
          Requerido
        </span>
      )}
    </div>
  );
}