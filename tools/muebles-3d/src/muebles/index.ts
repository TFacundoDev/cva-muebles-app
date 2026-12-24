import type { Mueble } from '../modelo.js';
import { bajoMesada } from './bajo-mesada.js';

/** Todos los muebles que se arman. Cada uno nuevo se suma acá y los tests lo revisan solos. */
export const MUEBLES: Record<string, () => Mueble> = {
  'bajo-mesada': bajoMesada,
};
