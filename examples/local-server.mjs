import { once } from 'node:events';
import { practiceHost } from '../bitpont-practice.mjs';

// Each run gets its own port and in-memory database.
export async function withLocalServer(run) {
  const { server, close } = practiceHost();
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/v1`;
    async function post(path, body) {
      const response = await fetch(base + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
        redirect: 'error'
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (result.practice !== true) throw new Error('Expected a practice response.');
      return result.data;
    }
    return await run(post);
  } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve));
    close();
  }
}
