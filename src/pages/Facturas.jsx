import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Camera, Upload, FileText, Download, Loader2, Trash2, Receipt, Sparkles, Save, BarChart2, Users, Fuel, ChevronDown, ChevronUp, Image as ImageIcon } from 'lucide-react';
import FacturasDashboard from '@/components/facturas/FacturasDashboard';
import PersonalDashboard from '@/components/facturas/PersonalDashboard';
import GasolinaDashboard from '@/components/facturas/GasolinaDashboard';
import { toast } from 'sonner';
import { jsPDF } from 'jspdf';

const BUYER_NAME = 'ARCFIRE SAS';
const BUYER_NIT = '900.486.645-1';

export default function Facturas() {
  const [user, setUser] = useState(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [invoiceData, setInvoiceData] = useState(null);
  const [isGasolina, setIsGasolina] = useState(false);
  const [expandedPhoto, setExpandedPhoto] = useState(null);
  const [signedUrls, setSignedUrls] = useState({});
  const queryClient = useQueryClient();

  useEffect(() => {
    base44.auth.me().then(u => { setUser(u); setUserLoaded(true); });
  }, []);

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => base44.entities.Invoice.list('-created_date')
  });

  const saveMutation = useMutation({
    mutationFn: (data) => base44.entities.Invoice.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['invoices']);
      toast.success('Factura guardada exitosamente');
      setInvoiceData(null);
      setImageFile(null);
      setImagePreviewUrl(null);
      setIsGasolina(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.Invoice.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['invoices']);
      toast.success('Factura eliminada');
    }
  });

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreviewUrl(file.type === 'application/pdf' ? null : URL.createObjectURL(file));
    setInvoiceData(null);
  };

  const processInvoice = async () => {
    if (!imageFile) { toast.error('Selecciona una imagen primero'); return; }
    setIsProcessing(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file: imageFile });
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri, expires_in: 300 });
      const result = await base44.integrations.Core.InvokeLLM({
        prompt: `Analiza esta imagen de factura/recibo escrita a mano y extrae la información disponible.
        IMPORTANTE: Esta es una factura de tienda local colombiana escrita a mano. Las columnas son:
        CANT. (cantidad), ARTICULO (nombre), Vr. UNITARIO (precio unitario), Vr. TOTAL (precio total del item).
        
        REGLA CRÍTICA: El campo "total" de cada item debe ser el valor de la columna "Vr. TOTAL" tal como aparece escrito.
        El campo "unit_price" puede quedar en 0 si no se lee bien.
        
        También extrae: número de factura, fecha, nombre del proveedor, NIT del proveedor, dirección, teléfono.
        El cliente siempre es ARCFIRE SAS con NIT 900.486.645-1 (no lo extraigas de la imagen).
        El total final es la suma de todos los Vr. TOTAL.
        Moneda siempre COP. Si no puedes leer un campo usa cadena vacía o 0.`,
        file_urls: [signed_url],
        response_json_schema: {
          type: "object",
          properties: {
            invoice_number: { type: "string" },
            date: { type: "string" },
            supplier_name: { type: "string" },
            supplier_nit: { type: "string" },
            supplier_address: { type: "string" },
            supplier_phone: { type: "string" },
            items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  description: { type: "string" },
                  quantity: { type: "number" },
                  unit_price: { type: "number" },
                  total: { type: "number" }
                }
              }
            },
            subtotal: { type: "number" },
            tax: { type: "number" },
            total: { type: "number" },
            currency: { type: "string" }
          }
        }
      });
      setInvoiceData({ ...result, image_uri: file_uri, buyer_name: BUYER_NAME, buyer_nit: BUYER_NIT });
      toast.success('¡Factura procesada exitosamente!');
    } catch (error) {
      toast.error('Error al procesar: ' + error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSave = () => {
    if (!invoiceData) return;
    const { items, ...rest } = invoiceData;
    saveMutation.mutate({
      ...rest,
      buyer_name: BUYER_NAME,
      buyer_nit: BUYER_NIT,
      items_json: JSON.stringify(items || []),
      status: 'procesada',
      is_gasolina: isGasolina,
      upload_date: new Date().toISOString(),
      uploaded_by_name: user?.full_name || '',
      uploaded_by_email: user?.email || '',
      image_url: undefined
    });
  };

  const formatNum = (num) => {
    if (num === undefined || num === null || num === '') return '0';
    return Number(num).toLocaleString('es-CO');
  };

  const generatePDF = (invoice) => {
    const items = invoice.items_json ? JSON.parse(invoice.items_json) : (invoice.items || []);
    const doc = new jsPDF();

    doc.setFillColor(220, 38, 38);
    doc.rect(0, 0, 210, 40, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(26);
    doc.text('FACTURA', 105, 18, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`N° ${invoice.invoice_number || 'Sin número'}`, 105, 30, { align: 'center' });

    doc.setTextColor(50, 50, 50);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(`Fecha: ${invoice.date || '-'}`, 20, 52);
    doc.text(`Moneda: ${invoice.currency || 'COP'}`, 155, 52);
    if (invoice.is_gasolina) {
      doc.setTextColor(220, 38, 38);
      doc.setFont('helvetica', 'bold');
      doc.text('GASOLINA', 90, 52);
      doc.setTextColor(50, 50, 50);
      doc.setFont('helvetica', 'normal');
    }

    doc.setDrawColor(220, 38, 38);
    doc.setLineWidth(0.3);
    doc.line(20, 58, 190, 58);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(220, 38, 38);
    doc.text('PROVEEDOR / VENDEDOR', 20, 66);
    doc.setTextColor(50, 50, 50);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(String(invoice.supplier_name || '-').substring(0, 40), 20, 73);
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text(`NIT: ${invoice.supplier_nit || '-'}`, 20, 80);
    if (invoice.supplier_address) doc.text(invoice.supplier_address.substring(0, 40), 20, 87);
    if (invoice.supplier_phone) doc.text(`Tel: ${invoice.supplier_phone}`, 20, invoice.supplier_address ? 94 : 87);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(220, 38, 38);
    doc.text('CLIENTE / COMPRADOR', 120, 66);
    doc.setTextColor(50, 50, 50);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(BUYER_NAME, 120, 73);
    doc.setFontSize(9);
    doc.setTextColor(100, 100, 100);
    doc.text(`NIT: ${BUYER_NIT}`, 120, 80);

    doc.setDrawColor(200, 200, 200);
    doc.line(20, 100, 190, 100);

    let y = 110;
    doc.setFillColor(240, 240, 240);
    doc.rect(20, y - 6, 170, 9, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(50, 50, 50);
    doc.text('DESCRIPCIÓN', 22, y);
    doc.text('CANT.', 118, y);
    doc.text('P. UNIT.', 138, y);
    doc.text('TOTAL', 168, y);

    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);

    items.forEach((item, idx) => {
      if (y > 255) { doc.addPage(); y = 20; }
      y += 8;
      if (idx % 2 === 1) { doc.setFillColor(250, 250, 250); doc.rect(20, y - 5, 170, 8, 'F'); }
      doc.setTextColor(50, 50, 50);
      doc.text(String(item.description || '').substring(0, 48), 22, y);
      doc.text(String(item.quantity || 0), 120, y);
      doc.text(formatNum(item.unit_price), 138, y);
      doc.text(formatNum(item.total), 168, y);
    });

    y += 15;
    doc.setDrawColor(200, 200, 200);
    doc.line(120, y - 5, 190, y - 5);
    doc.setFontSize(10);
    doc.setTextColor(80, 80, 80);
    doc.setFont('helvetica', 'normal');
    doc.text('Subtotal:', 130, y);
    doc.text(formatNum(invoice.subtotal), 168, y);
    y += 9;
    doc.text('IVA / Impuestos:', 130, y);
    doc.text(formatNum(invoice.tax), 168, y);
    y += 12;
    doc.setFillColor(220, 38, 38);
    doc.rect(120, y - 7, 70, 12, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('TOTAL:', 130, y);
    doc.text(formatNum(invoice.total), 168, y);

    doc.setTextColor(150, 150, 150);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text('Generado por ARCFIRE', 105, 285, { align: 'center' });

    doc.save(`factura_${invoice.invoice_number || 'sin_numero'}.pdf`);
  };

  const canViewDashboards = user?.role === 'admin' || user?.department === 'contable';

  if (!userLoaded) {
    return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 overflow-x-hidden">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-6 overflow-x-hidden">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Gestión de Facturas</h1>
          <p className="text-slate-600 mt-1">Fotografía una factura y extrae su información automáticamente con IA</p>
        </div>

        <Tabs defaultValue="nueva">
          <TabsList className="mb-6 w-full flex overflow-x-auto">
            <TabsTrigger value="nueva" className="flex-1 min-w-0 text-xs sm:text-sm">Nueva</TabsTrigger>
            {canViewDashboards && (
              <TabsTrigger value="historial" className="flex-1 min-w-0 text-xs sm:text-sm">Historial ({invoices.length})</TabsTrigger>
            )}
            {canViewDashboards && (
              <TabsTrigger value="dashboard" className="flex-1 min-w-0 text-xs sm:text-sm gap-1">
                <BarChart2 className="w-3.5 h-3.5 shrink-0" /><span className="hidden sm:inline">Dashboard</span><span className="sm:hidden">Stats</span>
              </TabsTrigger>
            )}
            {canViewDashboards && (
              <TabsTrigger value="gasolina" className="flex-1 min-w-0 text-xs sm:text-sm gap-1">
                <Fuel className="w-3.5 h-3.5 shrink-0" />Gasolina
              </TabsTrigger>
            )}
            {canViewDashboards && (
              <TabsTrigger value="personal" className="flex-1 min-w-0 text-xs sm:text-sm gap-1">
                <Users className="w-3.5 h-3.5 shrink-0" />Personal
              </TabsTrigger>
            )}
          </TabsList>

          {/* NUEVA FACTURA */}
          <TabsContent value="nueva">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Upload */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-slate-800">
                    <Camera className="w-5 h-5 text-red-600" />Capturar Factura
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {imageFile ? (
                    <div className="relative">
                      {imagePreviewUrl ? (
                        <img src={imagePreviewUrl} alt="Factura" className="w-full rounded-lg border border-slate-200 max-h-80 object-contain bg-slate-50" />
                      ) : (
                        <div className="flex flex-col items-center justify-center p-10 border border-slate-200 rounded-xl bg-slate-50">
                          <FileText className="w-12 h-12 text-red-500 mb-2" />
                          <p className="font-medium text-slate-700">{imageFile.name}</p>
                          <p className="text-xs text-slate-400 mt-1">PDF listo para procesar</p>
                        </div>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => { setImageFile(null); setImagePreviewUrl(null); setInvoiceData(null); }} className="absolute top-2 right-2 bg-white/90 hover:bg-white shadow-sm">Cambiar</Button>
                    </div>
                  ) : (
                    <Label htmlFor="invoice-upload" className="cursor-pointer flex flex-col items-center justify-center p-12 border-2 border-dashed border-slate-300 rounded-xl hover:border-red-400 hover:bg-red-50 transition-colors">
                      <Receipt className="w-14 h-14 text-slate-400 mb-3" />
                      <span className="text-base font-semibold text-slate-700">Subir foto de la factura</span>
                      <span className="text-sm text-slate-500 mt-1">JPG, PNG, PDF • Click o arrastra aquí</span>
                    </Label>
                  )}

                  <input id="invoice-upload" type="file" accept="image/*,application/pdf" className="hidden" onChange={handleImageChange} />

                  {/* Checkbox gasolina */}
                  <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                    <input
                      type="checkbox"
                      checked={isGasolina}
                      onChange={(e) => setIsGasolina(e.target.checked)}
                      className="w-4 h-4 accent-red-600"
                    />
                    <div className="flex items-center gap-2">
                      <Fuel className="w-4 h-4 text-red-600" />
                      <span className="text-sm font-medium text-slate-700">Es factura de gasolina</span>
                    </div>
                  </label>

                  <div className="flex gap-3">
                    <Label htmlFor="invoice-upload" className="flex-1 cursor-pointer">
                      <div className="flex items-center justify-center gap-2 h-9 px-4 border border-input bg-background rounded-md text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors">
                        <Upload className="w-4 h-4" />{imageFile ? 'Cambiar imagen' : 'Seleccionar imagen'}
                      </div>
                    </Label>
                    <Button onClick={processInvoice} disabled={!imageFile || isProcessing} className="flex-1 gap-2 bg-red-600 hover:bg-red-700">
                      {isProcessing ? <><Loader2 className="w-4 h-4 animate-spin" />Procesando...</> : <><Sparkles className="w-4 h-4" />Procesar con IA</>}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Datos extraídos */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-slate-800">
                    <FileText className="w-5 h-5 text-red-600" />Datos Extraídos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!invoiceData ? (
                    <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                      <Sparkles className="w-10 h-10 mb-3 opacity-40" />
                      <p className="text-sm text-center">Los datos aparecerán aquí después de procesar la factura</p>
                    </div>
                  ) : (
                    <div className="space-y-4 overflow-y-auto max-h-[600px] pr-1">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs text-slate-500">N° Factura</Label>
                          <Input value={invoiceData.invoice_number || ''} onChange={(e) => setInvoiceData({ ...invoiceData, invoice_number: e.target.value })} className="h-8 text-sm mt-1" />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">Fecha</Label>
                          <Input value={invoiceData.date || ''} onChange={(e) => setInvoiceData({ ...invoiceData, date: e.target.value })} className="h-8 text-sm mt-1" />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs text-slate-500">Proveedor</Label>
                          <Input value={invoiceData.supplier_name || ''} onChange={(e) => setInvoiceData({ ...invoiceData, supplier_name: e.target.value })} className="h-8 text-sm mt-1" />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">NIT Proveedor</Label>
                          <Input value={invoiceData.supplier_nit || ''} onChange={(e) => setInvoiceData({ ...invoiceData, supplier_nit: e.target.value })} className="h-8 text-sm mt-1" />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs text-slate-500">Dirección proveedor</Label>
                          <Input value={invoiceData.supplier_address || ''} onChange={(e) => setInvoiceData({ ...invoiceData, supplier_address: e.target.value })} className="h-8 text-sm mt-1" placeholder="Opcional" />
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">Teléfono proveedor</Label>
                          <Input value={invoiceData.supplier_phone || ''} onChange={(e) => setInvoiceData({ ...invoiceData, supplier_phone: e.target.value })} className="h-8 text-sm mt-1" placeholder="Opcional" />
                        </div>
                      </div>

                      {/* Cliente fijo */}
                      <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg">
                        <div>
                          <Label className="text-xs text-slate-400">Cliente (fijo)</Label>
                          <p className="text-sm font-medium text-slate-700 mt-1">{BUYER_NAME}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-slate-400">NIT Cliente (fijo)</Label>
                          <p className="text-sm font-medium text-slate-700 mt-1">{BUYER_NIT}</p>
                        </div>
                      </div>

                      {invoiceData.items && invoiceData.items.length > 0 && (
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <Label className="text-xs text-slate-500">Items ({invoiceData.items.length})</Label>
                            <button type="button" onClick={() => {
                              const newItems = [...invoiceData.items, { description: '', quantity: 1, unit_price: 0, total: 0 }];
                              const newSubtotal = newItems.reduce((s, it) => s + (Number(it.total) || 0), 0);
                              setInvoiceData({ ...invoiceData, items: newItems, subtotal: newSubtotal, total: newSubtotal + (invoiceData.tax || 0) });
                            }} className="text-xs text-red-600 hover:text-red-700 font-medium">+ Añadir item</button>
                          </div>
                          <div className="border rounded-lg overflow-hidden">
                            <table className="w-full text-xs">
                              <thead className="bg-slate-50">
                                <tr>
                                  <th className="text-left p-2 font-semibold text-slate-600">Artículo</th>
                                  <th className="text-right p-2 font-semibold text-slate-600">Cant.</th>
                                  <th className="text-right p-2 font-semibold text-slate-600">Vr. Total</th>
                                  <th className="p-2"></th>
                                </tr>
                              </thead>
                              <tbody>
                                {invoiceData.items.map((item, i) => (
                                  <tr key={i} className="border-t border-slate-100">
                                    <td className="p-1">
                                      <input className="w-full border border-slate-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-red-400" value={item.description} onChange={(e) => {
                                        const newItems = [...invoiceData.items]; newItems[i] = { ...newItems[i], description: e.target.value }; setInvoiceData({ ...invoiceData, items: newItems });
                                      }} />
                                    </td>
                                    <td className="p-1 w-14">
                                      <input type="number" className="w-full border border-slate-200 rounded px-2 py-1 text-xs text-right focus:outline-none focus:ring-1 focus:ring-red-400" value={item.quantity} onChange={(e) => {
                                        const newItems = [...invoiceData.items]; newItems[i] = { ...newItems[i], quantity: e.target.value }; setInvoiceData({ ...invoiceData, items: newItems });
                                      }} />
                                    </td>
                                    <td className="p-1 w-24">
                                      <input type="number" className="w-full border border-red-200 bg-red-50 rounded px-2 py-1 text-xs text-right font-semibold focus:outline-none focus:ring-1 focus:ring-red-400" value={item.total} onChange={(e) => {
                                        const newItems = [...invoiceData.items]; newItems[i] = { ...newItems[i], total: Number(e.target.value) };
                                        const newSubtotal = newItems.reduce((s, it) => s + (Number(it.total) || 0), 0);
                                        setInvoiceData({ ...invoiceData, items: newItems, subtotal: newSubtotal, total: newSubtotal + (invoiceData.tax || 0) });
                                      }} />
                                    </td>
                                    <td className="p-1 w-8">
                                      <button type="button" onClick={() => {
                                        const newItems = invoiceData.items.filter((_, idx) => idx !== i);
                                        const newSubtotal = newItems.reduce((s, it) => s + (Number(it.total) || 0), 0);
                                        setInvoiceData({ ...invoiceData, items: newItems, subtotal: newSubtotal, total: newSubtotal + (invoiceData.tax || 0) });
                                      }} className="text-slate-300 hover:text-red-500 font-bold text-sm">×</button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      <div className="bg-slate-50 rounded-lg p-3 space-y-1.5">
                        <div className="flex justify-between text-sm text-slate-600"><span>Subtotal</span><span>{formatNum(invoiceData.subtotal)}</span></div>
                        <div className="flex justify-between text-sm text-slate-600"><span>IVA / Impuestos</span><span>{formatNum(invoiceData.tax)}</span></div>
                        <div className="flex justify-between font-bold text-base border-t border-slate-200 pt-2 mt-1">
                          <span>Total</span><span className="text-red-600">{formatNum(invoiceData.total)} {invoiceData.currency || 'COP'}</span>
                        </div>
                      </div>

                      <div className="flex gap-3">
                        <Button onClick={handleSave} disabled={saveMutation.isPending} className="flex-1 bg-red-600 hover:bg-red-700 gap-2">
                          {saveMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Guardar Factura
                        </Button>
                        <Button variant="outline" onClick={() => generatePDF({ ...invoiceData, items_json: JSON.stringify(invoiceData.items || []) })} className="gap-2">
                          <Download className="w-4 h-4" />PDF
                        </Button>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* DASHBOARD */}
          <TabsContent value="dashboard">
            <FacturasDashboard invoices={invoices} />
          </TabsContent>

          {/* GASOLINA */}
          <TabsContent value="gasolina">
            <GasolinaDashboard invoices={invoices} />
          </TabsContent>

          {/* PERSONAL */}
          <TabsContent value="personal">
            <PersonalDashboard />
          </TabsContent>

          {/* HISTORIAL */}
          <TabsContent value="historial">
            {isLoading ? (
              <div className="flex items-center justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>
            ) : invoices.length === 0 ? (
              <div className="text-center py-20 text-slate-400">
                <Receipt className="w-14 h-14 mx-auto mb-4 opacity-30" />
                <p className="text-base">No hay facturas guardadas aún</p>
              </div>
            ) : (
              <div className="space-y-3">
                {invoices.map((invoice) => {
                  const items = invoice.items_json ? JSON.parse(invoice.items_json) : [];
                  const statusColors = { procesada: 'bg-blue-100 text-blue-700', pendiente: 'bg-yellow-100 text-yellow-700', pagada: 'bg-green-100 text-green-700' };
                  const isPhotoExpanded = expandedPhoto === invoice.id;
                  return (
                    <Card key={invoice.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-4">
                            <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${invoice.is_gasolina ? 'bg-orange-100' : 'bg-red-100'}`}>
                              {invoice.is_gasolina ? <Fuel className="w-5 h-5 text-orange-600" /> : <Receipt className="w-5 h-5 text-red-600" />}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-semibold text-slate-900">{invoice.supplier_name || 'Proveedor desconocido'}</p>
                                {invoice.invoice_number && <Badge variant="outline" className="text-xs">N° {invoice.invoice_number}</Badge>}
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[invoice.status] || statusColors.procesada}`}>{invoice.status}</span>
                                {invoice.is_gasolina && <Badge className="text-xs bg-orange-100 text-orange-700 border-orange-200">Gasolina</Badge>}
                              </div>
                              <p className="text-sm text-slate-500 mt-0.5">
                                {invoice.date || '-'} · {items.length} item(s) ·
                                <span className="font-semibold text-slate-800 ml-1">{formatNum(invoice.total)} {invoice.currency || 'COP'}</span>
                              </p>
                              {invoice.uploaded_by_name && (
                                <p className="text-xs text-slate-400 mt-0.5">Subido por: <span className="font-medium text-slate-500">{invoice.uploaded_by_name}</span></p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {(invoice.image_uri || invoice.image_url) && (
                              <Button size="sm" variant="outline" onClick={async () => {
                                if (isPhotoExpanded) { setExpandedPhoto(null); return; }
                                if (invoice.image_uri && !signedUrls[invoice.id]) {
                                  try {
                                    const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: invoice.image_uri, expires_in: 300 });
                                    setSignedUrls(prev => ({ ...prev, [invoice.id]: signed_url }));
                                  } catch { toast.error('No se pudo cargar la imagen'); return; }
                                }
                                setExpandedPhoto(invoice.id);
                              }} className="gap-1">
                                <ImageIcon className="w-4 h-4" />
                                {isPhotoExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={() => generatePDF(invoice)} className="gap-2">
                              <Download className="w-4 h-4" />PDF
                            </Button>
                            {user?.role === 'admin' && (
                              <Button size="sm" variant="ghost" onClick={() => { if (confirm('¿Eliminar esta factura?')) deleteMutation.mutate(invoice.id); }} className="text-red-600 hover:text-red-700 hover:bg-red-50">
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                        {/* Foto expandible */}
                        {isPhotoExpanded && (invoice.image_uri || invoice.image_url) && (() => {
                          const displayUrl = invoice.image_uri ? signedUrls[invoice.id] : invoice.image_url;
                          if (!displayUrl) return null;
                          return (
                            <div className="mt-4 border-t pt-4">
                              <p className="text-xs text-slate-500 mb-2 flex items-center gap-1"><ImageIcon className="w-3 h-3" />Foto original de la factura</p>
                              <a href={displayUrl} target="_blank" rel="noopener noreferrer">
                                {displayUrl.match(/\.(jpg|jpeg|png|gif|webp)$/i) || !displayUrl.includes('.pdf') ? (
                                  <img src={displayUrl} alt="Factura original" className="max-w-full max-h-96 object-contain rounded-lg border border-slate-200 cursor-zoom-in hover:opacity-90 transition-opacity" />
                                ) : (
                                  <div className="flex items-center gap-3 p-4 border rounded-lg hover:bg-slate-50">
                                    <FileText className="w-6 h-6 text-red-600" />
                                    <span className="text-sm text-blue-600 hover:underline">Ver PDF original</span>
                                  </div>
                                )}
                              </a>
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}