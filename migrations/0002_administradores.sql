-- Acceso al panel /admin. Las cuentas se crean con `npm run admin`: no hay registro público.

CREATE TABLE administradores (
  id             INTEGER PRIMARY KEY,
  usuario        TEXT NOT NULL UNIQUE CHECK (usuario = lower(usuario) AND length(usuario) BETWEEN 3 AND 30),
  clave          TEXT NOT NULL,                         -- pbkdf2$iteraciones$sal$huella; nunca la contraseña
  creado_en      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
) STRICT;

-- Se guarda la huella SHA-256 del token: quien lea esta tabla no puede usar las sesiones.
CREATE TABLE sesiones (
  token_hash TEXT PRIMARY KEY,
  admin_id   INTEGER NOT NULL REFERENCES administradores(id) ON DELETE CASCADE,
  vence_en   TEXT NOT NULL
) STRICT;
CREATE INDEX sesiones_admin ON sesiones (admin_id);
