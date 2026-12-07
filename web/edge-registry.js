const MANIFEST = new URL('./edge-registry/manifest.json', import.meta.url);
const REGISTRY = 'https://registry.wasmer.io/graphql';
const CDN = /^https:\/\/cdn\.wasmer\.io\/webcimages\/([0-9a-f]{64})\.webc$/;
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

export async function loadRegistryFixtures() {
  const manifest = await fetch(MANIFEST, { cache: 'no-cache' }).then((response) => response.json());
  const fixtures = {};
  for (const [file, entry] of Object.entries(manifest.fixtures)) {
    const text = await fetch(new URL(file, MANIFEST)).then((response) => response.text());
    if (hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))) !== entry.sha256) throw new Error(`registry fixture ${file} does not match its pinned digest`);
    fixtures[entry.package] = text;
  }
  return fixtures;
}

export function answerRegistryFromFixtures(fixtures, webcByHash) {
  const realFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (input, init) => {
    const url = String(typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url ?? input);
    if (url === REGISTRY) {
      const body = init?.body ?? (input instanceof Request ? await input.clone().text() : '');
      const name = String(body).match(/getPackage\(name: \\?"([^"\\]+)/)?.[1];
      if (name && fixtures[name]) return new Response(fixtures[name], { status: 200, headers: { 'content-type': 'application/json' } });
    }
    const hash = url.match(CDN)?.[1];
    if (hash && webcByHash[hash]) return new Response(webcByHash[hash], { status: 200, headers: { 'content-type': 'application/octet-stream' } });
    return realFetch(input, init);
  };
}
