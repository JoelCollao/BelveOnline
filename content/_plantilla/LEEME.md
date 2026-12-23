# Cómo agregar fotos

```
content/products/<producto>/            ← p. ej. halter
   product.json                         nombre, precio, tallas…
   video.mp4 + poster.jpg               opcional: video "Ver en movimiento" para todos sus colores
   <color>/                             ← p. ej. burdeos  (id del look: halter-burdeos)
      color.json                        nombre del color, hex de la muestra, order
      01.jpg  02.jpg  03.jpg            fotos ORIGINALES: perchero, detalle y bolsa
      look/01.jpg  look/02.jpg          fotos de LOOK con fondo blanco: desfile y panel del look
```

- Fotos verticales **9:16**, mínimo **720×1280** (JPG, PNG o WebP; se aceptan las del celular).
  Si no son 9:16 se recortan al centro de interés y aparece un aviso.
- Si `look/` está vacía, el desfile y el panel usan las fotos originales.
- Fotos de `look/`: el fondo blanco se vuelve transparente solo, para que la persona quede sobre el fondo de la página
  (también sirven PNG ya recortados). No hace falta que sean 9:16: se encajan enteras, apoyadas abajo.
- **Perchero**: solo cuelgan las prendas que tienen `video.mp4` (+ `poster.jpg`). Al abrirlas se ve la foto y luego el video,
  con las características de `"features"` en `product.json`.
- No repitas números: `01.jpg` y `01.png` en la misma carpeta da error.
- `npm run content` (o `npm run dev`) genera solo los dos tamaños WebP y actualiza la página.
- Producto nuevo: copia `_plantilla/producto` a `products/<id>`; color nuevo: copia `color/` dentro del producto.
- Ocultar sin borrar: `"published": false` en `product.json` o `color.json`.

## Categorías, precios y agotados

- `"category"` en `product.json` debe ser **una** de estas (si no, `npm run content` da error E-14):
  `Enterizos` · `Vestidos` · `Conjuntos de short` · `Conjuntos de pantalón`.
- `"price"`: precio **actual**. `"compareAt"`: precio **anterior** (opcional). Si `compareAt` es mayor que `price`,
  se muestra tachado junto al actual y el % de descuento.
  ```json
  "price": 129, "compareAt": 179
  ```
- Agotado: `"soldOut": true` en `product.json` (todos los colores) o en `color.json` (solo ese color).
  La prenda sigue en el catálogo con la etiqueta roja **AGOTADO** y no se puede añadir a la bolsa.
