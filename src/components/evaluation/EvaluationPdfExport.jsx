import { jsPDF } from 'jspdf';
import { departmentLabel } from '@/lib/departments';
import { EVALUATION_MODULES, getModuleAverage } from './evaluationSchema';

const LOGO_URL = 'https://qtrypzzcjebvfcihiynt.supabase.co/storage/v1/object/public/base44-prod/public/695d33925b5edc8cfca4d44c/0180900fd_Capturadepantalla2024-05-17121406.png';

// Colores
const COLOR_HEADER_BG = [180, 0, 0]; // rojo oscuro
const COLOR_SECTION_BG = [220, 50, 50]; // rojo medio
const COLOR_ROW_ALT = [245, 245, 245];
const COLOR_WHITE = [255, 255, 255];
const COLOR_BLACK = [0, 0, 0];
const COLOR_GRAY = [100, 100, 100];
const COLOR_LIGHT_GRAY = [200, 200, 200];
const COLOR_SUMMARY_BG = [230, 230, 230];

async function loadImageAsBase64(url) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function drawCell(doc, x, y, w, h, text, opts = {}) {
  const {
    bgColor, textColor = COLOR_BLACK, fontSize = 8, bold = false,
    align = 'left', valign = 'middle', border = true, padding = 2
  } = opts;

  if (bgColor) {
    doc.setFillColor(...bgColor);
    doc.rect(x, y, w, h, 'F');
  }
  if (border) {
    doc.setDrawColor(...COLOR_LIGHT_GRAY);
    doc.setLineWidth(0.1);
    doc.rect(x, y, w, h, 'S');
  }

  doc.setFontSize(fontSize);
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setTextColor(...textColor);

  const maxW = w - padding * 2;
  const lines = doc.splitTextToSize(String(text || ''), maxW);

  let textY;
  if (valign === 'middle') {
    const totalH = lines.length * (fontSize * 0.35);
    textY = y + h / 2 - totalH / 2 + fontSize * 0.35;
  } else {
    textY = y + padding + fontSize * 0.35;
  }

  let textX;
  if (align === 'center') textX = x + w / 2;
  else if (align === 'right') textX = x + w - padding;
  else textX = x + padding;

  doc.text(lines, textX, textY, { align, maxWidth: maxW });
}

export async function generateEvaluationPDF(evaluation) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const marginX = 10;
  const contentW = pageW - marginX * 2;
  let y = 10;

  // ── CABECERA ──────────────────────────────────────────────
  const logoBase64 = await loadImageAsBase64(LOGO_URL);

  // Fondo cabecera
  doc.setFillColor(...COLOR_HEADER_BG);
  doc.rect(marginX, y, contentW, 22, 'F');

  // Logo
  if (logoBase64) {
    doc.addImage(logoBase64, 'PNG', marginX + 2, y + 2, 30, 18);
  }

  // Título central
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_WHITE);
  doc.text('FORMATO DE EVALUACIÓN DE DESEMPEÑO', pageW / 2, y + 9, { align: 'center' });
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.text('PROCESO: GESTIÓN HUMANA  |  TIPO DE DOCUMENTO: FORMATO', pageW / 2, y + 14, { align: 'center' });

  // Info versión - derecha
  doc.setFontSize(6.5);
  doc.text('Fecha de emisión: 25/05/2020', pageW - marginX - 2, y + 6, { align: 'right' });
  doc.text('Fecha último cambio: 5/01/2026', pageW - marginX - 2, y + 10, { align: 'right' });
  doc.text('Versión: 05', pageW - marginX - 2, y + 14, { align: 'right' });

  y += 25;

  // ── DATOS DEL EVALUADO ─────────────────────────────────────
  doc.setFillColor(...COLOR_SECTION_BG);
  doc.rect(marginX, y, contentW, 6, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_WHITE);
  doc.text('Datos del evaluado', marginX + 2, y + 4);
  y += 6;

  const fieldH = 7;
  const col1W = contentW * 0.35;
  const col2W = contentW * 0.65;

  const selfScores = evaluation.self_evaluation_scores ? JSON.parse(evaluation.self_evaluation_scores) : null;
  const managerScores = evaluation.manager_evaluation_scores ? JSON.parse(evaluation.manager_evaluation_scores) : null;

  const fields = [
    ['Nombre de la persona evaluada:', evaluation.employee_name || ''],
    ['Cargo:', evaluation.position || ''],
    ['Proceso:', departmentLabel(evaluation.employee_department)],
    ['Periodo evaluado:', evaluation.month || ''],
  ];

  fields.forEach(([label, val]) => {
    drawCell(doc, marginX, y, col1W, fieldH, label, { bold: true, fontSize: 7.5, bgColor: COLOR_ROW_ALT });
    drawCell(doc, marginX + col1W, y, col2W, fieldH, val, { fontSize: 7.5 });
    y += fieldH;
  });

  y += 3;

  // ── DATOS DEL EVALUADOR ────────────────────────────────────
  doc.setFillColor(...COLOR_SECTION_BG);
  doc.rect(marginX, y, contentW, 6, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_WHITE);
  doc.text('Datos del evaluador', marginX + 2, y + 4);
  y += 6;

  const evalFields = [
    ['Nombre de quien evalúa:', evaluation.manager_name || ''],
    ['Relación con el Evaluado:', 'Jefe Directo'],
  ];

  evalFields.forEach(([label, val]) => {
    drawCell(doc, marginX, y, col1W, fieldH, label, { bold: true, fontSize: 7.5, bgColor: COLOR_ROW_ALT });
    drawCell(doc, marginX + col1W, y, col2W, fieldH, val, { fontSize: 7.5 });
    y += fieldH;
  });

  y += 3;

  // ── INSTRUCCIONES ──────────────────────────────────────────
  doc.setFillColor(...COLOR_SECTION_BG);
  doc.rect(marginX, y, contentW, 6, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_WHITE);
  doc.text('Instrucciones de calificación', marginX + 2, y + 4);
  y += 6;

  const scaleH = 7;
  const scaleLabels = ['1 - Muy bajo desempeño', '2 - Bajo desempeño', '3 - Desempeño aceptable', '4 - Buen desempeño', '5 - Excelente desempeño'];
  const sw = contentW / 5;
  scaleLabels.forEach((lbl, i) => {
    const bg = i % 2 === 0 ? COLOR_ROW_ALT : COLOR_WHITE;
    drawCell(doc, marginX + i * sw, y, sw, scaleH, lbl, { fontSize: 6.5, bgColor: bg, align: 'center' });
  });
  y += scaleH + 4;

  // ── MÓDULOS DE EVALUACIÓN ──────────────────────────────────
  const noW = 8;
  const conceptW = contentW - noW - 30 - 30; // concepto + 2 columnas puntuación
  const autoW = 30;
  const evalW = 30;

  function drawModuleHeader(moduleTitle) {
    // Verificar si hay espacio suficiente (al menos 50mm)
    if (y > 240) {
      doc.addPage();
      y = 15;
    }
    doc.setFillColor(60, 60, 60);
    doc.rect(marginX, y, contentW, 7, 'F');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLOR_WHITE);
    doc.text(moduleTitle, marginX + 2, y + 4.5);
    y += 7;

    // Encabezados columnas
    drawCell(doc, marginX, y, noW, 6, 'No.', { bold: true, fontSize: 7, bgColor: COLOR_SUMMARY_BG, align: 'center' });
    drawCell(doc, marginX + noW, y, conceptW, 6, 'Concepto', { bold: true, fontSize: 7, bgColor: COLOR_SUMMARY_BG });
    drawCell(doc, marginX + noW + conceptW, y, autoW, 6, 'Autoevaluación', { bold: true, fontSize: 6.5, bgColor: COLOR_SUMMARY_BG, align: 'center' });
    drawCell(doc, marginX + noW + conceptW + autoW, y, evalW, 6, 'Evaluación', { bold: true, fontSize: 6.5, bgColor: COLOR_SUMMARY_BG, align: 'center' });
    y += 6;
  }

  EVALUATION_MODULES.forEach((mod) => {
    // Estimar altura necesaria: header(13) + items + promedio
    const itemsHeight = mod.items.length * 12 + 7;
    if (y + 13 + itemsHeight > 285) {
      doc.addPage();
      y = 15;
    }

    drawModuleHeader(mod.title);

    mod.items.forEach((item, idx) => {
      const bg = idx % 2 === 0 ? COLOR_WHITE : COLOR_ROW_ALT;
      // Calcular altura de fila según texto
      const lines = doc.splitTextToSize(item.label, conceptW - 4);
      const rowH = Math.max(10, lines.length * 3.5 + 3);

      if (y + rowH > 285) {
        doc.addPage();
        y = 15;
        drawModuleHeader(mod.title + ' (cont.)');
      }

      const selfVal = selfScores != null ? (selfScores[item.id] ?? null) : null;
      const managerVal = managerScores != null ? (managerScores[item.id] ?? null) : null;

      drawCell(doc, marginX, y, noW, rowH, String(idx + 1), { fontSize: 7, bgColor: bg, align: 'center', valign: 'middle' });
      drawCell(doc, marginX + noW, y, conceptW, rowH, item.label, { fontSize: 7, bgColor: bg, valign: 'top' });
      drawCell(doc, marginX + noW + conceptW, y, autoW, rowH, selfVal != null ? String(selfVal) : '—', { fontSize: 8, bgColor: bg, align: 'center', valign: 'middle' });
      drawCell(doc, marginX + noW + conceptW + autoW, y, evalW, rowH, managerVal != null ? String(managerVal) : '—', { fontSize: 8, bgColor: bg, align: 'center', valign: 'middle' });
      y += rowH;
    });

    // Fila promedio
    const selfAvgVal = selfScores ? getModuleAverage(mod.id, selfScores) : null;
    const managerAvgVal = managerScores ? getModuleAverage(mod.id, managerScores) : null;
    const selfAvg = selfAvgVal != null ? selfAvgVal.toFixed(2) : '—';
    const managerAvg = managerAvgVal != null ? managerAvgVal.toFixed(2) : '—';
    drawCell(doc, marginX, y, noW + conceptW, 7, 'Promedio de la competencia', { bold: true, fontSize: 7, bgColor: COLOR_SUMMARY_BG });
    drawCell(doc, marginX + noW + conceptW, y, autoW, 7, String(selfAvg), { bold: true, fontSize: 8, bgColor: COLOR_SUMMARY_BG, align: 'center' });
    drawCell(doc, marginX + noW + conceptW + autoW, y, evalW, 7, String(managerAvg), { bold: true, fontSize: 8, bgColor: COLOR_SUMMARY_BG, align: 'center' });
    y += 7 + 3;
  });

  // ── RESUMEN FINAL ──────────────────────────────────────────
  if (y + 80 > 285) {
    doc.addPage();
    y = 15;
  }

  doc.setFillColor(...COLOR_SECTION_BG);
  doc.rect(marginX, y, contentW, 7, 'F');
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_WHITE);
  doc.text('Resumen de la evaluación realizada por el jefe inmediato', marginX + 2, y + 4.5);
  y += 7;

  // Encabezados resumen
  const rNoW = 10;
  const rCompW = contentW - rNoW - 30 - 45;
  const rPromW = 30;
  const rNivelW = 45;

  drawCell(doc, marginX, y, rNoW, 7, 'No.', { bold: true, fontSize: 7, bgColor: COLOR_SUMMARY_BG, align: 'center' });
  drawCell(doc, marginX + rNoW, y, rCompW, 7, 'Competencia evaluada', { bold: true, fontSize: 7, bgColor: COLOR_SUMMARY_BG });
  drawCell(doc, marginX + rNoW + rCompW, y, rPromW, 7, 'Promedio', { bold: true, fontSize: 7, bgColor: COLOR_SUMMARY_BG, align: 'center' });
  drawCell(doc, marginX + rNoW + rCompW + rPromW, y, rNivelW, 7, 'Nivel de Aceptabilidad', { bold: true, fontSize: 6.5, bgColor: COLOR_SUMMARY_BG, align: 'center' });
  y += 7;

  EVALUATION_MODULES.forEach((mod, idx) => {
    const bg = idx % 2 === 0 ? COLOR_WHITE : COLOR_ROW_ALT;
    const avg = managerScores ? getModuleAverage(mod.id, managerScores).toFixed(2) : '—';
    const avgNum = managerScores ? parseFloat(getModuleAverage(mod.id, managerScores)) : 0;
    const nivel = avgNum >= 4 ? 'Excelente' : avgNum >= 3 ? 'Aceptable' : avgNum >= 2 ? 'Bajo' : avgNum > 0 ? 'Muy bajo' : '—';

    drawCell(doc, marginX, y, rNoW, 7, String(idx + 1), { fontSize: 7, bgColor: bg, align: 'center' });
    drawCell(doc, marginX + rNoW, y, rCompW, 7, mod.title, { fontSize: 7, bgColor: bg });
    drawCell(doc, marginX + rNoW + rCompW, y, rPromW, 7, String(avg), { fontSize: 8, bgColor: bg, align: 'center' });
    drawCell(doc, marginX + rNoW + rCompW + rPromW, y, rNivelW, 7, nivel, { fontSize: 7, bgColor: bg, align: 'center' });
    y += 7;
  });

  // Total
  const totalItems = EVALUATION_MODULES.reduce((s, m) => s + m.items.length, 0);
  const totalSum = managerScores
    ? Object.values(managerScores).reduce((s, v) => s + (Number(v) || 0), 0)
    : 0;
  const totalAvg = managerScores ? (totalSum / totalItems).toFixed(2) : '—';

  drawCell(doc, marginX, y, rNoW + rCompW, 8, 'Puntaje promedio de la evaluación del jefe inmediato', { bold: true, fontSize: 7.5, bgColor: COLOR_SUMMARY_BG });
  drawCell(doc, marginX + rNoW + rCompW, y, rPromW + rNivelW, 8, String(totalAvg), { bold: true, fontSize: 10, bgColor: COLOR_SUMMARY_BG, align: 'center' });
  y += 8;

  // Autoevaluación total también
  if (selfScores) {
    const selfSum = Object.values(selfScores).reduce((s, v) => s + (Number(v) || 0), 0);
    const selfAvgTotal = (selfSum / totalItems).toFixed(2);
    drawCell(doc, marginX, y, rNoW + rCompW, 7, 'Puntaje promedio autoevaluación', { bold: true, fontSize: 7.5, bgColor: COLOR_ROW_ALT });
    drawCell(doc, marginX + rNoW + rCompW, y, rPromW + rNivelW, 7, String(selfAvgTotal), { bold: true, fontSize: 10, bgColor: COLOR_ROW_ALT, align: 'center' });
    y += 7;
  }

  y += 8;

  // ── COMPROMISOS ────────────────────────────────────────────
  doc.setFillColor(60, 60, 60);
  doc.rect(marginX, y, contentW, 6, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_WHITE);
  doc.text('Compromisos por parte del colaborador', marginX + 2, y + 4);
  y += 6;

  // Comentarios persona
  if (evaluation.self_evaluation_notes) {
    drawCell(doc, marginX, y, contentW, 6, 'Comentarios del colaborador:', { bold: true, fontSize: 7, bgColor: COLOR_ROW_ALT });
    y += 6;
    const noteLines = doc.splitTextToSize(evaluation.self_evaluation_notes, contentW - 4);
    const noteH = Math.max(15, noteLines.length * 4 + 4);
    drawCell(doc, marginX, y, contentW, noteH, evaluation.self_evaluation_notes, { fontSize: 7.5, valign: 'top' });
    y += noteH;
  } else {
    doc.setDrawColor(...COLOR_LIGHT_GRAY);
    doc.rect(marginX, y, contentW, 20, 'S');
    y += 20;
  }

  // Retroalimentación jefe
  if (evaluation.manager_feedback) {
    y += 3;
    drawCell(doc, marginX, y, contentW, 6, 'Retroalimentación del jefe:', { bold: true, fontSize: 7, bgColor: COLOR_ROW_ALT });
    y += 6;
    const fbLines = doc.splitTextToSize(evaluation.manager_feedback, contentW - 4);
    const fbH = Math.max(15, fbLines.length * 4 + 4);
    drawCell(doc, marginX, y, contentW, fbH, evaluation.manager_feedback, { fontSize: 7.5, valign: 'top' });
    y += fbH;
  }

  // ── FIRMAS ─────────────────────────────────────────────────
  if (y + 35 > 285) {
    doc.addPage();
    y = 15;
  }
  y += 8;

  const halfW = contentW / 2 - 5;
  doc.setDrawColor(...COLOR_LIGHT_GRAY);
  doc.line(marginX, y + 20, marginX + halfW, y + 20);
  doc.line(marginX + halfW + 10, y + 20, pageW - marginX, y + 20);

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLOR_BLACK);
  doc.text('Firma del Colaborador', marginX + halfW / 2, y + 24, { align: 'center' });
  doc.text('Firma Jefe Inmediato', marginX + halfW + 10 + halfW / 2, y + 24, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...COLOR_GRAY);
  doc.text(evaluation.employee_name || '', marginX + halfW / 2, y + 28, { align: 'center' });
  doc.text(evaluation.manager_name || '', marginX + halfW + 10 + halfW / 2, y + 28, { align: 'center' });

  // Nombre del archivo
  const fileName = `Evaluacion_${(evaluation.employee_name || 'persona').replace(/\s+/g, '_')}_${evaluation.month || ''}.pdf`;
  doc.save(fileName);
}