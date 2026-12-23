-- Registro y seguimiento de pedidos de BELVÉ (Cloudflare D1).
-- Importes en céntimos (S/ 129.90 = 12990) y fechas en UTC ISO 8601.

-- Una fila por clienta, identificada por su DNI.
CREATE TABLE clientes (
  id             INTEGER PRIMARY KEY,
  dni            TEXT NOT NULL UNIQUE CHECK (length(dni) = 8 AND dni NOT GLOB '*[^0-9]*'),
  nombre         TEXT NOT NULL,
  celular        TEXT NOT NULL CHECK (length(celular) = 9 AND celular NOT GLOB '*[^0-9]*'),
  creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
) STRICT;

-- Una fila por compra. nombre y celular son los que se escribieron en ese pedido:
-- no cambian aunque la clienta actualice sus datos en una compra posterior.
CREATE TABLE pedidos (
  id                 INTEGER PRIMARY KEY,
  numero             TEXT NOT NULL UNIQUE,              -- BLV-AAMMDD-XXXXXX
  codigo_control     TEXT NOT NULL,
  cliente_id         INTEGER NOT NULL REFERENCES clientes(id) ON DELETE RESTRICT,
  categoria          TEXT,                              -- significado por definir con BELVÉ
  fecha_compra       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  nombre             TEXT NOT NULL,
  celular            TEXT NOT NULL,
  entrega            TEXT NOT NULL CHECK (entrega IN ('domicilio', 'shalom')),
  departamento       TEXT NOT NULL,
  provincia          TEXT NOT NULL,
  distrito           TEXT NOT NULL,
  direccion          TEXT,
  agencia_shalom     TEXT,
  indicaciones       TEXT NOT NULL DEFAULT '',
  subtotal           INTEGER NOT NULL CHECK (subtotal >= 0),
  costo_envio        INTEGER NOT NULL CHECK (costo_envio >= 0),
  total              INTEGER NOT NULL CHECK (total = subtotal + costo_envio),
  metodo_pago        TEXT NOT NULL CHECK (metodo_pago IN ('yape', 'plin')),   -- el elegido en el formulario
  estado_pedido      TEXT NOT NULL DEFAULT 'por_preparar' CHECK (estado_pedido IN
                       ('por_preparar', 'en_preparacion', 'listo_para_enviar', 'enviado', 'entregado', 'cancelado')),
  fecha_preparacion  TEXT,
  fecha_envio        TEXT,
  empresa_transporte TEXT,
  numero_seguimiento TEXT,
  fecha_entrega      TEXT,
  observaciones      TEXT NOT NULL DEFAULT '',          -- internas, no las ve la clienta
  actualizado_en     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  CHECK ((entrega = 'domicilio' AND direccion IS NOT NULL AND agencia_shalom IS NULL)
      OR (entrega = 'shalom' AND agencia_shalom IS NOT NULL AND direccion IS NULL))
) STRICT;
CREATE INDEX pedidos_cliente ON pedidos (cliente_id);
CREATE INDEX pedidos_fecha   ON pedidos (fecha_compra);
CREATE INDEX pedidos_estado  ON pedidos (estado_pedido, fecha_compra);

-- Prendas del pedido, con el nombre y el precio del momento de la compra.
CREATE TABLE pedido_items (
  id              INTEGER PRIMARY KEY,
  pedido_id       INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE CASCADE,
  sku             TEXT NOT NULL,
  prenda          TEXT NOT NULL,
  color           TEXT NOT NULL,
  talla           TEXT NOT NULL,
  cantidad        INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario INTEGER NOT NULL CHECK (precio_unitario >= 0),
  UNIQUE (pedido_id, sku, talla)
) STRICT;

-- Pagos confirmados: varios por pedido cuando paga en partes.
-- RESTRICT: un pedido con dinero recibido no se borra, se cancela.
CREATE TABLE pagos (
  id            INTEGER PRIMARY KEY,
  pedido_id     INTEGER NOT NULL REFERENCES pedidos(id) ON DELETE RESTRICT,
  monto         INTEGER NOT NULL CHECK (monto > 0),
  metodo        TEXT NOT NULL CHECK (metodo IN ('yape', 'plin')),
  confirmado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
) STRICT;
CREATE INDEX pagos_pedido ON pagos (pedido_id);

-- Una fila por pedido con todas las columnas del requerimiento (panel y exportación a Excel).
-- Estado de pago, monto pagado y saldo salen de los pagos: no se escriben a mano.
CREATE VIEW vista_pedidos AS
WITH base AS (
  SELECT p.*, c.dni,
    (SELECT COALESCE(SUM(i.cantidad), 0) FROM pedido_items i WHERE i.pedido_id = p.id) AS cantidad_prendas,
    (SELECT COALESCE(SUM(g.monto), 0)    FROM pagos g        WHERE g.pedido_id = p.id) AS monto_pagado,
    (SELECT MAX(g.confirmado_en)         FROM pagos g        WHERE g.pedido_id = p.id) AS fecha_confirmacion_pago
  FROM pedidos p JOIN clientes c ON c.id = p.cliente_id
)
SELECT *,
  MAX(total - monto_pagado, 0) AS saldo_pendiente,
  CASE WHEN monto_pagado >= total THEN 'pagado' WHEN monto_pagado > 0 THEN 'pago_parcial' ELSE 'pendiente' END AS estado_pago
FROM base;

-- RESUMEN DE VENTAS: una sola fila. Los cancelados cuentan como registrados,
-- pero no suman en pagos pendientes, ventas ni saldos. El dinero recibido incluye todo pago confirmado.
CREATE VIEW resumen_ventas AS
SELECT
  COUNT(*) AS pedidos_registrados,
  COUNT(*) FILTER (WHERE activo AND estado_pago = 'pagado')       AS pedidos_pagados,
  COUNT(*) FILTER (WHERE activo AND estado_pago = 'pendiente')    AS pedidos_pendientes_pago,
  COUNT(*) FILTER (WHERE activo AND estado_pago = 'pago_parcial') AS pedidos_pago_parcial,
  COUNT(*) FILTER (WHERE estado_pedido IN ('por_preparar', 'en_preparacion', 'listo_para_enviar')) AS pedidos_por_enviar,
  COUNT(*) FILTER (WHERE estado_pedido = 'enviado')   AS pedidos_enviados,
  COUNT(*) FILTER (WHERE estado_pedido = 'entregado') AS pedidos_entregados,
  COUNT(*) FILTER (WHERE NOT activo)                  AS pedidos_cancelados,
  COALESCE(SUM(total) FILTER (WHERE activo), 0)           AS total_ventas,
  COALESCE(SUM(monto_pagado), 0)                          AS total_recibido,
  COALESCE(SUM(saldo_pendiente) FILTER (WHERE activo), 0) AS total_saldo_pendiente
FROM (SELECT *, estado_pedido <> 'cancelado' AS activo FROM vista_pedidos);
