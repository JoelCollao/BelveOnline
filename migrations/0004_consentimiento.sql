-- Versión del aviso de privacidad que la clienta aceptó al confirmar (Ley 29733).
ALTER TABLE pedidos ADD COLUMN privacidad TEXT NOT NULL DEFAULT '';
