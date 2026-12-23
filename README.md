# Belvé — Desfile y perchero (Opción B: fotos reales)

Tienda en React 18 + TypeScript + Vite según **`../SDD-Belve-React-v1.2.md`** (versión 2.0, §19).
Paridad visual con `reference/opcionB/index.html` verificada con Playwright (≤ 0,1 % de píxeles en 13 estados × 3 tamaños).
La versión anterior, con modelos dibujadas en SVG, está archivada en `../belve-opcionA/`.

## Subir fotos (lo más común)
```
content/products/<producto>/            p. ej. halter
   product.json                         nombre, precio, tallas, "features" (características del modal del perchero)
   video.mp4 + poster.jpg               reel del producto: SOLO las prendas con video aparecen en el perchero
   <color>/                             p. ej. burdeos  →  look "halter-burdeos"
      color.json                        nombre del color, hex de la muestra, order (posición)
      01.jpg  02.jpg  03.jpg            fotos ORIGINALES → perchero, detalle y bolsa
      look/01.jpg  look/02.jpg          fotos de LOOK con fondo blanco → desfile y panel
                                        (si look/ está vacía se usan las originales)
                                        el fondo blanco se vuelve transparente solo
                                        → la persona queda sobre el fondo de la página
```
- Fotos verticales **9:16**, mínimo **720×1280** (JPG, PNG o WebP; sirven las del celular).
- Guarda y ejecuta `npm run dev` (o deja `npm run content -- --watch` abierto): los tamaños WebP y el catálogo se generan solos.
- Plantillas para copiar: `content/_plantilla/producto/` y `content/_plantilla/producto/color/`. Guía: `content/_plantilla/LEEME.md`.

## Comandos
| Comando | Qué hace |
|---|---|
| `npm install` | Instala dependencias |
| `npm run dev` | Valida `content/`, genera fotos y catálogo y abre la app en http://localhost:5173 |
| `npm run content -- --watch` | Regenera al guardar cambios en `content/` |
| `npm run build` | Contenido → tipos → build → chequeo de keyframes → prerender de `/prenda/:color` + `sitemap.xml` |
| `npm run preview` | Sirve `dist/` en http://localhost:4173 |
| `npm test` | Vitest: dominio, reducers, pipeline de contenido, behaviors |
| `npm run admin` | Crea la cuenta del panel `/admin` en D1 o le cambia la contraseña (`-- --local` para la base local) |
| `npm run lint` | ESLint, incluidas las reglas de límites entre capas (SDD §2.4) |
| `npm run e2e:baseline` | Captura la línea base visual desde `reference/opcionB/index.baseline.html` |
| `npm run e2e` | Regresión visual contra esa línea base + flujos E2E 1–16 (requiere `npm run build`) |

## Dónde tocar cada cosa
| Quiero… | Archivo |
|---|---|
| Fotos, colores, productos, video | `content/products/…` (arriba) |
| Colores de la interfaz, curvas, medidas | `src/styles/tokens.css` |
| Nombre, correo, textos de marca, modo demo | `src/app/brand.ts` |
| Una sección de la página | `src/components/<Sección>/` (`.tsx` + `.module.css`) |
| Reglas de negocio | `src/core/` (sin React ni DOM) |
| Animaciones imperativas (vuelo, FLIP, arrastre…) | `src/behaviors/` |

Si cambias el aspecto a propósito, vuelve a capturar la línea base y apruébala (checklist del SDD §14).

## Arquitectura (SDD §2)
`core/` (TS puro) ← `behaviors/` (DOM vanilla) ← `adapters/` (React, storage, catálogo) ← `components/`.
`app/bootstrap.ts` crea el store, carga el catálogo y conecta la persistencia antes de montar React.

## Despliegue (D-3: Netlify o Cloudflare Pages)
Build `npm run build`, carpeta `dist`. Define `SITE_URL` (p. ej. `https://belve.pe`) para URLs absolutas en canonical, OG y sitemap.
`public/_headers` (CSP y caché) y `public/_redirects` (fallback SPA) funcionan en ambos.

## Panel de administración
`/admin` pide usuario y contraseña y muestra los pedidos de la base D1 `belve-pedidos`. La primera cuenta se crea con `npm run admin`; quien se registra en `/admin` no entra hasta que un administrador lo aprueba en «Usuarios».
Desde el panel se registran pagos, se actualiza el seguimiento, se ve el resumen de ventas y se exporta a Excel. La sesión dura 12 horas.
Para probarlo en local: `npm run admin -- --local` (una vez) y `npm run local`, que abre la tienda con su API en http://localhost:8787. `npm run dev` (puerto 5173) usa esa misma API si `npm run local` está abierto en otra terminal.
Para publicar: `npx wrangler d1 migrations apply belve-pedidos --remote`, `npm run build` y `npx wrangler deploy`.

## Pendiente
- Auditoría con axe y Lighthouse; observabilidad (ErrorBoundary + Sentry/App Insights).
- Precios, composición, correo y dominio reales (hoy son de ejemplo).
