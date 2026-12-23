/* Worker de belveonline: solo atiende /api/*; el resto lo sirven los archivos de dist/ (wrangler.jsonc). */
import type { Catalog } from '../src/core/domain/types';
import catalog from '../src/generated/catalog.json';
import { adminApi } from './admin';
import { postPedido, type Env } from './pedidos';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname.startsWith('/api/admin/')) return adminApi(req, env);
    if (pathname === '/api/pedidos') return postPedido(req, env, catalog as unknown as Catalog);
    return Response.json({ ok: false, error: 'ruta' }, { status: 404 });
  },
};
