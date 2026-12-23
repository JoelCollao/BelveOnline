/* content/products/<producto>/<color>/ → validación + medios WebP con hash + catálogo (SDD §19). Node puro. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import type { Catalog, Photo, Product, Variant, Video, HexColor } from '../../src/core/domain/types';
import { soles } from '../../src/core/domain/money';
import { DEFAULT_SIZES, defaultSizeOf } from '../../src/core/domain/sizes';
import { validateCatalog } from '../../src/core/domain/catalogRules';
import { CATEGORY_NAMES } from '../../src/core/domain/categories';

export const ROOT = path.resolve(import.meta.dirname, '../..');
/* CONTENT_DIR permite construir con el catálogo fijo de los tests visuales (e2e/fixture-content) */
export const CONTENT = process.env.CONTENT_DIR ? path.resolve(ROOT, process.env.CONTENT_DIR) : path.join(ROOT, 'content');
const PRODUCTS = path.join(CONTENT, 'products');
export const MEDIA_OUT = path.join(ROOT, 'public/media');
export const FULL_W = 720, SMALL_W = 270;          // 9:16 → 720×1280 y 270×480
const HEX = /^#[0-9a-fA-F]{6}$/, ID = /^[a-z0-9-]{1,32}$/;
const PHOTO = /^(\d{2})\.(jpe?g|png|webp)$/i, SMALL = /^(\d{2})-s\.webp$/i;
const VIDEO_MAX = 4 * 1024 * 1024, PHOTO_MAX = 8 * 1024 * 1024;

export interface Issue { code: string; where: string; msg: string }
export interface Result { errors: Issue[]; warnings: Issue[]; catalog: Catalog }

const hash8 = (b: Buffer) => crypto.createHash('sha1').update(b).digest('hex').slice(0, 8);
const dirs = (d: string) => fs.existsSync(d) ? fs.readdirSync(d).filter(f => fs.statSync(path.join(d, f)).isDirectory()).sort() : [];
const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

/** Escribe un archivo con hash en public/media/<carpeta>/ y devuelve su URL pública */
function emit(folder: string, base: string, ext: string, buf: Buffer, write: boolean) {
  const name = `${base}.${hash8(buf)}.${ext}`;
  if (write) { fs.mkdirSync(path.join(MEDIA_OUT, folder), { recursive: true }); fs.writeFileSync(path.join(MEDIA_OUT, folder, name), buf); }
  return `/media/${folder}/${name}`;
}

/** Foto a WebP de ancho w. Si ya es WebP con ese ancho exacto se copia tal cual (sin pérdida). */
async function toWebp(src: string, w: number) {
  const buf = fs.readFileSync(src), m = await sharp(buf).metadata();
  if (m.format === 'webp' && m.width === w) return buf;
  return sharp(buf).rotate().resize({ width: w, height: Math.round(w * 16 / 9), fit: 'cover', position: 'attention' }).webp({ quality: 82 }).toBuffer();
}

/**
 * Foto de look: el fondo blanco pasa a transparente para que la foto tome el fondo de la app (§19.1).
 * Se rellena desde los bordes solo lo que es casi blanco y neutro (la ropa blanca dentro de la silueta no se toca)
 * y en el borde de la silueta se "des-mezcla" el blanco para no dejar halo. Si la foto ya trae transparencia, se respeta.
 */
export async function lookCutout(src: string, w: number): Promise<Buffer> {
  const buf = fs.readFileSync(src), h = Math.round(w * 16 / 9), base = sharp(buf).rotate();
  /* "ya recortada" = tiene píxeles realmente transparentes (un PNG con canal alfa pero opaco no cuenta) */
  const st = await sharp(buf).stats();
  const hadAlpha = st.channels.length === 4 && st.channels[3].min < 250;
  /* se encaja entera (sin recortar a la persona), apoyada abajo para que los pies queden a la misma altura */
  const { data } = await base.ensureAlpha().resize({ width: w, height: h, fit: 'contain', position: 'bottom', background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true });
  if (!hadAlpha) {
    const N = w * h, bg = new Uint8Array(N), q = new Int32Array(N);
    const isWhite = (i: number) => { if (data[i * 4 + 3] === 0) return true; const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], mn = Math.min(r, g, b); return mn >= 228 && Math.max(r, g, b) - mn <= 22; };
    let head = 0, tail = 0;
    const push = (i: number) => { if (!bg[i] && isWhite(i)) { bg[i] = 1; q[tail++] = i; } };
    for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    while (head < tail) { const i = q[head++], x = i % w; if (x > 0) push(i - 1); if (x < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < N - w) push(i + w); }
    for (let i = 0; i < N; i++) {
      if (bg[i]) { data[i * 4 + 3] = 0; continue; }
      const x = i % w, near = (x > 1 && bg[i - 2]) || (x < w - 2 && bg[i + 2]) || (i >= 2 * w && bg[i - 2 * w]) || (i < N - 2 * w && bg[i + 2 * w]) || (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (i >= w && bg[i - w]) || (i < N - w && bg[i + w]);
      if (!near) continue;                                    // borde de 2 px: quitar el blanco mezclado
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      const a = Math.min(1, Math.max(0, (255 - Math.min(r, g, b)) / 70));
      if (a <= 0.02) { data[i * 4 + 3] = 0; continue; }
      data[i * 4] = Math.round((r - 255 * (1 - a)) / a); data[i * 4 + 1] = Math.round((g - 255 * (1 - a)) / a); data[i * 4 + 2] = Math.round((b - 255 * (1 - a)) / a);
      data[i * 4 + 3] = Math.round(a * 255);
    }
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).webp({ quality: 86, alphaQuality: 90 }).toBuffer();
}

export async function readContent(opts: { write?: boolean } = {}): Promise<Result> {
  const write = !!opts.write, errors: Issue[] = [], warnings: Issue[] = [];
  const E = (code: string, where: string, msg: string) => errors.push({ code, where, msg });
  const W = (code: string, where: string, msg: string) => warnings.push({ code, where, msg });
  if (write) fs.rmSync(MEDIA_OUT, { recursive: true, force: true });
  const products: Record<string, Product> = {}, variants: Variant[] = [], orders = new Map<number, string>();

  for (const pid of dirs(PRODUCTS)) {
    const pdir = path.join(PRODUCTS, pid);
    if (!ID.test(pid)) E('E-03', pid, 'carpeta de producto inválida: minúsculas, a-z, 0-9 y guion');
    let j: any;
    try { j = readJson(path.join(pdir, 'product.json')); } catch { E('E-01', pid, 'falta product.json o no es JSON válido'); continue; }
    for (const k of ['name', 'category', 'tagline', 'description', 'pieces']) if (typeof j[k] !== 'string' || !j[k].trim()) E('E-02', pid, `falta "${k}" o no es texto`);
    if (typeof j.price !== 'number' || j.price <= 0 || Math.round(j.price * 100) !== j.price * 100) E('E-05', pid, 'price debe ser > 0 y con máx. 2 decimales');
    if (typeof j.category === 'string' && !CATEGORY_NAMES.includes(j.category)) E('E-14', pid, `category "${j.category}" no existe; usa una de: ${CATEGORY_NAMES.join(', ')}`);
    if (j.compareAt !== undefined && (typeof j.compareAt !== 'number' || j.compareAt <= 0 || Math.round(j.compareAt * 100) !== j.compareAt * 100)) E('E-05', pid, 'compareAt (precio anterior) debe ser > 0 y con máx. 2 decimales');
    else if (typeof j.compareAt === 'number' && typeof j.price === 'number' && j.compareAt <= j.price) W('W-06', pid, `compareAt (${j.compareAt}) no es mayor que price (${j.price}): no se muestra descuento`);
    for (const [k, o] of [['soldOut', j.soldOut]] as const) if (o !== undefined && typeof o !== 'boolean') E('E-02', pid, `${k} debe ser true o false`);
    const sizes: string[] = j.sizes ?? DEFAULT_SIZES;
    if (!Array.isArray(sizes) || !sizes.length) E('E-06', pid, 'sizes vacías');
    if (j.published === false) continue;
    products[pid] = { id: pid, name: j.name, category: j.category, tagline: j.tagline, description: j.description, price: soles(j.price ?? 0), ...(typeof j.compareAt === 'number' && { compareAt: soles(j.compareAt) }), sizes, defaultSize: j.defaultSize ?? defaultSizeOf(sizes), pieces: j.pieces,
      features: Array.isArray(j.features) && j.features.length ? j.features : String(j.tagline ?? "").split("·").map((s: string) => s.trim()).filter(Boolean) };
    if (j.features !== undefined && (!Array.isArray(j.features) || j.features.some((x: unknown) => typeof x !== "string"))) E("E-02", pid, "features debe ser una lista de textos");

    /* video del producto (lo comparten todos sus colores, salvo que un color tenga el suyo) */
    const video = async (dir: string, folder: string): Promise<Video | undefined> => {
      const mp4 = path.join(dir, 'video.mp4'); if (!fs.existsSync(mp4)) return undefined;
      const poster = ['poster.webp', 'poster.jpg', 'poster.png'].map(f => path.join(dir, f)).find(fs.existsSync);
      if (!poster) { E('E-10', folder, 'hay video.mp4 pero falta poster.(webp|jpg|png)'); return undefined; }
      const vb = fs.readFileSync(mp4);
      if (vb.length > VIDEO_MAX) E('E-10', folder, `video.mp4 pesa ${(vb.length / 1048576).toFixed(1)} MB (máx. 4 MB)`);
      return { mp4: emit(folder, 'video', 'mp4', vb, write), poster: emit(folder, 'poster', 'webp', await toWebp(poster, 540), write) };
    };
    const pvideo = await video(pdir, pid);

    for (const cf of dirs(pdir)) {
      const vdir = path.join(pdir, cf), id = `${pid}-${cf}`, where = `${pid}/${cf}`;
      if (!ID.test(cf)) E('E-03', where, 'carpeta de color inválida');
      let c: any;
      try { c = readJson(path.join(vdir, 'color.json')); } catch { E('E-01', where, 'falta color.json o no es JSON válido'); continue; }
      if (typeof c.name !== 'string' || !c.name.trim()) E('E-02', where, 'falta "name"');
      if (!HEX.test(c.hex)) E('E-04', where, 'hex debe ser HEX de 6 dígitos (#rrggbb)');
      if (typeof c.order !== 'number') E('E-02', where, 'falta "order" (posición en el desfile y el perchero)');
      else { if (orders.has(c.order)) E('E-12', where, `order ${c.order} repetido con ${orders.get(c.order)}`); orders.set(c.order, where); }
      const files = fs.readdirSync(vdir).filter(f => f !== 'look');
      for (const f of files) if (!PHOTO.test(f) && !SMALL.test(f) && !['color.json', 'video.mp4', 'poster.webp', 'poster.jpg', 'poster.png'].includes(f)) W('W-05', where, `archivo no reconocido: ${f} (las fotos se llaman 01.jpg, 02.jpg…; las de look van en look/)`);
      /* procesa NN.(jpg|png|webp) de una carpeta → Photo[] (full 720×1280 + small 270×480) */
      const photosIn = async (dir: string, label: string, outPrefix: string, altWord: string, cutout = false): Promise<Photo[]> => {
        const fl = fs.readdirSync(dir), shots = fl.filter(f => PHOTO.test(f)).sort(), out: Photo[] = [];
        if (cutout) for (const f of fl) if (!PHOTO.test(f) && !SMALL.test(f) && f !== '.gitkeep')
          W('W-05', label, `archivo ignorado: ${f}. Renómbralo a 01, 02, 03… (p. ej. 01.webp); el orden es el de los números`);
        const nums = shots.map(f => f.slice(0, 2)); for (const nn of new Set(nums)) if (nums.filter(x => x === nn).length > 1) E('E-13', label, 'hay dos fotos con el número ' + nn + ' (' + shots.filter(f => f.startsWith(nn)).join(', ') + '): deja solo una');
        for (const [k, f] of shots.entries()) {
          const fp = path.join(dir, f), nn = f.slice(0, 2), at = `${label}/${f}`;
          if (fs.statSync(fp).size > PHOTO_MAX) W('W-04', at, 'pesa más de 8 MB');
          const m = await sharp(fp).metadata(), w = m.width ?? 0, h = m.height ?? 0;
          const rw = (m.orientation ?? 1) >= 5 ? h : w, rh = (m.orientation ?? 1) >= 5 ? w : h;
          if (rw < FULL_W || rh < FULL_W * 16 / 9) { E('E-09', at, `mide ${rw}×${rh}; mínimo 720×1280`); continue; }
          if (!cutout && Math.abs(rw / rh - 9 / 16) > .02) W('W-01', at, `no es 9:16 (${rw}×${rh}): se recorta al centro de interés`);
          const smallSrc = fl.find(x => x.toLowerCase() === `${nn}-s.webp`);
          const full = emit(id, outPrefix + nn, 'webp', cutout ? await lookCutout(fp, FULL_W) : await toWebp(fp, FULL_W), write);
          const small = emit(id, `${outPrefix}${nn}-s`, 'webp', cutout ? await lookCutout(fp, SMALL_W) : smallSrc ? fs.readFileSync(path.join(dir, smallSrc)) : await toWebp(fp, SMALL_W), write);
          out.push({ full, small, ...(cutout && { cutout: true }), alt: `${products[pid].name}, ${c.name}, ${altWord} ${k + 1}` });
        }
        return out;
      };
      const photos = await photosIn(vdir, where, '', 'foto');
      if (!photos.length && !errors.some(x => x.where.startsWith(where + '/'))) E('E-07', where, 'sin fotos: agrega 01.jpg (o .png/.webp)');
      /* fotos de look con fondo blanco (desfile y panel); si no hay, se usan las originales */
      const ldir = path.join(vdir, 'look');
      const looks = fs.existsSync(ldir) ? await photosIn(ldir, where + '/look', 'look-', 'look', true) : [];
      const v: Variant = { id, productId: pid, colorName: c.name, hex: c.hex as HexColor, order: c.order, photos, looks: looks.length ? looks : photos };
      const vv = (await video(vdir, id)) ?? pvideo; if (vv) v.video = vv;
      if (c.soldOut !== undefined && typeof c.soldOut !== 'boolean') E('E-02', where, 'soldOut debe ser true o false');
      if (j.soldOut === true || c.soldOut === true) v.soldOut = true;
      if (c.published !== false) variants.push(v);
    }
  }
  variants.sort((a, b) => a.order - b.order);
  const catalog: Catalog = { products, variants };
  if (!errors.length) for (const m of validateCatalog(catalog)) E('E-02', 'catálogo', m);
  return { errors, warnings, catalog };
}

export const CATALOG_OUT = path.join(ROOT, 'src/generated/catalog.json');
export function writeCatalog(c: Catalog) {
  fs.mkdirSync(path.dirname(CATALOG_OUT), { recursive: true });
  const json = JSON.stringify(c, null, 1);
  if (!fs.existsSync(CATALOG_OUT) || fs.readFileSync(CATALOG_OUT, 'utf8') !== json) fs.writeFileSync(CATALOG_OUT, json);
}
