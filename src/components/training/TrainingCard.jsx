import React from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
  Play, 
  CheckCircle2, 
  Clock, 
  FileText,
  ChevronRight,
  AlertCircle
} from 'lucide-react';
import { cn } from "@/lib/utils";
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';

const categoryLabels = {
  induccion: 'Inducción',
  seguridad: 'Seguridad',
  calidad: 'Calidad',
  procesos: 'Procesos',
  herramientas: 'Herramientas',
  normativas: 'Normativas'
};

const categoryColors = {
  induccion: 'bg-blue-100 text-blue-700 border-blue-200',
  seguridad: 'bg-red-100 text-red-700 border-red-200',
  calidad: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  procesos: 'bg-purple-100 text-purple-700 border-purple-200',
  herramientas: 'bg-amber-100 text-amber-700 border-amber-200',
  normativas: 'bg-slate-100 text-slate-700 border-slate-200'
};

export default function TrainingCard({ training, progress }) {
  const videoCompleted = progress?.video_completed || false;
  const formSubmitted = progress?.form_submitted || false;
  const fullyCompleted = videoCompleted && formSubmitted;
  const videoProgress = progress?.video_progress || 0;

  const getStatus = () => {
    if (fullyCompleted) return { label: 'Completado', color: 'text-emerald-600', icon: CheckCircle2 };
    if (videoCompleted) return { label: 'Falta encuesta', color: 'text-amber-600', icon: AlertCircle };
    if (videoProgress > 0) return { label: 'En progreso', color: 'text-blue-600', icon: Clock };
    return { label: 'Pendiente', color: 'text-slate-500', icon: Play };
  };

  const status = getStatus();
  const StatusIcon = status.icon;

  return (
    <Link to={createPageUrl(`TrainingDetail?id=${training.id}`)}>
      <Card className={cn(
        "group cursor-pointer transition-all duration-300 hover:shadow-lg hover:-translate-y-1 overflow-hidden border-0 shadow-sm",
        fullyCompleted && "ring-2 ring-emerald-200"
      )}>
        {/* Thumbnail */}
        <div className="relative aspect-video bg-gradient-to-br from-slate-100 to-slate-200 overflow-hidden">
          {training.thumbnail_url ? (
            <img 
              src={training.thumbnail_url} 
              alt={training.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900">
              <Play className="w-12 h-12 text-white/50" />
            </div>
          )}
          
          {/* Overlay con estado */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
          
          {/* Badge de categoría */}
          <Badge className={cn(
            "absolute top-3 left-3 border text-xs font-medium",
            categoryColors[training.category]
          )}>
            {categoryLabels[training.category] || training.category}
          </Badge>

          {/* Indicador de completado */}
          {fullyCompleted && (
            <div className="absolute top-3 right-3 bg-emerald-500 text-white p-1.5 rounded-full">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          )}

          {/* Duración */}
          {training.duration_minutes && (
            <div className="absolute bottom-3 right-3 bg-black/70 text-white text-xs px-2 py-1 rounded-md flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {training.duration_minutes} min
            </div>
          )}

          {/* Progreso de video */}
          {videoProgress > 0 && !fullyCompleted && (
            <div className="absolute bottom-0 left-0 right-0">
              <Progress value={videoProgress} className="h-1 rounded-none bg-white/20" />
            </div>
          )}
        </div>

        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-2 mb-2">
            <h3 className="font-semibold text-slate-900 line-clamp-2 group-hover:text-blue-600 transition-colors">
              {training.title}
            </h3>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all flex-shrink-0" />
          </div>

          {training.description && (
            <p className="text-sm text-slate-500 line-clamp-2 mb-3">
              {training.description}
            </p>
          )}

          {/* Estado y checklist */}
          <div className="flex items-center justify-between pt-3 border-t border-slate-100">
            <div className={cn("flex items-center gap-1.5 text-sm font-medium", status.color)}>
              <StatusIcon className="w-4 h-4" />
              {status.label}
            </div>

            <div className="flex items-center gap-2">
              <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-xs",
                videoCompleted ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"
              )}>
                <Play className="w-3 h-3" />
              </div>
              <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-xs",
                formSubmitted ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400"
              )}>
                <FileText className="w-3 h-3" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}