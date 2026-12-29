// Runs the compiled API on the disposable test database while Playwright needs it.
import { startTestApi } from '../../api/test/support/test-api.mjs';

const api = await startTestApi({ port: 3001, webUrl: 'http://127.0.0.1:3100' });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await api.stop();
    process.exit(0);
  });
}
