import type { Mueble } from '../modelo.js';
import { bajoMesada } from './bajo-mesada.js';

/** Registry mapping furniture identifiers to their builder functions. */
export const MUEBLES: Record<string, () => Mueble> = {
  'bajo-mesada': bajoMesada,
};
