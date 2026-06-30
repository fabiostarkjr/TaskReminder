'use strict';

const fs = require('fs');
const path = require('path');

const CORES = {
  bg: '#f1f5f9',
  surface: '#ffffff',
  border: '#e2e8f0',
  fg: '#0f172a',
  muted: '#64748b',
  primary: '#3b82f6',
  success: '#22c55e',
  danger: '#ef4444',
  warn: '#f59e0b'
};

function formatDateBR(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

function hojeLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function horaLocal() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function parseCor(hex) {
  const h = String(hex || CORES.primary).replace('#', '').trim();
  return /^[0-9a-fA-F]{6}$/.test(h) ? `#${h}` : CORES.primary;
}

function coresPrioridade(prioridade) {
  switch (prioridade) {
    case 'Urgente': return { bg: CORES.danger, fg: '#ffffff' };
    case 'Alta': return { bg: CORES.warn, fg: '#1a1a1a' };
    case 'Normal': return { bg: CORES.primary, fg: '#ffffff' };
    case 'Baixa':
    case 'Muito baixa':
    default: return { bg: '#e2e8f0', fg: '#475569' };
  }
}

function isAtrasada(t) {
  const hoje = hojeLocal();
  const agora = horaLocal();
  return t.status === 'Pendente' && (t.data < hoje || (t.data === hoje && t.hora < agora));
}

function desenharFundoPagina(doc, margin) {
  doc.save();
  doc.rect(0, 0, doc.page.width, doc.page.height).fill(CORES.bg);
  doc.restore();
}

function desenharCabecalho(doc, margin, stats) {
  const w = doc.page.width - margin * 2;
  const x = margin;

  doc.save();
  doc.roundedRect(x, margin, w, 56, 10).fill(CORES.primary);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(18)
    .text('Lembrete de Tarefas RSA', x + 18, margin + 14, { width: w - 36 });
  doc.font('Helvetica').fontSize(10).fillColor('#dbeafe')
    .text('Relatório de tarefas', x + 18, margin + 36, { width: w - 36 });
  doc.restore();

  const subY = margin + 68;
  const agora = new Date().toLocaleString('pt-BR');
  doc.fillColor(CORES.muted).font('Helvetica').fontSize(9)
    .text(`Gerado em ${agora}`, x, subY);

  const chipsY = subY + 16;
  const chips = [
    { label: `${stats.total} total`, bg: '#e2e8f0', fg: '#334155' },
    { label: `${stats.pendentes} pendentes`, bg: '#dbeafe', fg: '#1d4ed8' },
    { label: `${stats.concluidas} concluídas`, bg: '#dcfce7', fg: '#15803d' },
    { label: `${stats.atrasadas} atrasadas`, bg: '#fee2e2', fg: '#b91c1c' }
  ];

  let cx = x;
  chips.forEach((chip) => {
    const tw = doc.widthOfString(chip.label);
    const bw = tw + 16;
    doc.roundedRect(cx, chipsY, bw, 18, 9).fill(chip.bg);
    doc.fillColor(chip.fg).font('Helvetica-Bold').fontSize(8)
      .text(chip.label, cx + 8, chipsY + 5, { lineBreak: false });
    cx += bw + 8;
  });

  return chipsY + 32;
}

function desenharBadge(doc, x, y, texto, bg, fg) {
  doc.font('Helvetica').fontSize(8);
  const tw = doc.widthOfString(texto);
  const bw = Math.min(tw + 14, 120);
  doc.roundedRect(x, y, bw, 16, 8).fill(bg);
  doc.fillColor(fg).text(texto, x + 7, y + 4, { width: bw - 10, lineBreak: false, ellipsis: true });
  return bw + 6;
}

function desenharCardTarefa(doc, t, x, y, width) {
  const concluida = t.status === 'Concluida';
  const atrasada = isAtrasada(t);
  const temDesc = !!(t.descricao && String(t.descricao).trim());
  const cardH = temDesc ? 86 : 68;
  const innerX = x + 14;
  const barX = x + 6;

  doc.save();
  doc.roundedRect(x, y, width, cardH, 10).fill(CORES.surface);
  doc.roundedRect(x, y, width, cardH, 10).lineWidth(1).strokeColor(CORES.border).stroke();

  doc.roundedRect(barX, y + 8, 5, cardH - 16, 2).fill(parseCor(t.cor));

  const titulo = (t.favorito ? '★ ' : '') + String(t.titulo || '(sem título)');
  doc.font(concluida ? 'Helvetica' : 'Helvetica-Bold')
    .fontSize(12)
    .fillColor(concluida ? CORES.muted : CORES.fg)
    .text(titulo, innerX, y + 12, { width: width - 28, lineBreak: false, ellipsis: true });

  if (concluida) {
    const tw = Math.min(doc.widthOfString(titulo), width - 28);
    doc.moveTo(innerX, y + 19).lineTo(innerX + tw, y + 19)
      .lineWidth(0.8).strokeColor(CORES.muted).stroke();
  }

  const metaY = y + 30;
  doc.font('Helvetica').fontSize(8);
  const dataHora = `${formatDateBR(t.data)}  ${t.hora || ''}`;
  doc.fillColor(atrasada ? CORES.danger : CORES.muted)
    .text(dataHora, innerX, metaY, { continued: false, lineBreak: false });

  let bx = innerX + doc.widthOfString(dataHora) + 10;
  const maxX = x + width - 8;

  const badges = [
    { texto: t.prioridade || 'Normal', ...coresPrioridade(t.prioridade) },
    { texto: t.categoria || 'Outros', bg: '#f1f5f9', fg: '#475569' },
    { texto: t.repeticao || 'Uma vez', bg: '#f1f5f9', fg: '#475569' },
    {
      texto: t.status || 'Pendente',
      bg: concluida ? '#dcfce7' : (atrasada ? '#fee2e2' : '#dbeafe'),
      fg: concluida ? '#15803d' : (atrasada ? '#b91c1c' : '#1d4ed8')
    }
  ];

  if (t.tags) {
    badges.push({ texto: `Tags: ${t.tags}`, bg: '#f1f5f9', fg: '#475569' });
  }

  badges.forEach((b) => {
    if (bx > maxX - 40) return;
    const usado = desenharBadge(doc, bx, metaY - 2, b.texto, b.bg, b.fg);
    bx += usado;
  });

  if (temDesc) {
    doc.fillColor(CORES.muted).font('Helvetica').fontSize(9)
      .text(String(t.descricao).trim(), innerX, y + 52, { width: width - 28, ellipsis: true });
  }

  doc.restore();
  return cardH;
}

function desenharRodape(doc, margin) {
  const y = doc.page.height - margin + 8;
  doc.fillColor(CORES.muted).font('Helvetica').fontSize(8)
    .text(
      'Desenvolvido especialmente para Ruth Samara Asevêdo • Versão 1.0',
      margin,
      y,
      { width: doc.page.width - margin * 2, align: 'center' }
    );
}

function calcularStats(tarefas) {
  return {
    total: tarefas.length,
    pendentes: tarefas.filter((t) => t.status === 'Pendente').length,
    concluidas: tarefas.filter((t) => t.status === 'Concluida').length,
    atrasadas: tarefas.filter((t) => isAtrasada(t)).length
  };
}

function carregarPdfDocument() {
  try {
    return require('pdfkit/js/pdfkit.standalone.js');
  } catch {
    return require('pdfkit');
  }
}

function exportarPdfTarefas(filePath, tarefas) {
  const PDFDocument = carregarPdfDocument();
  const margin = 40;
  const gap = 10;

  return new Promise((resolve, reject) => {
    let settled = false;
    const done = (err) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve();
    };

    try {
      const doc = new PDFDocument({ margin: 0, size: 'A4', bufferPages: true });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('error', done);
      doc.on('end', () => {
        try {
          const buffer = Buffer.concat(chunks);
          const dir = path.dirname(filePath);
          if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(filePath, buffer);
          done();
        } catch (err) {
          done(err);
        }
      });

      const stats = calcularStats(tarefas);
      const contentWidth = doc.page.width - margin * 2;

      desenharFundoPagina(doc, margin);
      let y = desenharCabecalho(doc, margin, stats);
      const bottom = doc.page.height - margin - 24;

      if (!tarefas.length) {
        doc.roundedRect(margin, y, contentWidth, 60, 10).fill(CORES.surface);
        doc.fillColor(CORES.muted).font('Helvetica').fontSize(11)
          .text('Nenhuma tarefa encontrada.', margin, y + 22, { width: contentWidth, align: 'center' });
        desenharRodape(doc, margin);
        doc.end();
        return;
      }

      for (const t of tarefas) {
        const temDesc = !!(t.descricao && String(t.descricao).trim());
        const cardH = temDesc ? 86 : 68;

        if (y + cardH > bottom) {
          desenharRodape(doc, margin);
          doc.addPage();
          desenharFundoPagina(doc, margin);
          y = margin;
        }

        desenharCardTarefa(doc, t, margin, y, contentWidth);
        y += cardH + gap;
      }

      desenharRodape(doc, margin);
      doc.end();
    } catch (err) {
      done(err);
    }
  });
}

module.exports = { exportarPdfTarefas };
