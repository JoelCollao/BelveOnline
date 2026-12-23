import type { Catalog } from '../core/domain/types';
/** Catálogo mínimo para tests de core (sin depender de content/) */
const ph = (n: string) => ({ full: `/m/${n}.webp`, small: `/m/${n}-s.webp`, alt: n });
export const cat: Catalog = {
  products: {
    halter: { id: 'halter', name: 'Vestido Halter', category: 'Vestidos', tagline: 't', description: 'd', price: { amount: 14900, currency: 'PEN' }, sizes: ['S', 'M', 'L', 'XL'], defaultSize: 'M', pieces: 'Una pieza', features: ['a'] },
    bordado: { id: 'bordado', name: 'Conjunto Bordado', category: 'Conjuntos de pantalón', tagline: 't', description: 'd', price: { amount: 17900, currency: 'PEN' }, sizes: ['S', 'M'], defaultSize: 'M', pieces: 'Dos piezas', features: ['b'] },
  },
  variants: [
    { id: 'halter-burdeos', productId: 'halter', colorName: 'Burdeos', hex: '#5b1a2b', order: 10, photos: [ph('a'), ph('b')], looks: [ph('la')] },
    { id: 'bordado-beige', productId: 'bordado', colorName: 'Beige', hex: '#a08467', order: 20, photos: [ph('c')], looks: [ph('c')], video: { mp4: '/m/v.mp4', poster: '/m/p.webp' } },
    { id: 'halter-oliva', productId: 'halter', colorName: 'Oliva', hex: '#4f5428', order: 30, photos: [ph('d')], looks: [ph('d')] },
  ],
};
