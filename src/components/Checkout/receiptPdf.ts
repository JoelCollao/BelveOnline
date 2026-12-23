/* Nota de pedido en PDF A5 con jsPDF (cargado bajo demanda). */
import { deliveryRows, fmt2, fmtDate, fmtPhone, fmtWA, type Order } from '../../core/checkout/order';

const thumbJPG = (url: string) => new Promise<string | null>(res => {
  const im = new Image(); im.crossOrigin = 'anonymous';
  im.onload = () => { try { const c = document.createElement('canvas'); c.width = 135; c.height = 240; c.getContext('2d')!.drawImage(im, 0, 0, 135, 240); res(c.toDataURL('image/jpeg', .85)); } catch { res(null); } };
  im.onerror = () => res(null); im.src = url;
});

/* Helvetica del PDF solo cubre Latin-1: un emoji estropearía toda la línea, así que se quita. */
const pdfSafe = (x: string) => x.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/•/g, '·')
  .replace(/\s/g, ' ').replace(/[^\x20-\x7E\xA0-\xFF]/g, '');

export async function buildPdf(o: Order): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const W = 148, H = 210, M = 12;
  type RGB = [number, number, number];
  const INK: RGB = [23, 20, 26], MUTE: RGB = [102, 94, 96], LINE: RGB = [205, 196, 194], BG: RGB = [241, 237, 235], WHITE: RGB = [255, 255, 255];
  const th = await Promise.all(o.items.map(i => thumbJPG(i.photo)));
  const T = (x: string | number, X: number, Y: number, op: Record<string, unknown> = {}) => doc.text(pdfSafe(String(x)), X, Y, op);
  const wrap = (x: string, w: number): string[] => doc.splitTextToSize(pdfSafe(x), w);
  const ink = (c: RGB) => doc.setTextColor(...c);
  const font = (st: string, sz: number) => { doc.setFont('helvetica', st); doc.setFontSize(sz); };
  const page = () => {
    doc.setFillColor(...INK); doc.rect(0, 0, W, 30, 'F'); ink(WHITE); font('bold', 24); T('BELVÉ', M, 16.5, { charSpace: .4 });
    font('normal', 6.5); ink(LINE); T('VESTIDOS Y CONJUNTOS · LIMA', M, 23.5, { charSpace: .35 });
    T('NOTA DE PEDIDO', W - M, 11.5, { align: 'right' }); ink(WHITE); font('bold', 11); T(o.no, W - M, 18, { align: 'right' });
  };
  const rule = (y: number, c: RGB = LINE, w = .2) => { doc.setDrawColor(...c); doc.setLineWidth(w); doc.line(M, y, W - M, y); };
  page(); let y = 39;
  ([['FECHA', fmtDate(o.date)], ['CLIENTE', o.name], ['DNI', o.dni], ['CELULAR', fmtPhone(o.phone)], ['WHATSAPP BELVÉ', fmtWA(o.wa)], ['PAGO', o.pay], ['ENTREGA', o.ship.label], ['CÓDIGO DE CONTROL', o.check]] as const).forEach(([k, v], i) => {
    const x = i % 2 ? W / 2 + 3 : M, yy = y + Math.floor(i / 2) * 9;
    font('normal', 6.3); ink(MUTE); T(k, x, yy, { charSpace: .35 }); font('normal', 9); ink(INK); T(wrap(v, W / 2 - M - 3)[0], x, yy + 4.4);
  });
  y += 39; rule(y - 4);
  const cq = W - M - 50, cu = W - M - 24, ci = W - M;
  const head = () => { font('normal', 6.3); ink(MUTE); T('PRENDA', M, y, { charSpace: .35 }); T('CANT.', cq, y, { align: 'right' }); T('P. UNIT.', cu, y, { align: 'right' }); T('IMPORTE', ci, y, { align: 'right' }); y += 2.5; rule(y, INK, .3); y += 1; };
  head();
  o.items.forEach((it, i) => {
    if (y > 172) { doc.addPage(); page(); y = 40; head(); }
    doc.setFillColor(...BG); doc.rect(M, y + 2, 9, 16, 'F'); const t = th[i]; if (t) try { doc.addImage(t, 'JPEG', M, y + 2, 9, 16); } catch { /* sin miniatura */ }
    font('bold', 9); ink(INK); T(doc.splitTextToSize(it.name, cq - M - 24)[0], M + 12, y + 8); font('normal', 7.5); ink(MUTE); T(`${it.color} · Talla ${it.size}`, M + 12, y + 12.5);
    font('normal', 9); ink(INK); T(it.qty, cq, y + 10.3, { align: 'right' }); T(fmt2(it.unit), cu, y + 10.3, { align: 'right' }); T(fmt2(it.amount), ci, y + 10.3, { align: 'right' });
    y += 20; rule(y);
  });
  if (y > 160) { doc.addPage(); page(); y = 40; }
  y += 7; const tx = W / 2 + 6;
  const line2 = (l: string, v: string, b = false) => { font(b ? 'bold' : 'normal', b ? 12 : 9); ink(INK); T(l, tx, y); T(v, ci, y, { align: 'right' }); y += b ? 7 : 5.5; };
  line2('Subtotal', fmt2(o.sub)); line2(`Envío · ${o.ship.label}`.slice(0, 30), o.ship.price ? fmt2(o.ship.price) : 'Gratis');
  doc.setDrawColor(...INK); doc.setLineWidth(.3); doc.line(tx, y - 3.2, ci, y - 3.2); y += 2; line2('Total', fmt2(o.total), true);
  font('normal', 6.8); ink(MUTE); T(`Op. gravada ${fmt2(o.grav)} · IGV 18% ${fmt2(o.igv)} · IGV incluido`, ci, y, { align: 'right' });
  /* datos de envío e indicaciones: fluyen y saltan de página antes del pie */
  const fit = (h: number) => { if (y + h > H - 29) { doc.addPage(); page(); y = 40; } };
  const section = (t: string) => { y += 6; fit(11); rule(y); y += 5.5; font('bold', 7); ink(INK); T(t, M, y, { charSpace: .35 }); y += 5; };
  section('DATOS DE ENVÍO');
  /* tipo, departamento, provincia y distrito en dos columnas; la dirección o agencia, a todo el ancho */
  const cells = deliveryRows(o), place = cells.pop()!, LB = 28, half = W / 2 + 3;
  for (const row of [cells.slice(0, 2), cells.slice(2), [place]]) {
    font('normal', 8.5);
    const wide = row.length === 1, ls = row.map(([, v]) => wrap(v, (wide ? W - 2 * M : W / 2 - M - 3) - LB)), n = Math.max(...ls.map(l => l.length));
    fit((n - 1) * 4); font('normal', 8.5);
    row.forEach(([k], i) => { const x = i ? half : M; ink(MUTE); T(k, x, y); ink(INK); ls[i].forEach((l, j) => T(l, x + LB, y + j * 4)); });
    y += n * 4 + .8;
  }
  y -= 4;
  if (o.notes) {
    section('INDICACIONES U OBSERVACIONES ADICIONALES');
    font('normal', 8.5);
    o.notes.split('\n').flatMap(p => wrap(p, W - 2 * M)).forEach(l => { fit(0); font('normal', 8.5); ink(INK); T(l, M, y); y += 4; });
  }
  const fy = H - 22; doc.setLineDashPattern([1, 1], 0); rule(fy - 5); doc.setLineDashPattern([], 0);
  font('bold', 7); ink(INK); doc.text(doc.splitTextToSize('Este documento resume tu pedido y no es un comprobante de pago. BELVÉ te confirmará el pago por WhatsApp y te enviará tu boleta electrónica.', W - 2 * M), M, fy);
  font('normal', 7); ink(MUTE); T('Gracias por tu compra.', M, fy + 9);
  return doc.output('blob');
}
