import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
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
  FileText,
  Download,
  Plus,
  Upload,
  Trash2,
  Search,
  FolderOpen,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const mainCategories = [
  { 
    value: 'informacion_corporativa', 
    label: 'INFORMACIÓN CORPORATIVA',
    subcategories: [
      { value: 'comites_grupos_obligatorios', label: 'COMITÉS Y GRUPOS OBLIGATORIOS' },
      { value: 'comite_convivencia_laboral', label: 'Comité de Convivencia Laboral' },
      { value: 'copasst', label: 'COPASST' },
      { value: 'brigada_emergencia', label: 'Brigada de Emergencia' }
    ]
  }
];

const audiences = [
  { value: 'administrativo', label: 'Administrativo' },
  { value: 'operativo', label: 'Operativo' },
  { value: 'todos', label: 'Todos' }
];

export default function Documents() {
  const [user, setUser] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [expandedCategories, setExpandedCategories] = useState(['informacion_corporativa']);
  const [expandedSubcategories, setExpandedSubcategories] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    file_url: '',
    main_category: 'informacion_corporativa',
    subcategory: 'comites_grupos_obligatorios',
    target_audience: 'todos'
  });
  const queryClient = useQueryClient();

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.filter({ is_active: true }, '-created_date')
  });

  const createMutation = useMutation({
    mutationFn: (data) => base44.entities.Document.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['documents']);
      toast.success('Documento agregado exitosamente');
      setIsDialogOpen(false);
      resetForm();
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Document.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['documents']);
      toast.success('Documento eliminado');
    }
  });

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      file_url: '',
      main_category: 'informacion_corporativa',
      subcategory: 'comites_grupos_obligatorios',
      target_audience: 'todos'
    });
  };

  const toggleCategory = (categoryValue) => {
    setExpandedCategories(prev => 
      prev.includes(categoryValue) 
        ? prev.filter(c => c !== categoryValue)
        : [...prev, categoryValue]
    );
  };

  const toggleSubcategory = (subcategoryValue) => {
    setExpandedSubcategories(prev => 
      prev.includes(subcategoryValue) 
        ? prev.filter(c => c !== subcategoryValue)
        : [...prev, subcategoryValue]
    );
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast.error('Solo se permiten archivos PDF');
      return;
    }

    setIsUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setFormData({ ...formData, file_url });
      toast.success('Archivo subido exitosamente');
    } catch (error) {
      toast.error('Error al subir el archivo');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.file_url) {
      toast.error('Debes subir un archivo PDF');
      return;
    }
    createMutation.mutate(formData);
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesAudience = doc.target_audience === 'todos' || 
                           doc.target_audience === user?.department ||
                           user?.role === 'admin';
    return matchesAudience;
  });

  const getDocumentsBySubcategory = (subcategory) => {
    return filteredDocuments.filter(doc => doc.subcategory === subcategory);
  };

  const isAdmin = user?.role === 'admin';

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Documentación RRHH</h1>
            <p className="text-slate-600 mt-1">Accede a políticas, procedimientos y documentos corporativos</p>
          </div>
          {isAdmin && (
            <Dialog open={isDialogOpen} onOpenChange={(open) => {
              setIsDialogOpen(open);
              if (!open) resetForm();
            }}>
              <DialogTrigger asChild>
                <Button className="gap-2 bg-red-600 hover:bg-red-700">
                  <Plus className="w-4 h-4" />
                  Agregar documento
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-xl">
                <DialogHeader>
                  <DialogTitle>Subir nuevo documento</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="title">Título del documento *</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="Ej: Manual de Inducción"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="description">Descripción</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe brevemente el contenido del documento"
                      rows={3}
                    />
                  </div>

                  <div>
                    <Label>Subcategoría</Label>
                    <Select
                      value={formData.subcategory}
                      onValueChange={(value) => setFormData({ ...formData, subcategory: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {mainCategories[0].subcategories.map(sub => (
                          <SelectItem key={sub.value} value={sub.value}>{sub.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Archivo PDF *</Label>
                    <div className="mt-2">
                      {formData.file_url ? (
                        <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                          <FileText className="w-5 h-5 text-green-600" />
                          <span className="text-sm text-green-700 flex-1">Archivo cargado exitosamente</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setFormData({ ...formData, file_url: '' })}
                          >
                            Cambiar
                          </Button>
                        </div>
                      ) : (
                        <Label 
                          htmlFor="file-upload" 
                          className="cursor-pointer flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-300 rounded-lg hover:border-slate-400 hover:bg-slate-50 transition-colors"
                        >
                          <Upload className="w-8 h-8 text-slate-400 mb-2" />
                          <span className="text-sm font-medium text-slate-700">
                            {isUploading ? 'Subiendo...' : 'Click para subir PDF'}
                          </span>
                          <span className="text-xs text-slate-500 mt-1">Solo archivos PDF</span>
                          <input
                            id="file-upload"
                            type="file"
                            accept="application/pdf"
                            className="hidden"
                            onChange={handleFileUpload}
                            disabled={isUploading}
                          />
                        </Label>
                      )}
                    </div>
                  </div>

                  <div>
                    <Label>Público objetivo</Label>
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

                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" className="bg-red-600 hover:bg-red-700" disabled={isUploading}>
                      Agregar documento
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {/* Documents Structure */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-800"></div>
          </div>
        ) : (
          <div className="space-y-4">
            {mainCategories.map((mainCat) => (
              <Card key={mainCat.value} className="border-slate-200 shadow-sm">
                <Collapsible
                  open={expandedCategories.includes(mainCat.value)}
                  onOpenChange={() => toggleCategory(mainCat.value)}
                >
                  <CollapsibleTrigger asChild>
                    <div className="flex items-center justify-between p-6 cursor-pointer hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-red-100 to-red-200 flex items-center justify-center">
                          <FolderOpen className="w-6 h-6 text-red-700" />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-slate-900">{mainCat.label}</h2>
                          <p className="text-sm text-slate-500">
                            {mainCat.subcategories.length} subcategorías
                          </p>
                        </div>
                      </div>
                      {expandedCategories.includes(mainCat.value) ? (
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                      ) : (
                        <ChevronRight className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="px-6 pb-6 space-y-3">
                      {mainCat.subcategories.map((subcat) => {
                        const subcatDocs = getDocumentsBySubcategory(subcat.value);
                        return (
                          <Card key={subcat.value} className="border-slate-200 bg-slate-50">
                            <Collapsible
                              open={expandedSubcategories.includes(subcat.value)}
                              onOpenChange={() => toggleSubcategory(subcat.value)}
                            >
                              <CollapsibleTrigger asChild>
                                <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-slate-100 transition-colors">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center border border-slate-200">
                                      <FileText className="w-5 h-5 text-slate-600" />
                                    </div>
                                    <div>
                                      <h3 className="font-semibold text-slate-900">{subcat.label}</h3>
                                      <p className="text-xs text-slate-500">
                                        {subcatDocs.length} {subcatDocs.length === 1 ? 'documento' : 'documentos'}
                                      </p>
                                    </div>
                                  </div>
                                  {expandedSubcategories.includes(subcat.value) ? (
                                    <ChevronDown className="w-4 h-4 text-slate-400" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4 text-slate-400" />
                                  )}
                                </div>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                <div className="px-4 pb-4 space-y-2">
                                  {subcatDocs.length === 0 ? (
                                    <div className="text-center py-8 text-slate-500 text-sm">
                                      {isAdmin ? 'No hay documentos. Agrega uno nuevo.' : 'No hay documentos disponibles.'}
                                    </div>
                                  ) : (
                                    subcatDocs.map((doc) => (
                                      <div
                                        key={doc.id}
                                        className="flex items-center justify-between p-3 bg-white rounded-lg border border-slate-200 hover:shadow-sm transition-shadow"
                                      >
                                        <div className="flex items-center gap-3 flex-1">
                                          <FileText className="w-5 h-5 text-slate-400" />
                                          <div className="flex-1">
                                            <p className="font-medium text-slate-900">{doc.title}</p>
                                            {doc.description && (
                                              <p className="text-xs text-slate-500 line-clamp-1">{doc.description}</p>
                                            )}
                                            <Badge variant="outline" className="capitalize text-xs mt-1">
                                              {doc.target_audience}
                                            </Badge>
                                          </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                          <a
                                            href={doc.file_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            download
                                          >
                                            <Button size="sm" variant="outline" className="gap-2">
                                              <Download className="w-4 h-4" />
                                              Descargar
                                            </Button>
                                          </a>
                                          {isAdmin && (
                                            <Button
                                              size="sm"
                                              variant="ghost"
                                              onClick={() => {
                                                if (confirm('¿Eliminar este documento?')) {
                                                  deleteMutation.mutate(doc.id);
                                                }
                                              }}
                                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                            >
                                              <Trash2 className="w-4 h-4" />
                                            </Button>
                                          )}
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                              </CollapsibleContent>
                            </Collapsible>
                          </Card>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}