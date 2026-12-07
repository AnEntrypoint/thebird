import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from './shims/fs.js';

export const serverRoot = (port) => `/.thebird/http/${port}`;

export const hasServer = (port) => existsSync(`${serverRoot(port)}/in`);

export async function requestServer(port, { method = 'GET', path = '/', headers = {}, body = '' } = {}, timeoutMs = 15000) {
  const root = serverRoot(port);
  if (!hasServer(port)) throw new Error(`nothing is listening on port ${port}`);
  mkdirSync(`${root}/out`, { recursive: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  writeFileSync(`${root}/in/${id}.json`, JSON.stringify({ id, method, url: path, headers, body }));
  const out = `${root}/out/${id}.json`;
  const deadline = Date.now() + timeoutMs;
  while (!existsSync(out)) {
    if (Date.now() > deadline) throw new Error(`the server on port ${port} did not answer within ${timeoutMs / 1000} s`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return JSON.parse(readFileSync(out, 'utf8'));
}

export const serveMailbox = (port, handler) => {
  const root = serverRoot(port);
  mkdirSync(`${root}/in`, { recursive: true });
  mkdirSync(`${root}/out`, { recursive: true });
  return setInterval(() => {
    for (const name of readdirSync(`${root}/in`)) {
      const request = JSON.parse(readFileSync(`${root}/in/${name}`, 'utf8'));
      writeFileSync(`${root}/out/${request.id}.json`, JSON.stringify(handler(request)));
      unlinkSync(`${root}/in/${name}`);
    }
  }, 20);
};
