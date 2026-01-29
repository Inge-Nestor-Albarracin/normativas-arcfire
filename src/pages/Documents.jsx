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

const documentStructure = [
  {
    module: 'vista_principal',
    label: 'VISTA PRINCIPAL',
    categories: [
      {
        value: 'informacion_corporativa',
        label: 'INFORMACIÓN CORPORATIVA',
        subcategories: [
          { value: 'vision', label: 'Visión' },
          { value: 'valores_corporativos', label: 'Valores corporativos' },
          { value: 'politica_integral', label: 'Política integral (Calidad - Ambiental - SST)' },
          { value: 'objetivos_estrategicos', label: 'Objetivos estratégicos' },
          { value: 'organigrama_vigente', label: 'Organigrama vigente' },
          { value: 'mapa_procesos', label: 'Mapa de procesos' },
          { value: 'codigo_etica', label: 'Código de ética y conducta' },
          { value: 'reglamento_interno_trabajo', label: 'Reglamento Interno de Trabajo' },
          { value: 'reglamento_higiene_seguridad', label: 'Reglamento de Higiene y Seguridad Industrial' },
          { value: 'politica_proteccion_datos', label: 'Política de protección de datos personales' },
          { value: 'politica_acoso_laboral', label: 'Política de acoso laboral, acoso sexual, y discriminación' }
        ]
      },
      {
        value: 'comites_grupos_obligatorios',
        label: 'COMITÉS Y GRUPOS OBLIGATORIOS',
        subcategories: [
          { value: 'copasst_integrantes', label: 'COPASST - Integrantes principales y suplentes' },
          { value: 'copasst_actas', label: 'COPASST - Actas vigentes' },
          { value: 'copasst_cronograma', label: 'COPASST - Cronograma anual' },
          { value: 'convivencia_integrantes', label: 'Comité de Convivencia Laboral - Integrantes' },
          { value: 'convivencia_actas', label: 'Comité de Convivencia Laboral - Actas' },
          { value: 'brigada_integrantes', label: 'Brigada de Emergencia - Integrantes' },
          { value: 'brigada_roles', label: 'Brigada de Emergencia - Roles y responsabilidades' },
          { value: 'brigada_plan_emergencias', label: 'Brigada de Emergencia - Plan de emergencias' }
        ]
      }
    ]
  },
  {
    module: 'modulo_gh',
    label: 'MÓDULO GH',
    categories: [
      {
        value: 'politicas',
        label: 'POLÍTICAS',
        subcategories: [
          { value: 'politica_gestion_humana', label: 'Política de Gestión Humana' },
          { value: 'politica_bienestar', label: 'Política de bienestar y calidad de vida' },
          { value: 'politica_teletrabajo', label: 'Política de teletrabajo y trabajo remoto' },
          { value: 'politica_formacion', label: 'Política de formación y capacitación' }
        ]
      },
      {
        value: 'procedimientos',
        label: 'PROCEDIMIENTOS',
        subcategories: [
          { value: 'proc_seleccion_contratacion', label: 'Selección y contratación' },
          { value: 'proc_induccion', label: 'Inducción y reinducción' },
          { value: 'proc_evaluacion_desempeno', label: 'Evaluación de desempeño' },
          { value: 'proc_gestion_disciplinaria', label: 'Gestión disciplinaria' },
          { value: 'proc_novedades_nomina', label: 'Gestión de novedades de nómina' },
          { value: 'proc_retiro_personal', label: 'Retiro de personal' }
        ]
      },
      {
        value: 'manuales_guias_reglamentos',
        label: 'MANUALES Y GUÍAS Y REGLAMENTOS',
        subcategories: [
          { value: 'reglamento_interno_trabajo', label: 'Reglamento Interno de Trabajo' },
          { value: 'manual_funciones', label: 'Manual de funciones y perfiles de cargo' },
          { value: 'guia_induccion', label: 'Guía de inducción corporativa (onboarding)' },
          { value: 'manual_convivencia', label: 'Manual de convivencia laboral' }
        ]
      },
      {
        value: 'formatos',
        label: 'FORMATOS',
        subcategories: [
          { value: 'formato_general', label: 'Se pondrán todos los formatos que maneje este proceso' }
        ]
      },
      {
        value: 'documentos_registros',
        label: 'DOCUMENTOS Y REGISTROS',
        subcategories: [
          { value: 'indicadores_proceso', label: 'Indicadores del proceso' },
          { value: 'formatos_diligenciados', label: 'Formatos diligenciados' },
          { value: 'evaluaciones_desempeno_reg', label: 'Evaluaciones de desempeño' },
          { value: 'registros_capacitacion', label: 'Registros de capacitación' },
          { value: 'onboarding_reg', label: 'Onboarding' },
          { value: 'caracterizacion_proceso', label: 'Caracterización del proceso' }
        ]
      }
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
  const [expandedModules, setExpandedModules] = useState(['vista_principal']);
  const [expandedCategories, setExpandedCategories] = useState([]);
  const [expandedSubcategories, setExpandedSubcategories] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    file_url: '',
    main_module: 'vista_principal',
    main_category: 'informacion_corporativa',
    subcategory: 'vision',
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
      main_module: 'vista_principal',
      main_category: 'informacion_corporativa',
      subcategory: 'vision',
      target_audience: 'todos'
    });
  };

  const toggleModule = (moduleValue) => {
    setExpandedModules(prev => 
      prev.includes(moduleValue) 
        ? prev.filter(m => m !== moduleValue)
        : [...prev, moduleValue]
    );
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

  const getSubcategoriesForCategory = (moduleValue, categoryValue) => {
    const module = documentStructure.find(m => m.module === moduleValue);
    if (!module) return [];
    const category = module.categories.find(c => c.value === categoryValue);
    return category ? category.subcategories : [];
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

  const selectedModuleCategories = documentStructure.find(m => m.module === formData.main_module)?.categories || [];
  const selectedCategorySubcategories = getSubcategoriesForCategory(formData.main_module, formData.main_category);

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
                    <Label>Módulo</Label>
                    <Select
                      value={formData.main_module}
                      onValueChange={(value) => {
                        const newModule = documentStructure.find(m => m.module === value);
                        const firstCategory = newModule?.categories[0];
                        const firstSubcategory = firstCategory?.subcategories[0];
                        setFormData({ 
                          ...formData, 
                          main_module: value,
                          main_category: firstCategory?.value || '',
                          subcategory: firstSubcategory?.value || ''
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {documentStructure.map(mod => (
                          <SelectItem key={mod.module} value={mod.module}>{mod.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Categoría</Label>
                    <Select
                      value={formData.main_category}
                      onValueChange={(value) => {
                        const firstSubcategory = getSubcategoriesForCategory(formData.main_module, value)[0];
                        setFormData({ 
                          ...formData, 
                          main_category: value,
                          subcategory: firstSubcategory?.value || ''
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedModuleCategories.map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                        {selectedCategorySubcategories.map(sub => (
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
          <div className="space-y-6">
            {documentStructure.map((module) => (
              <Card key={module.module} className="border-slate-300 shadow-md">
                <Collapsible
                  open={expandedModules.includes(module.module)}
                  onOpenChange={() => toggleModule(module.module)}
                >
                  <CollapsibleTrigger asChild>
                    <div className="flex items-center justify-between p-6 cursor-pointer bg-gradient-to-r from-slate-50 to-slate-100 hover:from-slate-100 hover:to-slate-200 transition-colors border-b-2 border-slate-200">
                      <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center shadow-lg">
                          <FolderOpen className="w-7 h-7 text-white" />
                        </div>
                        <div>
                          <h2 className="text-2xl font-bold text-slate-900">{module.label}</h2>
                          <p className="text-sm text-slate-600">
                            {module.categories.length} {module.categories.length === 1 ? 'categoría' : 'categorías'}
                          </p>
                        </div>
                      </div>
                      {expandedModules.includes(module.module) ? (
                        <ChevronDown className="w-6 h-6 text-slate-500" />
                      ) : (
                        <ChevronRight className="w-6 h-6 text-slate-500" />
                      )}
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="p-6 space-y-4 bg-slate-50">
                      {module.categories.map((category) => (
                        <Card key={category.value} className="border-slate-200 shadow-sm">
                          <Collapsible
                            open={expandedCategories.includes(category.value)}
                            onOpenChange={() => toggleCategory(category.value)}
                          >
                            <CollapsibleTrigger asChild>
                              <div className="flex items-center justify-between p-5 cursor-pointer hover:bg-pink-50 transition-colors bg-pink-100/50 border-b border-pink-200">
                                <div className="flex items-center gap-3">
                                  <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-pink-200 to-pink-300 flex items-center justify-center">
                                    <FolderOpen className="w-6 h-6 text-pink-700" />
                                  </div>
                                  <div>
                                    <h3 className="text-lg font-bold text-slate-900">{category.label}</h3>
                                    <p className="text-xs text-slate-600">
                                      {category.subcategories.length} {category.subcategories.length === 1 ? 'subcategoría' : 'subcategorías'}
                                    </p>
                                  </div>
                                </div>
                                {expandedCategories.includes(category.value) ? (
                                  <ChevronDown className="w-5 h-5 text-slate-500" />
                                ) : (
                                  <ChevronRight className="w-5 h-5 text-slate-500" />
                                )}
                              </div>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <div className="p-4 space-y-2 bg-white">
                                {category.subcategories.map((subcat) => {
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
                                                <h4 className="font-semibold text-slate-900">{subcat.label}</h4>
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