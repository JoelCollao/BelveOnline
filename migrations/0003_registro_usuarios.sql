-- Registro desde /admin: la cuenta nueva queda pendiente y no ve nada hasta que un administrador la aprueba.
ALTER TABLE administradores ADD COLUMN estado TEXT NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'pendiente'));
