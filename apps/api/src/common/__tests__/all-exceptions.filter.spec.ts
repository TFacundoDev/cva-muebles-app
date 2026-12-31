import {
  type ArgumentsHost,
  BadRequestException,
  HttpException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { MockInstance } from 'vitest';
import { AllExceptionsFilter } from '../all-exceptions.filter.js';

function handle(exception: unknown) {
  const res = { status: vi.fn(), json: vi.fn() };
  res.status.mockReturnValue(res);
  const host = { switchToHttp: () => ({ getResponse: () => res }) } as unknown as ArgumentsHost;
  new AllExceptionsFilter().catch(exception, host);
  return { status: res.status.mock.calls[0]?.[0], body: res.json.mock.calls[0]?.[0] };
}

describe('AllExceptionsFilter', () => {
  let logError: MockInstance;

  beforeEach(() => {
    logError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    logError.mockRestore();
  });

  it.each([
    ['un texto', new HttpException('No se puede', 418), 418, { statusCode: 418, message: 'No se puede' }],
    [
      'un objeto',
      new NotFoundException('El mueble no existe'),
      404,
      { statusCode: 404, message: 'El mueble no existe' },
    ],
    [
      'varios mensajes',
      new BadRequestException(['Falta el nombre', 'Falta el precio']),
      400,
      { statusCode: 400, message: 'Falta el nombre. Falta el precio' },
    ],
    [
      'detalles',
      new BadRequestException({ message: 'Revisá los datos', details: ['name: requerido'] }),
      400,
      { statusCode: 400, message: 'Revisá los datos', details: ['name: requerido'] },
    ],
  ])('responde un error HTTP con %s', (_, exception, status, body) => {
    expect(handle(exception)).toEqual({ status, body });
  });

  it('usa un mensaje amable cuando hay demasiados intentos', () => {
    expect(handle(new HttpException('ThrottlerException: Too Many Requests', 429))).toEqual({
      status: 429,
      body: { statusCode: 429, message: 'Demasiados intentos seguidos. Esperá un minuto y probá de nuevo' },
    });
  });

  it.each([
    ['P2002', 409, 'Ya existe un registro con ese valor'],
    ['P2003', 409, 'No se puede completar: hay datos relacionados'],
    ['P2025', 404, 'No se encontró el registro'],
  ])('traduce el error de base de datos %s', (code, status, message) => {
    const exception = Object.assign(new Error('detalle interno'), { code });

    expect(handle(exception)).toEqual({ status, body: { statusCode: status, message } });
  });

  it.each([
    ['un error cualquiera', new Error('clave secreta en la conexión')],
    ['un código de base desconocido', Object.assign(new Error('clave secreta en la conexión'), { code: 'P9999' })],
    ['un texto suelto', 'clave secreta en la conexión'],
    ['un valor nulo', null],
  ])('responde 500 sin filtrar el mensaje original ante %s', (_, exception) => {
    expect(handle(exception)).toEqual({
      status: 500,
      body: { statusCode: 500, message: 'Ocurrió un error inesperado' },
    });
    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('registra la traza del error inesperado', () => {
    const exception = new Error('se cayó');

    handle(exception);

    expect(logError).toHaveBeenCalledWith(exception.stack);
  });

  it('registra también los errores HTTP 500', () => {
    handle(new InternalServerErrorException('falló'));

    expect(logError).toHaveBeenCalledTimes(1);
  });

  it('no registra los errores del cliente', () => {
    handle(new NotFoundException('no está'));
    handle(Object.assign(new Error('duplicado'), { code: 'P2002' }));

    expect(logError).not.toHaveBeenCalled();
  });
});
