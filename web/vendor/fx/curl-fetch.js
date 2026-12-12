const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function httpsProxyFromProcess() {
  const env = globalThis.process?.env;
  if (!env) return null;
  const value = env.HTTPS_PROXY || env.https_proxy || "";
  return value.length > 0 ? value : null;
}

export function routesThroughCurl(url, httpsProxy, runCurl) {
  if (typeof runCurl !== "function") return false;
  const target = new URL(String(url));
  if (target.protocol !== "https:") return false;
  if (loopbackHosts.has(target.hostname)) return false;
  return typeof httpsProxy === "string" && httpsProxy.length > 0;
}

export async function curlFetch(url, init, httpsProxy, runCurl) {
  const headers = new Headers(init.headers ?? {});
  const args = ["-sS", "-i", "--proxy", String(httpsProxy), "-X", String(init.method ?? "GET").toUpperCase(), "--data-binary", "@-"];
  for (const [name, value] of headers) args.push("-H", `${name}: ${value}`);
  args.push(String(url));
  const body = init.body === undefined || init.body === null
    ? new Uint8Array()
    : typeof init.body === "string" || init.body instanceof Uint8Array ? init.body : String(init.body);
  const { code, stdout, stderr } = await runCurl(args, body);
  if (code !== 0) throw new Error(`curl exited ${code}: ${stderr.trim()}`);
  const raw = stdout instanceof Uint8Array ? stdout : new Uint8Array(stdout);
  const split = findHeadEnd(raw);
  if (split < 0) throw new Error("curl returned no HTTP head");
  const head = new TextDecoder("latin1").decode(raw.subarray(0, split)).split("\r\n");
  const status = Number(head[0].split(" ")[1]);
  const responseHeaders = new Headers();
  for (const line of head.slice(1)) {
    const colon = line.indexOf(":");
    if (colon > 0) responseHeaders.append(line.slice(0, colon).trim(), line.slice(colon + 1).trim());
  }
  return new Response(raw.subarray(split + 4), { status, headers: responseHeaders });
}

function findHeadEnd(bytes) {
  for (let index = 0; index + 3 < bytes.length; index += 1) {
    if (bytes[index] === 13 && bytes[index + 1] === 10 && bytes[index + 2] === 13 && bytes[index + 3] === 10) return index;
  }
  return -1;
}

export function hostFetchForEnvironment(fetch, httpsProxy, runCurl) {
  return (input, init) => {
    const url = typeof input === "string" || input instanceof URL ? String(input) : input.url;
    if (routesThroughCurl(url, httpsProxy, runCurl)) {
      return curlFetch(url, { ...init, headers: init?.headers ?? (input?.headers ?? undefined) }, httpsProxy, runCurl);
    }
    return fetch(input, init);
  };
}
