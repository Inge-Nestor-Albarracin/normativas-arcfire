import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import CompanySelector from '@/components/companies/CompanySelector';
import CompanyBadges from '@/components/companies/CompanyBadges';
import { detectVideoDuration, formatDuration, videoKind } from '@/lib/video';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Switch } from "@/components/ui/switch";
import { 
  Plus, 
  Pencil, 
  Trash2, 
  Video, 
  FileText,
  AlertCircle,
  Upload
} from 'lucide-react';
import { toast } from 'sonner';

const categories = [
  { value: 'induccion', label: 'Inducción' },
  { value: 'seguridad', label: 'Seguridad' },
  { value: 'calidad', label: 'Calidad' },
  { value: 'procesos', label: 'Procesos' },
  { value: 'herramientas', label: 'Herramientas' },
  { value: 'normativas', label: 'Normativas' }
];

const audiences = [
  { value: 'administrativo', label: 'Administrativo' },
  { value: 'operativo', label: 'Operativo' },
  { value: 'todos', label: 'Todos' }
];

const emptyTraining = {
  title: '',
  description: '',
  video_url: '',
  thumbnail_url: '',
  form_url: '',
  target_audience: 'todos',
  companies: [],
  category: 'induccion',
  duration_minutes: 0,
  video_duration_seconds: null,
  is_mandatory: true,
  is_active: true,
  order: 0
};

const videoSourceTypes = [
  { value: 'link', label: 'Link de YouTube/Vimeo' },
  { value: 'upload', label: 'Subir video directamente' }
];

export default function ManageTrainings() {
  const [user, setUser] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTraining, setEditingTraining] = useState(null);
  const [formData, setFormData] = useState(emptyTraining);
  const [isUploading, setIsUploading] = useState(false);
  const [videoSourceType, setVideoSourceType] = useState('link');
  const [durationStatus, setDurationStatus] = useState('idle');
  const queryClient = useQueryClient();

  // Duración exacta del video: el servidor la usa para validar que el video se vio completo.
  const videoUrl = formData.video_url;
  useEffect(() => {
    if (!isDialogOpen || !videoUrl || !['youtube', 'direct'].includes(videoKind(videoUrl))) {
      setDurationStatus('idle');
      return undefined;
    }
    let cancelled = false;
    setDurationStatus('detecting');
    const timer = setTimeout(async () => {
      const seconds = await detectVideoDuration(videoUrl);
      if (cancelled) return;
      if (seconds > 0) {
        setFormData((f) => (f.video_url !== videoUrl ? f : {
          ...f,
          video_duration_seconds: Math.round(seconds),
          duration_minutes: f.duration_minutes || Math.ceil(seconds / 60),
        }));
        setDurationStatus('ok');
      } else {
        setDurationStatus('failed');
      }
    }, 800);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [videoUrl, isDialogOpen]);

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: trainings = [], isLoading } = useQuery({
    queryKey: ['trainings'],
    queryFn: () => base44.entities.Training.list('-created_date')
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Training.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['trainings']);
      toast.success('Capacitación creada exitosamente');
      setIsDialogOpen(false);
      resetForm();
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.Training.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['trainings']);
      toast.success('Capacitación actualizada');
      setIsDialogOpen(false);
      resetForm();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Training.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['trainings']);
      toast.success('Capacitación eliminada');
    }
  });

  const resetForm = () => {
    setFormData(emptyTraining);
    setEditingTraining(null);
    setVideoSourceType('link');
  };

  const handleEdit = (training) => {
    setEditingTraining(training);
    setFormData({
      title: training.title || '',
      description: training.description || '',
      video_url: training.video_url || '',
      thumbnail_url: training.thumbnail_url || '',
      form_url: training.form_url || '',
      target_audience: training.target_audience || 'todos',
      companies: training.companies || [],
      category: training.category || 'induccion',
      duration_minutes: training.duration_minutes || 0,
      video_duration_seconds: training.video_duration_seconds || null,
      is_mandatory: training.is_mandatory ?? true,
      is_active: training.is_active ?? true,
      order: training.order || 0
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.companies?.length) {
      toast.error('Selecciona al menos una empresa');
      return;
    }
    if (editingTraining) {
      updateMutation.mutate({ id: editingTraining.id, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleThumbnailUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setFormData({ ...formData, thumbnail_url: file_url });
      toast.success('Imagen subida exitosamente');
    } catch (error) {
      toast.error('Error al subir la imagen');
    }
    setIsUploading(false);
  };

  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setFormData((f) => ({ ...f, video_url: file_url, video_duration_seconds: null }));
      toast.success('Video subido exitosamente');
    } catch (error) {
      toast.error('Error al subir el video');
    }
    setIsUploading(false);
  };

  if (!user) {
    return null;
  }

  if (user.role !== 'admin') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-8 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Acceso restringido</h2>
            <p className="text-slate-500">Solo los administradores pueden gestionar capacitaciones.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Gestión de Capacitaciones</h1>
            <p className="text-slate-600 mt-1">Crear, editar y administrar contenido formativo</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-red-600 hover:bg-red-700">
                <Plus className="w-4 h-4" />
                Nueva capacitación
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingTraining ? 'Editar capacitación' : 'Nueva capacitación'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Label htmlFor="title">Título *</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="Nombre de la capacitación"
                      required
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label htmlFor="description">Descripción</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe el contenido de la capacitación"
                      rows={3}
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label>Fuente del video *</Label>
                    <Select
                      value={videoSourceType}
                      onValueChange={(value) => {
                        setVideoSourceType(value);
                        setFormData({ ...formData, video_url: '', video_duration_seconds: null });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {videoSourceTypes.map(type => (
                          <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {videoSourceType === 'link' ? (
                    <div className="md:col-span-2">
                      <Label htmlFor="video_url">URL del Video *</Label>
                      <Input
                        id="video_url"
                        value={formData.video_url}
                        onChange={(e) => setFormData({ ...formData, video_url: e.target.value, video_duration_seconds: null })}
                        placeholder="https://www.youtube.com/watch?v=..."
                        required
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Soporta YouTube, Vimeo o URL directa de video
                      </p>
                    </div>
                  ) : (
                    <div className="md:col-span-2">
                      <Label>Video *</Label>
                      <div className="flex items-center gap-4 mt-2">
                        {formData.video_url && (
                          <div className="flex items-center gap-2 px-3 py-2 bg-green-50 rounded-lg border border-green-200">
                            <Video className="w-4 h-4 text-green-600" />
                            <span className="text-sm text-green-700">Video subido</span>
                          </div>
                        )}
                        <Label 
                          htmlFor="video_file" 
                          className="cursor-pointer flex items-center gap-2 px-4 py-2 border border-dashed rounded-lg hover:bg-slate-50"
                        >
                          <Upload className="w-4 h-4" />
                          {isUploading ? 'Subiendo video...' : formData.video_url ? 'Cambiar video' : 'Subir video'}
                        </Label>
                        <input
                          id="video_file"
                          type="file"
                          accept="video/*"
                          className="hidden"
                          onChange={handleVideoUpload}
                          disabled={isUploading}
                        />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Formatos soportados: MP4, MOV, AVI, etc.
                      </p>
                    </div>
                  )}

                  <div className="md:col-span-2">
                    <Label>Imagen de portada</Label>
                    <div className="flex items-center gap-4 mt-2">
                      {formData.thumbnail_url && (
                        <img 
                          src={formData.thumbnail_url} 
                          alt="Thumbnail" 
                          className="w-24 h-16 object-cover rounded-lg"
                        />
                      )}
                      <Label 
                        htmlFor="thumbnail" 
                        className="cursor-pointer flex items-center gap-2 px-4 py-2 border border-dashed rounded-lg hover:bg-slate-50"
                      >
                        <Upload className="w-4 h-4" />
                        {isUploading ? 'Subiendo...' : 'Subir imagen'}
                      </Label>
                      <input
                        id="thumbnail"
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleThumbnailUpload}
                      />
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <Label htmlFor="form_url">URL del Formulario (Google Forms)</Label>
                    <Input
                      id="form_url"
                      value={formData.form_url}
                      onChange={(e) => setFormData({ ...formData, form_url: e.target.value })}
                      placeholder="https://forms.google.com/..."
                    />
                  </div>

                  <div>
                    <Label>Público objetivo *</Label>
                    <Select
                      value={formData.target_audience}
                      onValueChange={(value) => setFormData({ ...formData, target_audience: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {audiences.map(a => (
                          <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2">
                    <Label>Empresas que la verán *</Label>
                    <div className="mt-2">
                      <CompanySelector
                        idPrefix="training-company"
                        value={formData.companies}
                        onChange={(companies) => setFormData({ ...formData, companies })}
                      />
                    </div>
                  </div>

                  <div>
                    <Label>Categoría</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData({ ...formData, category: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map(c => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="md:col-span-2 -mt-2">
                    {durationStatus === 'detecting' && (
                      <p className="text-xs text-slate-500">Detectando la duración del video…</p>
                    )}
                    {durationStatus !== 'detecting' && formData.video_duration_seconds > 0 && (
                      <p className="text-xs text-emerald-700">
                        Duración del video: {formatDuration(formData.video_duration_seconds)}. La persona debe ver al menos el 90% (no se puede adelantar).
                      </p>
                    )}
                    {durationStatus === 'failed' && !formData.video_duration_seconds && (
                      <p className="text-xs text-amber-700">
                        No se pudo detectar la duración. Revisa que el video sea público o no listado; mientras tanto se usará la duración en minutos.
                      </p>
                    )}
                    {videoKind(formData.video_url) === 'vimeo' && (
                      <p className="text-xs text-amber-700">
                        Vimeo no informa el avance: la persona podrá marcarlo como visto cuando pase la duración en minutos. Para seguimiento real usa YouTube o sube el video.
                      </p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="duration">Duración (minutos)</Label>
                    <Input
                      id="duration"
                      type="number"
                      value={formData.duration_minutes}
                      onChange={(e) => setFormData({ ...formData, duration_minutes: parseInt(e.target.value) || 0 })}
                      min="0"
                    />
                  </div>

                  <div>
                    <Label htmlFor="order">Orden</Label>
                    <Input
                      id="order"
                      type="number"
                      value={formData.order}
                      onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Switch
                        id="mandatory"
                        checked={formData.is_mandatory}
                        onCheckedChange={(checked) => setFormData({ ...formData, is_mandatory: checked })}
                      />
                      <Label htmlFor="mandatory" className="cursor-pointer">Obligatoria</Label>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <Switch
                        id="active"
                        checked={formData.is_active}
                        onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                      />
                      <Label htmlFor="active" className="cursor-pointer">Activa</Label>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3">
                  <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                    Cancelar
                  </Button>
                  <Button type="submit" className="bg-red-600 hover:bg-red-700">
                    {editingTraining ? 'Guardar cambios' : 'Crear capacitación'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Trainings Table */}
        <Card className="border-0 shadow-lg">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Capacitación</TableHead>
                  <TableHead>Audiencia</TableHead>
                  <TableHead>Empresas</TableHead>
                  <TableHead>Categoría</TableHead>
                  <TableHead className="text-center">Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trainings.map((training) => (
                  <TableRow key={training.id} className="hover:bg-slate-50/50">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-16 h-10 rounded-lg bg-slate-100 overflow-hidden flex-shrink-0">
                          {training.thumbnail_url ? (
                            <img 
                              src={training.thumbnail_url} 
                              alt="" 
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Video className="w-4 h-4 text-slate-400" />
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-900">{training.title}</p>
                          <p className="text-xs text-slate-500">
                            {training.duration_minutes ? `${training.duration_minutes} min` : 'Sin duración'}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {training.target_audience}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <CompanyBadges companies={training.companies} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="capitalize">
                        {categories.find(c => c.value === training.category)?.label || training.category}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        {training.is_active ? (
                          <Badge className="bg-emerald-100 text-emerald-700">Activa</Badge>
                        ) : (
                          <Badge variant="outline" className="text-slate-500">Inactiva</Badge>
                        )}
                        {training.is_mandatory && (
                          <Badge className="bg-red-100 text-red-700">Obligatoria</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(training)}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (confirm('¿Eliminar esta capacitación?')) {
                              deleteMutation.mutate(training.id);
                            }
                          }}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {trainings.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-slate-500">
                      No hay capacitaciones creadas. Haz clic en "Nueva capacitación" para comenzar.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}