import React, { useState, useRef } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Newspaper, Plus, Pencil, Trash2, Pin, PinOff, ImagePlus, X, EyeOff, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import CompanySelector from '@/components/companies/CompanySelector';
import { companyLabel, COMPANY_IDS } from '@/lib/companies';
import { formatTimestampDate } from '@/lib/dates';
import { fetchCompanyNews } from '@/api/companyContent';

const MAX_IMAGES = 10;
const MAX_IMAGE_MB = 8;
const emptyPost = { title: '', body: '', image_urls: [], companies: [], is_pinned: false, is_published: true };

// Publicar en el tablón: administradores y personas del área de Gestión Humana.
export const canManageNews = (user) => user?.role === 'admin' || user?.department === 'gestion_humana';

const formatPostDate = (value) => formatTimestampDate(value, { day: 'numeric', month: 'long', year: 'numeric' });

function NewsCard({ post, canManage, onEdit, onDelete, onTogglePin, onOpenImage }) {
  const [cover, ...rest] = post.image_urls || [];
  return (
    <Card className="overflow-hidden border-slate-200 shadow-sm">
      {cover && (
        <button type="button" className="block w-full bg-slate-100" onClick={() => onOpenImage(cover)}>
          <img src={cover} alt="" className="w-full max-h-[420px] object-cover" loading="lazy" />
        </button>
      )}
      <CardContent className="p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {post.is_pinned && <Badge className="bg-red-100 text-red-700 border-red-200"><Pin className="w-3 h-3 mr-1" />Fijada</Badge>}
          {post.is_published === false && <Badge variant="outline" className="text-slate-600"><EyeOff className="w-3 h-3 mr-1" />Oculta</Badge>}
          {(post.companies || []).length === 0
            ? <Badge variant="outline" className="text-xs">Todas las empresas</Badge>
            : post.companies.map((c) => <Badge key={c} variant="outline" className="text-xs">{companyLabel(c)}</Badge>)}
        </div>
        <h2 className="text-xl font-semibold text-slate-900">{post.title}</h2>
        <p className="text-xs text-slate-500">
          {formatPostDate(post.created_date)}{post.author_name ? ` · ${post.author_name}` : ''}
        </p>
        {post.body && <p className="text-slate-700 whitespace-pre-line">{post.body}</p>}
        {rest.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
            {rest.map((url, i) => (
              <button key={`${url}-${i}`} type="button" onClick={() => onOpenImage(url)} className="aspect-square overflow-hidden rounded-lg bg-slate-100">
                <img src={url} alt="" className="w-full h-full object-cover hover:scale-105 transition-transform" loading="lazy" />
              </button>
            ))}
          </div>
        )}
        {canManage && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            <Button variant="ghost" size="sm" onClick={() => onEdit(post)}><Pencil className="w-4 h-4 mr-1" />Editar</Button>
            <Button variant="ghost" size="sm" onClick={() => onTogglePin(post)}>
              {post.is_pinned ? <><PinOff className="w-4 h-4 mr-1" />Desfijar</> : <><Pin className="w-4 h-4 mr-1" />Fijar arriba</>}
            </Button>
            <Button variant="ghost" size="sm" className="text-red-600 hover:text-red-700" onClick={() => onDelete(post)}><Trash2 className="w-4 h-4 mr-1" />Eliminar</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function News() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = canManageNews(user);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyPost);
  const [uploading, setUploading] = useState(false);
  const [openImage, setOpenImage] = useState(null);
  // Cambia al cerrar el formulario: una subida que termine después no se pega en otra noticia.
  const uploadToken = useRef(0);

  const { data: posts = [], isLoading, isError } = useQuery({
    queryKey: ['news', user?.email, canManage],
    // Quien publica lee todo; el resto recibe solo lo de sus empresas desde el servidor.
    queryFn: () => (canManage ? base44.entities.NewsPost.list('-created_date', 1000) : fetchCompanyNews()),
    enabled: !!user,
  });

  const sorted = [...posts].sort((a, b) =>
    Number(!!b.is_pinned) - Number(!!a.is_pinned) ||
    String(b.created_date || '').localeCompare(String(a.created_date || '')));

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['news'] });

  const saveMutation = useMutation({
    mutationFn: (data) => (editing
      ? base44.entities.NewsPost.update(editing.id, data)
      : base44.entities.NewsPost.create({ ...data, author_name: user.full_name || user.email, author_email: user.email })),
    onSuccess: () => {
      refresh();
      toast.success(editing ? 'Noticia actualizada' : 'Noticia publicada');
      closeDialog();
    },
    onError: () => toast.error('No se pudo guardar la noticia.'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => base44.entities.NewsPost.update(id, data),
    onSuccess: refresh,
    onError: () => toast.error('No se pudo actualizar la noticia.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.NewsPost.delete(id),
    onSuccess: () => { refresh(); toast.success('Noticia eliminada'); },
    onError: () => toast.error('No se pudo eliminar la noticia.'),
  });

  const openNew = () => { uploadToken.current += 1; setUploading(false); setEditing(null); setForm(emptyPost); setIsDialogOpen(true); };
  const openEdit = (post) => {
    uploadToken.current += 1;
    setUploading(false);
    setEditing(post);
    setForm({
      title: post.title || '',
      body: post.body || '',
      image_urls: [...new Set(post.image_urls || [])],
      companies: (post.companies || []).filter((c) => COMPANY_IDS.includes(c)),
      is_pinned: !!post.is_pinned,
      is_published: post.is_published !== false,
    });
    setIsDialogOpen(true);
  };
  const closeDialog = () => {
    uploadToken.current += 1;
    setUploading(false);
    setIsDialogOpen(false);
    setEditing(null);
    setForm(emptyPost);
  };

  const handleImages = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const room = MAX_IMAGES - form.image_urls.length;
    if (room <= 0) { toast.error(`Máximo ${MAX_IMAGES} imágenes por noticia.`); return; }
    const valid = files.filter((f) => {
      if (!f.type.startsWith('image/')) { toast.error(`${f.name} no es una imagen.`); return false; }
      if (f.size > MAX_IMAGE_MB * 1024 * 1024) { toast.error(`${f.name} pesa más de ${MAX_IMAGE_MB} MB.`); return false; }
      return true;
    });
    if (valid.length > room) {
      toast.warning(`Solo se agregarán ${room} de ${valid.length} imágenes (máximo ${MAX_IMAGES} por noticia).`);
    }
    const toUpload = valid.slice(0, room);
    if (!toUpload.length) return;
    const token = uploadToken.current;
    setUploading(true);
    let failed = 0;
    for (const file of toUpload) {
      try {
        const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
        if (token !== uploadToken.current) return;
        // Cada imagen se agrega apenas sube: si otra falla, las anteriores no se pierden.
        setForm((f) => (f.image_urls.length >= MAX_IMAGES || f.image_urls.includes(file_url)
          ? f
          : { ...f, image_urls: [...f.image_urls, file_url] }));
      } catch {
        if (token !== uploadToken.current) return;
        failed += 1;
      }
    }
    if (token !== uploadToken.current) return;
    setUploading(false);
    if (failed) toast.error(failed === 1 ? 'No se pudo subir una imagen.' : `No se pudieron subir ${failed} imágenes.`);
  };

  const removeImage = (url) => setForm((f) => ({ ...f, image_urls: f.image_urls.filter((u) => u !== url) }));
  const makeCover = (url) => setForm((f) => ({ ...f, image_urls: [url, ...f.image_urls.filter((u) => u !== url)] }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) { toast.error('Escribe un título.'); return; }
    if (uploading) { toast.error('Espera a que terminen de subir las imágenes.'); return; }
    saveMutation.mutate({
      ...form,
      title: form.title.trim(),
      image_urls: [...new Set(form.image_urls)].slice(0, MAX_IMAGES),
      companies: form.companies.filter((c) => COMPANY_IDS.includes(c)),
    });
  };

  const handleDelete = (post) => {
    if (window.confirm(`¿Eliminar la noticia "${post.title}"? Esta acción no se puede deshacer.`)) {
      deleteMutation.mutate(post.id);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-3xl mx-auto px-3 sm:px-6 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2"><Newspaper className="w-7 h-7 text-red-600" />Noticias</h1>
            <p className="text-slate-600 mt-1">Novedades y comunicados de Gestión Humana</p>
          </div>
          {canManage && (
            <Button className="gap-2 bg-red-600 hover:bg-red-700" onClick={openNew}><Plus className="w-4 h-4" />Nueva noticia</Button>
          )}
        </div>

        {(isLoading || !user) && <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-slate-400" /></div>}
        {isError && !posts.length && <p className="text-center text-slate-600 py-16">No se pudieron cargar las noticias. Intenta de nuevo.</p>}
        {!isLoading && !(isError && !posts.length) && sorted.length === 0 && (
          <Card className="border-dashed border-slate-300">
            <CardContent className="py-16 text-center text-slate-500">
              <Newspaper className="w-10 h-10 mx-auto mb-3 text-slate-300" />
              {canManage ? 'Aún no hay noticias. Publica la primera con "Nueva noticia".' : 'Aún no hay noticias publicadas.'}
            </CardContent>
          </Card>
        )}

        <div className="space-y-6">
          {sorted.map((post) => (
            <NewsCard
              key={post.id}
              post={post}
              canManage={canManage}
              onEdit={openEdit}
              onDelete={handleDelete}
              onTogglePin={(p) => updateMutation.mutate({ id: p.id, data: { is_pinned: !p.is_pinned } })}
              onOpenImage={setOpenImage}
            />
          ))}
        </div>
      </div>

      {/* Imagen ampliada */}
      <Dialog open={!!openImage} onOpenChange={(open) => { if (!open) setOpenImage(null); }}>
        <DialogContent className="max-w-4xl p-2 bg-black border-0">
          <DialogTitle className="sr-only">Imagen de la noticia</DialogTitle>
          <DialogDescription className="sr-only">Vista ampliada</DialogDescription>
          {openImage && <img src={openImage} alt="" className="w-full max-h-[85vh] object-contain" />}
        </DialogContent>
      </Dialog>

      {/* Crear / editar */}
      {canManage && (
        <Dialog open={isDialogOpen} onOpenChange={(open) => { if (!open) closeDialog(); }}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>{editing ? 'Editar noticia' : 'Nueva noticia'}</DialogTitle></DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="news-title">Título *</Label>
                <Input id="news-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ej: Celebración de fin de año" required />
              </div>
              <div>
                <Label htmlFor="news-body">Texto</Label>
                <Textarea id="news-body" value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={6} placeholder="Escribe la noticia o comunicado..." />
              </div>
              <div>
                <Label>Imágenes ({form.image_urls.length}/{MAX_IMAGES})</Label>
                <p className="text-xs text-slate-500 mb-2">La primera imagen es la portada. Máximo {MAX_IMAGE_MB} MB por imagen.</p>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {form.image_urls.map((url, i) => (
                    <div key={`${url}-${i}`} className="relative aspect-square rounded-lg overflow-hidden bg-slate-100 group">
                      <img src={url} alt="" className="w-full h-full object-cover" />
                      {i === 0
                        ? <span className="absolute bottom-1 left-1 text-[10px] bg-red-600 text-white px-1.5 py-0.5 rounded">Portada</span>
                        : <button type="button" onClick={() => makeCover(url)} className="absolute bottom-1 left-1 text-[10px] bg-black/60 text-white px-1.5 py-0.5 rounded">Usar de portada</button>}
                      <button type="button" onClick={() => removeImage(url)} aria-label="Quitar imagen" className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1">
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {form.image_urls.length < MAX_IMAGES && (
                    <label htmlFor="news-images" className="aspect-square rounded-lg border-2 border-dashed border-slate-300 flex flex-col items-center justify-center text-slate-500 text-xs cursor-pointer hover:bg-slate-50">
                      {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5 mb-1" />}
                      {uploading ? 'Subiendo...' : 'Agregar'}
                    </label>
                  )}
                </div>
                <input id="news-images" type="file" accept="image/*" multiple className="hidden" onChange={handleImages} disabled={uploading} />
              </div>
              <div>
                <Label>Empresas que la verán</Label>
                <div className="mt-2"><CompanySelector idPrefix="news-company" value={form.companies} onChange={(companies) => setForm({ ...form, companies })} /></div>
                <p className="text-xs text-slate-500 mt-1">Si no eliges ninguna, la ven todas las empresas.</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-4">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch checked={form.is_pinned} onCheckedChange={(v) => setForm({ ...form, is_pinned: v })} />Fijar arriba del tablón
                </label>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <Switch checked={form.is_published} onCheckedChange={(v) => setForm({ ...form, is_published: v })} />Publicada (visible para el personal)
                </label>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button type="button" variant="outline" onClick={closeDialog}>Cancelar</Button>
                <Button type="submit" className="bg-red-600 hover:bg-red-700" disabled={saveMutation.isPending || uploading}>
                  {saveMutation.isPending ? 'Guardando...' : editing ? 'Guardar cambios' : 'Publicar'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
