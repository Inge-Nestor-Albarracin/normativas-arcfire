import React, { useState, useEffect } from 'react';
import { audienceDepartment } from '@/lib/departments';
import { base44 } from '@/api/base44Client';
import CompanySelector from '@/components/companies/CompanySelector';
import CompanyBadges from '@/components/companies/CompanyBadges';
import { fetchCompanyDocuments } from '@/api/companyContent';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Building2
} from 'lucide-react';
import { toast } from 'sonner';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const documentStructure = {
  sig: {
    label: 'SIG',
    hasSubcategories: true,
    categories: [
      { 
        value: 'calidad', 
        label: 'Calidad',
        subcategories: [
          { value: 'politicas', label: 'Políticas' },
          { value: 'procedimientos_sub', label: 'Procedimientos' },
          { value: 'programas', label: 'Programas' },
          { value: 'manuales_guias_reglamentos_sub', label: 'Manuales / Guías / Reglamentos' },
          { value: 'formatos_sub', label: 'Formatos' },
          { value: 'documentos_registros_sub', label: 'Documentos y Registros' }
        ]
      },
      { 
        value: 'ambiental', 
        label: 'Ambiental',
        subcategories: [
          { value: 'politicas', label: 'Políticas' },
          { value: 'procedimientos_sub', label: 'Procedimientos' },
          { value: 'programas', label: 'Programas' },
          { value: 'manuales_guias_reglamentos_sub', label: 'Manuales / Guías / Reglamentos' },
          { value: 'formatos_sub', label: 'Formatos' },
          { value: 'documentos_registros_sub', label: 'Documentos y Registros' }
        ]
      },
      { 
        value: 'sg_sst', 
        label: 'SG-SST',
        subcategories: [
          { value: 'politicas', label: 'Políticas' },
          { value: 'procedimientos_sub', label: 'Procedimientos' },
          { value: 'programas', label: 'Programas' },
          { value: 'manuales_guias_reglamentos_sub', label: 'Manuales / Guías / Reglamentos' },
          { value: 'formatos_sub', label: 'Formatos' },
          { value: 'documentos_registros_sub', label: 'Documentos y Registros' }
        ]
      }
    ]
  },
  gestion_estrategica: {
    label: 'Gestión Estratégica',
    categories: [
      { value: 'desplegables_politicas', label: 'Políticas' },
      { value: 'procedimientos', label: 'Procedimientos' },
      { value: 'manuales_guias_reglamentos', label: 'Manuales / Guías / Reglamentos' },
      { value: 'formatos', label: 'Formatos' },
      { value: 'documentos_registros', label: 'Documentos y Registros' }
    ]
  },
  produccion: {
    label: 'Producción',
    categories: [
      { value: 'desplegables_politicas', label: 'Políticas' },
      { value: 'procedimientos', label: 'Procedimientos' },
      { value: 'manuales_guias_reglamentos', label: 'Manuales / Guías / Reglamentos' },
      { value: 'formatos', label: 'Formatos' },
      { value: 'documentos_registros', label: 'Documentos y Registros' }
    ]
  },
  comercial: {
    label: 'Comercial',
    categories: [
      { value: 'desplegables_politicas', label: 'Políticas' },
      { value: 'procedimientos', label: 'Procedimientos' },
      { value: 'manuales_guias_reglamentos', label: 'Manuales / Guías / Reglamentos' },
      { value: 'formatos', label: 'Formatos' },
      { value: 'documentos_registros', label: 'Documentos y Registros' }
    ]
  },
  compras: {
    label: 'Compras',
    categories: [
      { value: 'desplegables_politicas', label: 'Políticas' },
      { value: 'procedimientos', label: 'Procedimientos' },
      { value: 'manuales_guias_reglamentos', label: 'Manuales / Guías / Reglamentos' },
      { value: 'formatos', label: 'Formatos' },
      { value: 'documentos_registros', label: 'Documentos y Registros' }
    ]
  },
  tesoreria: {
    label: 'Tesorería',
    categories: [
      { value: 'desplegables_politicas', label: 'Políticas' },
      { value: 'procedimientos', label: 'Procedimientos' },
      { value: 'manuales_guias_reglamentos', label: 'Manuales / Guías / Reglamentos' },
      { value: 'formatos', label: 'Formatos' },
      { value: 'documentos_registros', label: 'Documentos y Registros' }
    ]
  },
  contabilidad: {
    label: 'Contabilidad',
    categories: [
      { value: 'desplegables_politicas', label: 'Políticas' },
      { value: 'procedimientos', label: 'Procedimientos' },
      { value: 'manuales_guias_reglamentos', label: 'Manuales / Guías / Reglamentos' },
      { value: 'formatos', label: 'Formatos' },
      { value: 'documentos_registros', label: 'Documentos y Registros' }
    ]
  },
  modulo_gh: {
    label: 'Módulo Gestión Humana',
    categories: [
      { value: 'desplegables_politicas', label: 'Políticas' },
      { value: 'procedimientos', label: 'Procedimientos' },
      { value: 'manuales_guias_reglamentos', label: 'Manuales / Guías / Reglamentos' },
      { value: 'formatos', label: 'Formatos' },
      { value: 'documentos_registros', label: 'Documentos y Registros' }
    ]
  }
};

const audiences = [
  { value: 'administrativo', label: 'Administrativo' },
  { value: 'operativo', label: 'Operativo' },
  { value: 'todos', label: 'Todos' }
];

export default function Documents() {
  const [user, setUser] = useState(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [expandedModules, setExpandedModules] = useState([]);
  const [expandedCategories, setExpandedCategories] = useState([]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    file_url: '',
    main_module: 'sig',
    main_category: 'calidad',
    subcategory: 'politicas',
    target_audience: 'todos',
    companies: []
  });
  const [expandedSubcategories, setExpandedSubcategories] = useState([]);
  const queryClient = useQueryClient();

  useEffect(() => {
    const loadUser = async () => {
      const currentUser = await base44.auth.me();
      setUser(currentUser);
    };
    loadUser();
  }, []);

  const { data: documents = [], isLoading } = useQuery({
    // Admin lee todo; el resto recibe solo los documentos de sus empresas.
    queryKey: ['documents', user?.role],
    queryFn: () => user?.role === 'admin'
      ? base44.entities.Document.filter({ is_active: true }, '-created_date')
      : fetchCompanyDocuments(),
    enabled: !!user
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
      main_module: 'sig',
      main_category: 'calidad',
      subcategory: 'politicas',
      target_audience: 'todos',
      companies: []
    });
  };

  const toggleModule = (moduleValue) => {
    setExpandedModules(prev => 
      prev.includes(moduleValue) 
        ? prev.filter(m => m !== moduleValue)
        : [...prev, moduleValue]
    );
  };

  const toggleCategory = (categoryId) => {
    setExpandedCategories(prev => 
      prev.includes(categoryId) 
        ? prev.filter(c => c !== categoryId)
        : [...prev, categoryId]
    );
  };

  const toggleSubcategory = (subcategoryId) => {
    setExpandedSubcategories(prev => 
      prev.includes(subcategoryId) 
        ? prev.filter(s => s !== subcategoryId)
        : [...prev, subcategoryId]
    );
  };

  const openDialogWithPrefilledData = (module, category, subcategory = undefined) => {
    setFormData({
      title: '',
      description: '',
      file_url: '',
      main_module: module,
      main_category: category,
      subcategory: subcategory,
      target_audience: 'todos',
      companies: []
    });
    setIsDialogOpen(true);
  };

  const getDocumentsByCategory = (module, category) => {
    return filteredDocuments.filter((doc) => doc.main_module === module && doc.main_category === category && !doc.subcategory);
  };

  const getDocumentsBySubcategory = (module, category, subcategory) => {
    return filteredDocuments.filter((doc) => doc.main_module === module && doc.main_category === category && doc.subcategory === subcategory);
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
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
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
    if (!formData.companies?.length) {
      toast.error('Selecciona al menos una empresa');
      return;
    }
    createMutation.mutate(formData);
  };

  const filteredDocuments = documents.filter(doc => {
    const matchesAudience = doc.target_audience === 'todos' || 
                           doc.target_audience === audienceDepartment(user?.department) ||
                           user?.role === 'admin';
    return matchesAudience;
  });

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
                        const module = documentStructure[value];
                        const firstCategory = module?.categories[0];
                        const firstSubcategory = firstCategory?.subcategories?.[0];
                        setFormData({ 
                          ...formData, 
                          main_module: value,
                          main_category: firstCategory?.value || 'desplegables_politicas',
                          subcategory: firstSubcategory?.value || undefined
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(documentStructure).map(([key, mod]) => (
                          <SelectItem key={key} value={key}>{mod.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Categoría</Label>
                    <Select
                      value={formData.main_category}
                      onValueChange={(value) => {
                        const category = documentStructure[formData.main_module]?.categories.find(c => c.value === value);
                        const firstSubcategory = category?.subcategories?.[0];
                        setFormData({ 
                          ...formData, 
                          main_category: value,
                          subcategory: firstSubcategory?.value || undefined
                        });
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {documentStructure[formData.main_module]?.categories.map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {documentStructure[formData.main_module]?.hasSubcategories && (
                    <div>
                      <Label>Subcategoría</Label>
                      <Select
                        value={formData.subcategory}
                        onValueChange={(value) => {
                          setFormData({ 
                            ...formData, 
                            subcategory: value
                          });
                        }}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {documentStructure[formData.main_module]?.categories
                            .find(c => c.value === formData.main_category)
                            ?.subcategories?.map(sub => (
                              <SelectItem key={sub.value} value={sub.value}>{sub.label}</SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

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

                  <div>
                    <Label>Empresas que lo verán *</Label>
                    <div className="mt-2">
                      <CompanySelector
                        idPrefix="document-company"
                        value={formData.companies || []}
                        onChange={(companies) => setFormData({ ...formData, companies })}
                      />
                    </div>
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
            {Object.entries(documentStructure).map(([moduleKey, module]) => (
              <Card key={moduleKey} className="border-slate-300 shadow-md">
                <Collapsible
                  open={expandedModules.includes(moduleKey)}
                  onOpenChange={() => toggleModule(moduleKey)}
                >
                  <CollapsibleTrigger asChild>
                    <div className="flex items-center justify-between p-5 cursor-pointer hover:bg-gray-50 transition-all bg-white border-b border-slate-200">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-xl bg-red-200 flex items-center justify-center shadow-sm">
                          <Building2 className="w-7 h-7 text-red-700" />
                        </div>
                        <div>
                          <h2 className="text-xl font-bold text-slate-900">{module.label}</h2>
                          <p className="text-sm text-slate-600">
                            {module.categories.length} {module.categories.length === 1 ? 'categoría' : 'categorías'}
                          </p>
                        </div>
                      </div>
                      {expandedModules.includes(moduleKey) ? (
                        <ChevronDown className="w-6 h-6 text-slate-600" />
                      ) : (
                        <ChevronRight className="w-6 h-6 text-slate-600" />
                      )}
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="p-4 space-y-3 bg-slate-50">
                      {module.categories.map((category) => {
                        // Si tiene subcategorías, mostrar estructura anidada
                        if (module.hasSubcategories && category.subcategories) {
                          return (
                            <Card key={category.value} className="border-slate-200 shadow-sm">
                              <Collapsible
                                open={expandedCategories.includes(`${moduleKey}_${category.value}`)}
                                onOpenChange={() => toggleCategory(`${moduleKey}_${category.value}`)}
                              >
                                <CollapsibleTrigger asChild>
                                  <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors">
                                    <div className="flex items-center gap-3">
                                      <div className="w-10 h-10 rounded-lg bg-blue-200 flex items-center justify-center">
                                        <FolderOpen className="w-5 h-5 text-blue-700" />
                                      </div>
                                      <div>
                                        <h3 className="font-bold text-slate-900">{category.label}</h3>
                                        <p className="text-xs text-slate-500">
                                          {category.subcategories.length} subcategorías
                                        </p>
                                      </div>
                                    </div>
                                    {expandedCategories.includes(`${moduleKey}_${category.value}`) ? (
                                      <ChevronDown className="w-4 h-4 text-slate-400" />
                                    ) : (
                                      <ChevronRight className="w-4 h-4 text-slate-400" />
                                    )}
                                  </div>
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <div className="px-4 pb-4 space-y-2">
                                    {category.subcategories.map((subcategory) => {
                                      const subcatDocs = getDocumentsBySubcategory(moduleKey, category.value, subcategory.value);
                                      return (
                                        <Card key={subcategory.value} className="border-slate-200 bg-slate-50">
                                          <Collapsible
                                            open={expandedSubcategories.includes(`${moduleKey}_${category.value}_${subcategory.value}`)}
                                            onOpenChange={() => toggleSubcategory(`${moduleKey}_${category.value}_${subcategory.value}`)}
                                          >
                                            <CollapsibleTrigger asChild>
                                             <div className="flex items-center justify-between p-3 cursor-pointer hover:bg-white transition-colors">
                                               <div className="flex items-center gap-2">
                                                 <div className="w-8 h-8 rounded-lg bg-green-200 flex items-center justify-center">
                                                   <FileText className="w-4 h-4 text-green-700" />
                                                 </div>
                                                 <div>
                                                   <h4 className="font-semibold text-sm text-slate-900">{subcategory.label}</h4>
                                                   <p className="text-xs text-slate-500">
                                                     {subcatDocs.length} {subcatDocs.length === 1 ? 'documento' : 'documentos'}
                                                   </p>
                                                 </div>
                                               </div>
                                               <div className="flex items-center gap-2">
                                                 {isAdmin && (
                                                   <Button
                                                     size="sm"
                                                     variant="ghost"
                                                     onClick={(e) => {
                                                       e.stopPropagation();
                                                       openDialogWithPrefilledData(moduleKey, category.value, subcategory.value);
                                                     }}
                                                     className="h-7 px-2 text-xs gap-1 hover:bg-red-50 hover:text-red-600"
                                                   >
                                                     <Plus className="w-3 h-3" />
                                                     Agregar
                                                   </Button>
                                                 )}
                                                 {expandedSubcategories.includes(`${moduleKey}_${category.value}_${subcategory.value}`) ? (
                                                   <ChevronDown className="w-4 h-4 text-slate-400" />
                                                 ) : (
                                                   <ChevronRight className="w-4 h-4 text-slate-400" />
                                                 )}
                                               </div>
                                             </div>
                                            </CollapsibleTrigger>
                                            <CollapsibleContent>
                                              <div className="px-3 pb-3 space-y-2">
                                                {subcatDocs.length === 0 ? (
                                                  <div className="text-center py-6 text-slate-500 text-xs">
                                                    {isAdmin ? 'No hay documentos.' : 'No hay documentos disponibles.'}
                                                  </div>
                                                ) : (
                                                  subcatDocs.map((doc) => (
                                                    <div
                                                      key={doc.id}
                                                      className="flex items-center justify-between p-2 bg-white rounded-lg border border-slate-200 hover:shadow-sm transition-shadow"
                                                    >
                                                      <div className="flex items-center gap-2 flex-1">
                                                        <FileText className="w-4 h-4 text-slate-400" />
                                                        <div className="flex-1">
                                                          <p className="text-sm font-medium text-slate-900">{doc.title}</p>
                                                          {doc.description && (
                                                            <p className="text-xs text-slate-500 line-clamp-1">{doc.description}</p>
                                                          )}
                                                          <Badge variant="outline" className="capitalize text-xs mt-1">
                                                            {doc.target_audience}
                                                          </Badge>
                                                          {isAdmin && <div className="mt-1"><CompanyBadges companies={doc.companies} /></div>}
                                                        </div>
                                                      </div>
                                                      <div className="flex items-center gap-2">
                                                        <a
                                                          href={doc.file_url}
                                                          target="_blank"
                                                          rel="noopener noreferrer"
                                                          download
                                                        >
                                                          <Button size="sm" variant="outline" className="gap-2 text-xs h-8">
                                                            <Download className="w-3 h-3" />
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
                                                            className="text-red-600 hover:text-red-700 hover:bg-red-50 h-8"
                                                          >
                                                            <Trash2 className="w-3 h-3" />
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
                          );
                        }
                        
                        // Sin subcategorías (módulos normales)
                        const categoryDocs = getDocumentsByCategory(moduleKey, category.value);
                        return (
                          <Card key={category.value} className="border-slate-200 shadow-sm">
                            <Collapsible
                              open={expandedCategories.includes(`${moduleKey}_${category.value}`)}
                              onOpenChange={() => toggleCategory(`${moduleKey}_${category.value}`)}
                            >
                              <CollapsibleTrigger asChild>
                                <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50 transition-colors">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-green-200 flex items-center justify-center">
                                      <FolderOpen className="w-5 h-5 text-green-700" />
                                    </div>
                                    <div>
                                      <h3 className="font-bold text-slate-900">{category.label}</h3>
                                      <p className="text-xs text-slate-500">
                                        {categoryDocs.length} {categoryDocs.length === 1 ? 'documento' : 'documentos'}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    {isAdmin && (
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          openDialogWithPrefilledData(moduleKey, category.value);
                                        }}
                                        className="h-8 px-3 text-xs gap-1 hover:bg-red-50 hover:text-red-600"
                                      >
                                        <Plus className="w-3 h-3" />
                                        Agregar
                                      </Button>
                                    )}
                                    {expandedCategories.includes(`${moduleKey}_${category.value}`) ? (
                                      <ChevronDown className="w-4 h-4 text-slate-400" />
                                    ) : (
                                      <ChevronRight className="w-4 h-4 text-slate-400" />
                                    )}
                                  </div>
                                </div>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                <div className="px-4 pb-4 space-y-2">
                                  {categoryDocs.length === 0 ? (
                                    <div className="text-center py-8 text-slate-500 text-sm">
                                      {isAdmin ? 'No hay documentos. Agrega uno nuevo.' : 'No hay documentos disponibles.'}
                                    </div>
                                  ) : (
                                    categoryDocs.map((doc) => (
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
                                            {isAdmin && <div className="mt-1"><CompanyBadges companies={doc.companies} /></div>}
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