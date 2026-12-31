import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodPipe } from '../zod.pipe.js';

const querySchema = z.object({
  page: z.coerce.number().int().default(1),
  q: z.string().trim().optional(),
});

/** Runs the pipe expecting a rejection and returns the error response body. */
function rejectionBody(schema: z.ZodType, value: unknown) {
  try {
    new ZodPipe(schema).transform(value);
  } catch (error) {
    if (error instanceof BadRequestException) return error.getResponse();
    throw error;
  }
  throw new Error('expected the pipe to reject the value');
}

describe('ZodPipe', () => {
  it('devuelve el valor ya convertido por el esquema', () => {
    expect(new ZodPipe(querySchema).transform({ page: '3', q: '  mesa ', extra: true })).toEqual({
      page: 3,
      q: 'mesa',
    });
  });

  it('trata un cuerpo ausente como objeto vacío y completa los valores por defecto', () => {
    expect(new ZodPipe(querySchema).transform(undefined)).toEqual({ page: 1 });
  });

  it('responde 400 indicando cada campo con su mensaje', () => {
    const schema = z.object({ name: z.string('Poné un nombre'), price: z.number('Poné un precio') });

    expect(rejectionBody(schema, {})).toEqual({
      message: 'Revisá los datos enviados',
      details: ['name: Poné un nombre', 'price: Poné un precio'],
    });
  });

  it('une con puntos la ruta de un campo anidado', () => {
    const schema = z.object({ photos: z.array(z.object({ key: z.string('Falta la foto') })) });

    expect(rejectionBody(schema, { photos: [{}] })).toMatchObject({ details: ['photos.0.key: Falta la foto'] });
  });

  it('no agrega prefijo a un error del valor completo', () => {
    expect(rejectionBody(z.string('Se esperaba un texto'), 5)).toMatchObject({ details: ['Se esperaba un texto'] });
  });
});
