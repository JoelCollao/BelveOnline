/* Libro .xlsx con la base de pedidos y el RESUMEN DE VENTAS. TS puro: devuelve los bytes del archivo. */
import { strToU8, zipSync } from 'fflate';
import { DELIVERY, PAY } from '../checkout/order';
import { ESTADOS_PAGO, ESTADOS_PEDIDO, RESUMEN, type AdminPedido, type AdminResumen } from './pedidos';

type Kind = 'text' | 'int' | 'money' | 'day' | 'time';
const STYLE: Record<Kind, number> = { text: 1, int: 2, money: 3, day: 4, time: 5 };
const HEAD = 6, BOLD = 7;
/* color de fondo de cada estado, el mismo del panel */
const FILL: Record<string, string> = {
  Pendiente: 'F8D7DA', 'Pago parcial': 'FFE8B8', Pagado: 'CFEBD6',
  'Por preparar': 'E5E1DF', 'En preparación': 'FFE8B8', 'Listo para enviar': 'FBD9BE', Enviado: 'CFE1F5', Entregado: 'CFEBD6', Cancelado: 'F8D7DA',
};
const PAGO = { ...ESTADOS_PAGO, pendiente: 'Pendiente' };
const metodos = (p: AdminPedido) => [...new Set(p.pagos.length ? p.pagos.map(g => g.metodo) : [p.metodo_pago])].map(m => PAY[m]).join(' y ');

type Column = [title: string, width: number, kind: Kind, value: (p: AdminPedido) => string | number | null];
const COLUMNS: Column[] = [
  ['N.º de pedido', 20, 'text', p => p.numero], ['Categoría de pedido', 18, 'text', p => p.categoria], ['Fecha de compra', 17, 'time', p => p.fecha_compra],
  ['Nombre y apellidos', 28, 'text', p => p.nombre], ['DNI', 11, 'text', p => p.dni], ['Celular', 12, 'text', p => p.celular],
  ['Prendas', 46, 'text', p => p.items.map(i => `${i.cantidad} × ${i.prenda} · ${i.color} · ${i.talla}`).join('\n')],
  ['Cantidad de prendas', 11, 'int', p => p.cantidad_prendas], ['Precio total', 13, 'money', p => p.total],
  ['Método de entrega', 16, 'text', p => DELIVERY[p.entrega]], ['Departamento', 15, 'text', p => p.departamento], ['Provincia', 15, 'text', p => p.provincia],
  ['Distrito', 18, 'text', p => p.distrito], ['Dirección de envío', 32, 'text', p => p.direccion], ['Agencia Shalom', 24, 'text', p => p.agencia_shalom], ['Indicaciones', 32, 'text', p => p.indicaciones],
  ['Estado de pago', 15, 'text', p => PAGO[p.estado_pago]], ['Monto pagado', 13, 'money', p => p.monto_pagado], ['Saldo pendiente', 13, 'money', p => p.saldo_pendiente],
  ['Método de pago', 14, 'text', metodos], ['Confirmación del pago', 17, 'time', p => p.fecha_confirmacion_pago],
  ['Estado del pedido', 17, 'text', p => ESTADOS_PEDIDO[p.estado_pedido]], ['Fecha de preparación', 13, 'day', p => p.fecha_preparacion], ['Fecha de envío', 13, 'day', p => p.fecha_envio],
  ['Empresa de transporte', 20, 'text', p => p.empresa_transporte], ['N.º de seguimiento', 20, 'text', p => p.numero_seguimiento], ['Fecha de entrega', 13, 'day', p => p.fecha_entrega],
  ['Observaciones internas', 36, 'text', p => p.observaciones],
];

/* caracteres que XML 1.0 no admite, fuera; el texto va como texto: Excel nunca lo toma por una fórmula */
const esc = (x: string) => x.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const colName = (n: number): string => (n >= 26 ? colName(Math.floor(n / 26) - 1) : '') + String.fromCharCode(65 + n % 26);
/** Número de serie de Excel; las horas se pasan a la de Perú (UTC−5). */
const serial = (iso: string) => Date.parse(iso) / 86_400_000 + 25_569 - (iso.length > 10 ? 5 / 24 : 0);
const text = (ref: string, style: number, v: string) => `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
function cell(ref: string, kind: Kind, v: string | number | null) {
  if (v === null || v === '') return `<c r="${ref}" s="${STYLE[kind]}"/>`;
  if (kind === 'text') return text(ref, STYLE.text, String(v));
  return `<c r="${ref}" s="${STYLE[kind]}"><v>${kind === 'money' ? Number(v) / 100 : kind === 'int' ? Number(v) : serial(String(v))}</v></c>`;
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006';
const cols = (w: number[]) => `<cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('')}</cols>`;
const FREEZE = '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
const LAST_COL = colName(COLUMNS.length - 1);

function ordersSheet(list: AdminPedido[]) {
  const last = list.length + 1;
  const head = COLUMNS.map(([t], c) => text(colName(c) + 1, HEAD, t)).join('');
  const rows = list.map((p, i) => `<row r="${i + 2}">${COLUMNS.map(([, , kind, value], c) => cell(colName(c) + (i + 2), kind, value(p))).join('')}</row>`).join('');
  let priority = 0;
  const paint = (title: string, names: string[]) => {
    const c = colName(COLUMNS.findIndex(x => x[0] === title));
    return `<conditionalFormatting sqref="${c}2:${c}${last}">${names.map(n =>
      `<cfRule type="cellIs" dxfId="${Object.keys(FILL).indexOf(n)}" priority="${++priority}" operator="equal"><formula>"${n}"</formula></cfRule>`).join('')}</conditionalFormatting>`;
  };
  const colors = list.length ? paint('Estado de pago', Object.values(PAGO)) + paint('Estado del pedido', Object.values(ESTADOS_PEDIDO)) : '';
  return `${XML}<worksheet xmlns="${NS}">${FREEZE}${cols(COLUMNS.map(c => c[1]))}<sheetData><row r="1" ht="32" customHeight="1">${head}</row>${rows}</sheetData><autoFilter ref="A1:${LAST_COL}${last}"/>${colors}</worksheet>`;
}
function summarySheet(r: AdminResumen) {
  const rows = RESUMEN.map(([k, label, money], i) => `<row r="${i + 2}">${text('A' + (i + 2), BOLD, label)}${cell('B' + (i + 2), money ? 'money' : 'int', r[k])}</row>`).join('');
  return `${XML}<worksheet xmlns="${NS}">${cols([30, 18])}<sheetData><row r="1" ht="32" customHeight="1">${text('A1', HEAD, 'RESUMEN DE VENTAS')}${text('B1', HEAD, 'Total')}</row>${rows}</sheetData></worksheet>`;
}

const STYLES = `${XML}<styleSheet xmlns="${NS}"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;S/ &quot;#,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="dd/mm/yyyy hh:mm"/></numFmts>`
  + '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>'
  + '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF17141A"/></patternFill></fill></fills>'
  + '<borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="8"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
  + [49, 1, 164, 165, 166].map(n => `<xf numFmtId="${n}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"${n === 49 ? ' wrapText="1"' : ''}/></xf>`).join('')
  + '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
  + `<dxfs count="${Object.keys(FILL).length}">${Object.values(FILL).map(c => `<dxf><fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/><bgColor rgb="FF${c}"/></patternFill></fill></dxf>`).join('')}</dxfs></styleSheet>`;

const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
const part = (name: string, type: string) => `<Override PartName="/xl/${name}.xml" ContentType="${TYPE}${type}+xml"/>`;
const rel = (id: number, type: string, target: string) => `<Relationship Id="rId${id}" Type="${REL}/${type}" Target="${target}"/>`;
const rels = (x: string) => `${XML}<Relationships xmlns="${PKG}/relationships">${x}</Relationships>`;

export function buildExcel(list: AdminPedido[], resumen: AdminResumen): Uint8Array {
  const files: Record<string, string> = {
    '[Content_Types].xml': `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>`
      + part('workbook', 'sheet.main') + part('worksheets/sheet1', 'worksheet') + part('worksheets/sheet2', 'worksheet') + part('styles', 'styles') + '</Types>',
    '_rels/.rels': rels(rel(1, 'officeDocument', 'xl/workbook.xml')),
    'xl/workbook.xml': `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets><sheet name="PEDIDOS" sheetId="1" r:id="rId1"/><sheet name="RESUMEN DE VENTAS" sheetId="2" r:id="rId2"/></sheets>`
      + `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">PEDIDOS!$A$1:$${LAST_COL}$${list.length + 1}</definedName></definedNames></workbook>`,
    'xl/_rels/workbook.xml.rels': rels(rel(1, 'worksheet', 'worksheets/sheet1.xml') + rel(2, 'worksheet', 'worksheets/sheet2.xml') + rel(3, 'styles', 'styles.xml')),
    'xl/styles.xml': STYLES, 'xl/worksheets/sheet1.xml': ordersSheet(list), 'xl/worksheets/sheet2.xml': summarySheet(resumen),
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}
