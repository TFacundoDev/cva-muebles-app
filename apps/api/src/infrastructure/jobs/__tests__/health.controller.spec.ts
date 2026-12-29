import { OpsController } from '../jobs.module.js';

function setup(queryRawImpl: () => Promise<unknown>) {
  const prisma = {
    $queryRaw: vi.fn(queryRawImpl),
  };
  const jobs = {
    backupNow: vi.fn(),
  };
  const res = {
    status: vi.fn(),
  };
  const controller = new OpsController(prisma as never, jobs as never);
  return { controller, prisma, res };
}

describe('OpsController.health', () => {
  it('devuelve status 200 y { status: "ok", database: true } cuando la base responde', async () => {
    const { controller, res } = setup(async () => [{ '?column?': 1 }]);

    const body = await controller.health(res as never);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(body).toEqual({ status: 'ok', database: true });
  });

  it('devuelve status 503 y { status: "degraded", database: false } cuando la base falla', async () => {
    const { controller, res } = setup(async () => {
      throw new Error('connection refused');
    });

    const body = await controller.health(res as never);

    expect(res.status).toHaveBeenCalledWith(503);
    expect(body).toEqual({ status: 'degraded', database: false });
  });
});
