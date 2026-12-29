import { Logger } from '@nestjs/common';
import { BACKUP_TABLES, unpackBackup } from '../../backup/backup.js';
import { JobsService, OpsController } from '../jobs.module.js';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-15T06:00:00.123Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const newKey = 'backups/cva-2026-11-15T06-00-00-123Z.json.gz';

function setup(options: { runJobs?: boolean; backupsEnabled?: boolean; existing?: string[] } = {}) {
  const tableCount = Object.keys(BACKUP_TABLES).length;
  const delegate = { findMany: vi.fn() };
  const prisma = {
    ...Object.fromEntries(Object.keys(BACKUP_TABLES).map((name) => [name[0].toLowerCase() + name.slice(1), delegate])),
    product: { ...delegate, count: vi.fn().mockResolvedValue(3) },
    $transaction: vi.fn().mockResolvedValue(Array.from({ length: tableCount }, () => [{ id: '1' }])),
  };
  const files = [...(options.existing ?? [])];
  const backups = {
    enabled: options.backupsEnabled ?? true,
    write: vi.fn(async (key: string, _data: Buffer, _contentType: string) => void files.push(key)),
    list: vi.fn(async () => [...files]),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  const config = { env: { RUN_JOBS: options.runJobs ?? true } };
  const service = new JobsService(prisma as never, backups as never, config as never);
  const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  return { service, prisma, backups, log, warn, error };
}

describe('JobsService: tareas programadas', () => {
  it('con RUN_JOBS apagado no consulta la base ni hace backups', async () => {
    const { service, prisma, backups } = setup({ runJobs: false });
    await service.keepDatabaseAwake();
    await service.weeklyBackup();
    expect(prisma.product.count).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(backups.write).not.toHaveBeenCalled();
  });

  it('con RUN_JOBS prendido hace ping a la base', async () => {
    const { service, prisma, log } = setup();
    await service.keepDatabaseAwake();
    expect(prisma.product.count).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith('Ping a la base: 3 productos');
  });

  it('si el ping falla lo anota sin propagar el error', async () => {
    const { service, prisma, error } = setup();
    prisma.product.count.mockRejectedValue(new Error('base pausada'));
    await expect(service.keepDatabaseAwake()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith('Falló el ping a la base: base pausada');
  });

  it('con RUN_JOBS prendido guarda el backup semanal', async () => {
    const { service, backups } = setup();
    await service.weeklyBackup();
    expect(backups.write).toHaveBeenCalledWith(newKey, expect.any(Buffer), 'application/gzip');
  });

  it('si el backup semanal falla lo anota sin propagar el error', async () => {
    const { service, backups, error } = setup();
    backups.write.mockRejectedValue(new Error('sin red'));
    await expect(service.weeklyBackup()).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith('Falló el backup: sin red');
  });
});

describe('JobsService: backup', () => {
  it('sin almacenamiento de backups avisa y no exporta nada', async () => {
    const { service, prisma, backups, warn } = setup({ backupsEnabled: false });
    await expect(service.backupNow()).resolves.toBeNull();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(backups.write).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('R2_BACKUP_BUCKET'));
  });

  it('funciona a pedido aunque RUN_JOBS esté apagado y guarda un archivo restaurable', async () => {
    const { service, backups } = setup({ runJobs: false });
    await expect(service.backupNow()).resolves.toBe(newKey);
    const { dump, missing } = await unpackBackup(backups.write.mock.calls[0][1]);
    expect(missing).toEqual([]);
    expect(dump.tables.products).toEqual([{ id: '1' }]);
  });

  it('conserva solo los 8 backups más recientes', async () => {
    const day = (n: number) => `backups/cva-2026-10-${String(n).padStart(2, '0')}.json.gz`;
    // Unsorted on purpose: pruning must go by date, not by listing order.
    const { service, backups } = setup({ existing: [9, 2, 5, 1, 8, 3, 7, 4, 6].map(day) });
    await service.backupNow();
    expect(backups.remove.mock.calls).toEqual([[day(1)], [day(2)]]);
  });

  it('con 8 o menos no borra ninguno', async () => {
    const { service, backups } = setup({ existing: ['backups/a', 'backups/b'] });
    await service.backupNow();
    expect(backups.remove).not.toHaveBeenCalled();
  });

  it('a pedido, un fallo sí llega a quien lo pidió', async () => {
    const { service, backups } = setup();
    backups.write.mockRejectedValue(new Error('sin red'));
    await expect(service.backupNow()).rejects.toThrow('sin red');
  });
});

describe('OpsController.backup', () => {
  it.each([newKey, null])('devuelve el resultado del backup manual (%s)', async (file) => {
    const jobs = { backupNow: vi.fn().mockResolvedValue(file) };
    const controller = new OpsController({} as never, jobs as never);
    await expect(controller.backup()).resolves.toEqual({ file });
  });
});
