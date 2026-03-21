import { jsPDF } from 'jspdf';
import { EVALUATION_MODULES } from './evaluationSchema';

export function generateEvaluationPDF(evaluation) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const margin = 10;
  const contentW = pageW - margin * 2;

  const selfScores = evaluation.self_evaluation_scores
    ? JSON.parse(evaluation.self_evaluation_scores) : {};
  const managerScores = evaluation.manager_evaluation_scores
    ? JSON.parse(evaluation.manager_evaluation_scores) : {};

  let y = 10;

  // ─── HEADER ──────────────────────────────────────────────
  // Logo placeholder area + título
  doc.setFillColor(200, 30, 30);
  doc.rect(margin, y, contentW, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('FORMATO DE EVALUACIÓN DE DESEMPEÑO', pageW / 2, y + 5.5, { align: 'center' });

  y += 8;
  doc.setFillColor(240, 240, 240);
  doc.rect(margin, y, contentW * 0.6, 5, 'F');
  doc.rect(margin + contentW * 0.6, y, contentW * 0.4, 5, 'F');
  doc.setTextColor(60, 60, 60);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text('PROCESO: GESTIÓN HUMANA', margin + 2, y + 3.5);
  doc.text('Fecha del último cambio: 5/01/2026', margin + contentW * 0.6 + 2, y + 3.5);

  y += 5;
  doc.setFillColor(240, 240, 240);
  doc.rect(margin, y, contentW * 0.6, 5, 'F');
  doc.rect(margin + contentW * 0.6, y, contentW * 0.4, 5, 'F');
  doc.text('TIPO DE DOCUMENTO: FORMATO', margin + 2, y + 3.5);
  doc.text('Versión: 05', margin + contentW * 0.6 + 2, y + 3.5);

  y += 7;

  // ─── DATOS DEL EVALUADO ──────────────────────────────────
  const drawSectionHeader = (title) => {
    doc.setFillColor(200, 30, 30);
    doc.rect(margin, y, contentW, 5.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text(title, margin + 2, y + 3.8);
    doc.setTextColor(0, 0, 0);
    y += 5.5;
  };

  const drawDataRow = (label, value, half = false) => {
    const w = half ? contentW / 2 : contentW;
    doc.setFillColor(248, 248, 248);
    doc.rect(margin, y, w, 5, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.rect(margin, y, w, 5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(80, 80, 80);
    doc.text(label, margin + 2, y + 3.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(30, 30, 30);
    doc.text(String(value || ''), margin + 55, y + 3.5);
    y += 5;
  };

  drawSectionHeader('Datos del evaluado');
  drawDataRow('Nombre de la persona evaluada:', evaluation.employee_name || '');
  drawDataRow('Cargo:', evaluation.position || '');
  drawDataRow('Periodo evaluado:', evaluation.month || '');

  y += 3;
  drawSectionHeader('Datos del evaluador');
  drawDataRow('Nombre de quien evalúa:', evaluation.manager_name || '');
  drawDataRow('Relación con el Evaluado:', 'Jefe Directo');

  y += 3;

  // ─── INSTRUCCIONES ───────────────────────────────────────
  doc.setFillColor(255, 243, 205);
  doc.rect(margin, y, contentW, 10, 'F');
  doc.setDrawColor(230, 180, 0);
  doc.rect(margin, y, contentW, 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(100, 70, 0);
  doc.text('Instrucciones:', margin + 2, y + 3.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Marque en la columna de "Calificación" dando un valor de "1" a "5".', margin + 2, y + 7);
  doc.text('1=Muy bajo  2=Bajo  3=Aceptable  4=Buen desempeño  5=Excelente', margin + 80, y + 7);
  y += 13;

  // ─── MÓDULOS ─────────────────────────────────────────────
  const colWidths = { no: 8, concepto: contentW - 8 - 18 - 18, self: 18, manager: 18 };

  const drawTableHeader = () => {
    doc.setFillColor(220, 220, 220);
    doc.rect(margin, y, contentW, 5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 30, 30);
    let x = margin;
    doc.text('No.', x + colWidths.no / 2, y + 3.5, { align: 'center' });
    x += colWidths.no;
    doc.text('Concepto', x + 2, y + 3.5);
    x += colWidths.concepto;
    doc.text('Autoevaluación', x + colWidths.self / 2, y + 3.5, { align: 'center' });
    x += colWidths.self;
    doc.text('Evaluación', x + colWidths.manager / 2, y + 3.5, { align: 'center' });
    y += 5;
  };

  EVALUATION_MODULES.forEach((mod) => {
    // Check if we need a new page
    const estimatedHeight = 8 + 5 + mod.items.length * 11 + 6;
    if (y + estimatedHeight > 280) {
      doc.addPage();
      y = 10;
    }

    // Module title row
    doc.setFillColor(230, 50, 50);
    doc.rect(margin, y, contentW, 6, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(mod.title, margin + 2, y + 4.2);
    y += 6;

    drawTableHeader();

    mod.items.forEach((item, idx) => {
      const lines = doc.splitTextToSize(item.label, colWidths.concepto - 3);
      const rowH = Math.max(lines.length * 3.8 + 2, 8);

      if (y + rowH > 285) {
        doc.addPage();
        y = 10;
        drawTableHeader();
      }

      // Alternating row bg
      doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 248);
      doc.rect(margin, y, contentW, rowH, 'F');
      doc.setDrawColor(210, 210, 210);
      doc.rect(margin, y, contentW, rowH);

      // Vertical separators
      let xv = margin + colWidths.no;
      doc.line(xv, y, xv, y + rowH);
      xv += colWidths.concepto;
      doc.line(xv, y, xv, y + rowH);
      xv += colWidths.self;
      doc.line(xv, y, xv, y + rowH);

      const selfVal = selfScores[item.id] || 0;
      const manVal = managerScores[item.id] || 0;

      let x = margin;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(60, 60, 60);
      doc.text(String(idx + 1), x + colWidths.no / 2, y + rowH / 2 + 1, { align: 'center' });
      x += colWidths.no;

      doc.setFontSize(7);
      doc.text(lines, x + 2, y + 3.5);
      x += colWidths.concepto;

      // Self score circle
      if (selfVal > 0) {
        doc.setFillColor(50, 130, 220);
        doc.circle(x + colWidths.self / 2, y + rowH / 2, 3, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text(String(selfVal), x + colWidths.self / 2, y + rowH / 2 + 1, { align: 'center' });
      } else {
        doc.setTextColor(180, 180, 180);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text('—', x + colWidths.self / 2, y + rowH / 2 + 1, { align: 'center' });
      }
      x += colWidths.self;

      // Manager score circle
      if (manVal > 0) {
        doc.setFillColor(200, 30, 30);
        doc.circle(x + colWidths.manager / 2, y + rowH / 2, 3, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text(String(manVal), x + colWidths.manager / 2, y + rowH / 2 + 1, { align: 'center' });
      } else {
        doc.setTextColor(180, 180, 180);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.text('—', x + colWidths.manager / 2, y + rowH / 2 + 1, { align: 'center' });
      }

      doc.setTextColor(0, 0, 0);
      y += rowH;
    });

    // Promedio row
    const selfAvg = mod.items.length > 0
      ? (mod.items.reduce((s, i) => s + (Number(selfScores[i.id]) || 0), 0) / mod.items.length).toFixed(2)
      : '0.00';
    const manAvg = mod.items.length > 0
      ? (mod.items.reduce((s, i) => s + (Number(managerScores[i.id]) || 0), 0) / mod.items.length).toFixed(2)
      : '0.00';

    doc.setFillColor(235, 235, 235);
    doc.rect(margin, y, contentW, 6, 'F');
    doc.setDrawColor(180, 180, 180);
    doc.rect(margin, y, contentW, 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(50, 50, 50);
    doc.text('Promedio de la competencia', margin + 2, y + 4);
    let xv = margin + colWidths.no + colWidths.concepto;
    doc.text(String(selfAvg), xv + colWidths.self / 2, y + 4, { align: 'center' });
    xv += colWidths.self;
    doc.text(String(manAvg), xv + colWidths.manager / 2, y + 4, { align: 'center' });
    y += 8;
  });

  // ─── RESUMEN FINAL ───────────────────────────────────────
  if (y + 80 > 285) { doc.addPage(); y = 10; }

  drawSectionHeader('Resumen de la evaluación realizada por el jefe inmediato');

  // Summary table header
  doc.setFillColor(220, 220, 220);
  doc.rect(margin, y, contentW, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(30, 30, 30);
  doc.text('No.', margin + 4, y + 3.5);
  doc.text('Competencia evaluada', margin + 14, y + 3.5);
  doc.text('Promedio Jefe', margin + contentW - 22, y + 3.5);
  y += 5;

  let totalManagerSum = 0;
  let totalItems = 0;

  EVALUATION_MODULES.forEach((mod, idx) => {
    const manAvg = mod.items.length > 0
      ? mod.items.reduce((s, i) => s + (Number(managerScores[i.id]) || 0), 0) / mod.items.length
      : 0;
    totalManagerSum += manAvg;
    totalItems += 1;

    doc.setFillColor(idx % 2 === 0 ? 255 : 248, idx % 2 === 0 ? 255 : 248, 255);
    doc.rect(margin, y, contentW, 5, 'F');
    doc.setDrawColor(210, 210, 210);
    doc.rect(margin, y, contentW, 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(40, 40, 40);
    doc.text(String(idx + 1), margin + 4, y + 3.5);
    doc.text(mod.title, margin + 14, y + 3.5);
    doc.setFont('helvetica', 'bold');
    doc.text(manAvg.toFixed(2), margin + contentW - 10, y + 3.5, { align: 'center' });
    y += 5;
  });

  const globalAvg = totalItems > 0 ? (totalManagerSum / totalItems).toFixed(2) : '0.00';
  const globalPct = evaluation.manager_score_pct || 0;

  doc.setFillColor(200, 30, 30);
  doc.rect(margin, y, contentW, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text('Puntaje promedio de la evaluación del jefe inmediato', margin + 2, y + 4.2);
  doc.text(`${globalAvg}  (${globalPct}%)`, margin + contentW - 30, y + 4.2);
  y += 10;

  // ─── COMENTARIOS ─────────────────────────────────────────
  if (y + 40 > 280) { doc.addPage(); y = 10; }

  drawSectionHeader('Retroalimentación del jefe inmediato');
  doc.setFillColor(255, 255, 255);
  doc.rect(margin, y, contentW, 25, 'F');
  doc.setDrawColor(200, 200, 200);
  doc.rect(margin, y, contentW, 25);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(40, 40, 40);
  if (evaluation.manager_feedback) {
    const fbLines = doc.splitTextToSize(evaluation.manager_feedback, contentW - 4);
    doc.text(fbLines, margin + 2, y + 4);
  }
  y += 27;

  if (evaluation.self_evaluation_notes) {
    drawSectionHeader('Comentarios del colaborador (autoevaluación)');
    doc.setFillColor(255, 255, 255);
    doc.rect(margin, y, contentW, 20, 'F');
    doc.setDrawColor(200, 200, 200);
    doc.rect(margin, y, contentW, 20);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(40, 40, 40);
    const noteLines = doc.splitTextToSize(evaluation.self_evaluation_notes, contentW - 4);
    doc.text(noteLines, margin + 2, y + 4);
    y += 22;
  }

  // ─── FIRMAS ──────────────────────────────────────────────
  if (y + 25 > 285) { doc.addPage(); y = 10; }
  y += 5;
  const halfW = (contentW - 10) / 2;
  doc.setDrawColor(60, 60, 60);
  doc.line(margin, y + 15, margin + halfW, y + 15);
  doc.line(margin + halfW + 10, y + 15, margin + contentW, y + 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(80, 80, 80);
  doc.text('Firma del Colaborador', margin + halfW / 2, y + 19, { align: 'center' });
  doc.text(evaluation.employee_name || '', margin + halfW / 2, y + 23, { align: 'center' });
  doc.text('Firma Jefe Inmediato', margin + halfW + 10 + halfW / 2, y + 19, { align: 'center' });
  doc.text(evaluation.manager_name || '', margin + halfW + 10 + halfW / 2, y + 23, { align: 'center' });

  // ─── FOOTER ──────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(150, 150, 150);
    doc.text(`ARCFIRE - Evaluación de Desempeño | ${evaluation.employee_name} | ${evaluation.month}`, margin, 293);
    doc.text(`Página ${i} de ${totalPages}`, pageW - margin, 293, { align: 'right' });
  }

  doc.save(`Evaluacion_${evaluation.employee_name?.replace(/ /g, '_')}_${evaluation.month}.pdf`);
}