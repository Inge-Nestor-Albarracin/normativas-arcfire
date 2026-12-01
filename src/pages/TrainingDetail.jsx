import React, { useState, useEffect, useCallback, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { fetchCompanyTraining } from '@/api/companyContent';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowLeft, 
  Play, 
  FileText, 
  CheckCircle2, 
  ExternalLink,
  Clock,
  AlertTriangle,
  RefreshCw
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import VideoPlayer from '@/components/training/VideoPlayer';
import ChecklistItem from '@/components/training/ChecklistItem';
import { cn } from "@/lib/utils";
import { toast } from 'sonner';

const categoryLabels = {
  induccion: 'Inducción',
  seguridad: 'Seguridad',
  calidad: 'Calidad',
  procesos: 'Procesos',
  herramientas: 'Herramientas',
  normativas: 'Normativas'
};

export default function TrainingDetail() {
  const urlParams = new URLSearchParams(window.location.search);
  const trainingId = urlParams.get('id');
  const queryClient = useQueryClient();
  
  const [user, setUser] = useState(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const lastSaveTimeRef = useRef(0);

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: training, isLoading } = useQuery({
    queryKey: ['training', trainingId],
    // El servidor solo la devuelve si pertenece a una empresa de la persona.
    queryFn: () => fetchCompanyTraining(trainingId),
    enabled: !!trainingId
  });

  const { data: progressData } = useQuery({
    queryKey: ['progress', user?.email, trainingId],
    queryFn: async () => {
      const progress = await base44.entities.UserProgress.filter({ 
        user_email: user?.email,
        training_id: trainingId
      });
      return progress[0];
    },
    enabled: !!user?.email && !!trainingId
  });

  const updateProgressMutation = useMutation({
    mutationFn: async (data) => {
      // Always look up the existing record to prevent duplicates
      const existing = await base44.entities.UserProgress.filter({
        user_email: user.email,
        training_id: trainingId
      });
      if (existing.length > 0) {
        return base44.entities.UserProgress.update(existing[0].id, data);
      }
      return base44.entities.UserProgress.create({
        user_email: user.email,
        user_name: user.full_name,
        training_id: trainingId,
        training_title: training?.title,
        ...data
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries(['progress']);
    },
    onError: (error) => {
      toast.error('Error al guardar el progreso. Intenta de nuevo.');
      console.error('Progress mutation error:', error);
    }
  });

  const handleVideoProgress = useCallback((percentage) => {
    // Debounce: save at most every 5 seconds (except at completion)
    const now = Date.now();
    if (percentage < 90 && now - lastSaveTimeRef.current < 5000) return;
    lastSaveTimeRef.current = now;

    const updateData = {
      video_progress: percentage,
      last_watched: new Date().toISOString()
    };
    // Auto-complete at 90%
    if (percentage >= 90) {
      updateData.video_completed = true;
      updateData.video_completed_date = new Date().toISOString();
    }
    updateProgressMutation.mutate(updateData);
  }, [updateProgressMutation]);

  const handleVideoComplete = useCallback(() => {
    updateProgressMutation.mutate({
      video_completed: true,
      video_completed_date: new Date().toISOString(),
      video_progress: 100
    });
  }, [updateProgressMutation]);

  const handleMarkFormCompleted = () => {
    updateProgressMutation.mutate({
      form_submitted: true,
      form_submitted_date: new Date().toISOString(),
      fully_completed: progressData?.video_completed || false
    });
    setShowFormModal(false);
  };

  if (isLoading || !training) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const videoCompleted = progressData?.video_completed || false;
  const formSubmitted = progressData?.form_submitted || false;
  const fullyCompleted = videoCompleted && formSubmitted;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6">
          <Link 
            to={createPageUrl('Home')}
            className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a capacitaciones
          </Link>
          
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="outline" className="capitalize">
                  {categoryLabels[training.category] || training.category}
                </Badge>
                {training.is_mandatory && (
                  <Badge className="bg-red-100 text-red-700 border-red-200">
                    Obligatorio
                  </Badge>
                )}
                {fullyCompleted && (
                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-200">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    Completado
                  </Badge>
                )}
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
                {training.title}
              </h1>
              {training.duration_minutes && (
                <p className="text-slate-500 mt-2 flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Duración: {training.duration_minutes} minutos
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Video Section */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="border-0 shadow-lg overflow-hidden">
              <CardContent className="p-0">
                <VideoPlayer
                  videoUrl={training.video_url}
                  onProgressUpdate={handleVideoProgress}
                  onComplete={handleVideoComplete}
                  initialProgress={progressData?.video_progress || 0}
                  isCompleted={videoCompleted}
                />
              </CardContent>
            </Card>

            {training.description && (
              <Card className="border-0 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg">Descripción</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-600 whitespace-pre-line">{training.description}</p>
                </CardContent>
              </Card>
            )}

            {/* Instrucciones para YouTube */}
            {training.video_url?.includes('youtube') && (
              <Card className="border-amber-200 bg-amber-50">
                <CardContent className="py-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-amber-800">Importante</p>
                      <p className="text-sm text-amber-700 mt-1">
                        Para videos de YouTube, debes marcar manualmente cuando hayas visto al menos el 90% del contenido.
                      </p>
                      {!videoCompleted && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="mt-3 border-amber-300 text-amber-700 hover:bg-amber-100"
                          onClick={handleVideoComplete}
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Marcar video como visto
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Checklist */}
            <Card className="border-0 shadow-lg sticky top-8">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  Checklist de cumplimiento
                </CardTitle>
                <p className="text-sm text-slate-500">
                  Completa ambos pasos para registrar la evidencia
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                <ChecklistItem
                  label="Ver video (90% mínimo)"
                  completed={videoCompleted}
                  inProgress={progressData?.video_progress > 0 && !videoCompleted}
                  date={progressData?.video_completed_date}
                />
                <ChecklistItem
                  label="Completar encuesta"
                  completed={formSubmitted}
                  date={progressData?.form_submitted_date}
                />

                {/* Form Action */}
                {training.form_url && (
                  <div className="pt-4 space-y-3">
                    {!videoCompleted ? (
                      <div className="p-3 rounded-lg bg-slate-100 text-slate-600 text-sm text-center">
                        Debes completar el video primero
                      </div>
                    ) : !formSubmitted ? (
                      <>
                        <a
                          href={training.form_url?.startsWith('http') ? training.form_url : `https://${training.form_url}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 w-full h-9 px-4 py-2 rounded-[10px] text-sm font-semibold bg-red-600 text-white hover:bg-red-700 transition-all active:scale-[0.97] shadow"
                        >
                          <ExternalLink className="w-4 h-4" />
                          Ir a la encuesta
                        </a>
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={handleMarkFormCompleted}
                        >
                          <CheckCircle2 className="w-4 h-4 mr-2" />
                          Ya completé la encuesta
                        </Button>
                      </>
                    ) : (
                      <div className="p-4 rounded-lg bg-emerald-50 text-center">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                        <p className="font-medium text-emerald-700">¡Capacitación completada!</p>
                        <p className="text-sm text-emerald-600 mt-1">
                          Tu evidencia ha sido registrada
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Progreso actual */}
            {progressData && (
              <Card className="border-0 shadow-sm">
                <CardContent className="py-4">
                  <div className="text-sm text-slate-500 space-y-2">
                    <p>
                      <span className="font-medium">Progreso video:</span>{' '}
                      {Math.round(progressData.video_progress || 0)}%
                    </p>
                    {progressData.last_watched && (
                      <p>
                        <span className="font-medium">Última actividad:</span>{' '}
                        {new Date(progressData.last_watched).toLocaleDateString('es-ES', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}