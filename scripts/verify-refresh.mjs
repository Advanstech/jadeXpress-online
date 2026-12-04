/**
 * Behavioural checks for the refresh-token path in BOTH web clients, running
 * their real `src/lib/api.ts` (transpiled in memory, no test-runner dependency)
 * against a mocked fetch/localStorage.
 *
 *   node enter_/scripts/verify-refresh.mjs
 *
 * Covered per client: 401 → one rotation → replay succeeds, concurrent 401s
 * share that rotation, a rejected refresh ends the session (tokens cleared +
 * `jx:session-ended`), and an outage/5xx during refresh keeps the session.
 * Storefront only: a token another tab already rotated is adopted, not
 * re-presented (the API reads the second presentation as theft).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const here = path.dirname(fileURLToPath(import.meta.url));

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: !!condition });
  console.log(`${condition ? 'ok' : 'FAIL'}  ${name}${condition ? '' : ` — ${detail}`}`);
}

function storage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => void map.clear(),
    dump: () => Object.fromEntries(map),
  };
}

/** Loads a client's api.ts into a sandbox with the given fetch behaviour. */
function loadClient(file, { fetchImpl, store, events }) {
  const source = readFileSync(file, 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const moduleObject = { exports: {} };
  const sandbox = {
    module: moduleObject,
    exports: moduleObject.exports,
    require: (id) => {
      if (id === './roles') return { ACTIVE_STORE_STORAGE_KEY: 'jx_active_store_id_v2' };
      throw new Error(`unexpected require: ${id}`);
    },
    process: { env: { NEXT_PUBLIC_API_URL: 'http://test/api/v1', NODE_ENV: 'test' } },
    console: { log() {}, warn() {}, error() {} },
    localStorage: store,
    navigator: {}, // no Web Locks in the harness: exercises the fallback path
    window: { dispatchEvent: (e) => void events.push(e.type) },
    fetch: fetchImpl,
    AbortSignal,
    Event,
    setTimeout,
    clearTimeout,
  };
  vm.createContext(sandbox);
  vm.runInContext(js, sandbox);
  return sandbox.module.exports;
}

const envelope = (data) => ({ success: true, data, timestamp: new Date().toISOString() });
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * @param kind 'pos' (web) or 'shop' (enter_)
 * @param refreshBehaviour 'ok' | 'reject' | 'http500' | 'offline'
 */
function scenario(kind, refreshBehaviour, { delayRefresh = false } = {}) {
  const store = storage(
    kind === 'pos'
      ? { jx_token: 'A1', jx_refresh: 'R1', jx_active_user: '{"id":"u1"}' }
      : { jx_access_token: 'A1', jx_refresh_token: 'R1', jx_auth_type: 'customer' },
  );
  const events = [];
  const calls = { refresh: 0, data: 0 };

  const fetchImpl = async (url, options = {}) => {
    if (url.endsWith('/auth/refresh')) {
      calls.refresh++;
      if (delayRefresh) await new Promise((r) => setTimeout(r, 25));
      if (refreshBehaviour === 'offline') throw new TypeError('fetch failed');
      if (refreshBehaviour === 'reject') return json({ message: 'Invalid or expired refresh token' }, 401);
      if (refreshBehaviour === 'http500') return json({ message: 'boom' }, 500);
      const body = JSON.parse(options.body);
      if (body.refreshToken !== 'R1') return json({ message: 'stale token presented twice' }, 401);
      return json(envelope({ accessToken: 'A2', refreshToken: 'R2', expiresIn: '15m' }));
    }
    calls.data++;
    const auth = options.headers?.Authorization ?? options.headers?.authorization;
    if (auth !== 'Bearer A2') return json({ message: 'Unauthorized' }, 401);
    return json(envelope({ ok: true }));
  };

  const file = path.join(here, kind === 'pos' ? '../../web/src/lib/api.ts' : '../src/lib/api.ts');
  const api = loadClient(file, { fetchImpl, store, events });
  const request = () => (kind === 'pos' ? api.apiFetch('/dashboard/kpis') : api.apiRequest('GET', 'storefront/auth/me'));
  const tokens = () =>
    kind === 'pos'
      ? { access: store.getItem('jx_token'), refresh: store.getItem('jx_refresh') }
      : { access: store.getItem('jx_access_token'), refresh: store.getItem('jx_refresh_token') };

  return { api, request, calls, store, events, tokens };
}

for (const kind of ['pos', 'shop']) {
  const label = kind === 'pos' ? 'web (POS)' : 'enter_ (storefront)';

  {
    const s = scenario(kind, 'ok');
    const res = await s.request();
    check(`${label}: expired access token rotates and replays`, res.ok === true && s.calls.refresh === 1,
      JSON.stringify({ res, calls: s.calls }));
    const t = s.tokens();
    check(`${label}: both new tokens are stored`, t.access === 'A2' && t.refresh === 'R2', JSON.stringify(t));
  }

  {
    const s = scenario(kind, 'ok', { delayRefresh: true });
    const settled = await Promise.allSettled([s.request(), s.request(), s.request()]);
    check(`${label}: three concurrent 401s share one rotation`,
      s.calls.refresh === 1 && settled.every((r) => r.status === 'fulfilled'),
      JSON.stringify({ calls: s.calls, settled: settled.map((r) => r.status) }));
  }

  {
    const s = scenario(kind, 'reject');
    await s.request().catch(() => {});
    const t = s.tokens();
    check(`${label}: a rejected refresh clears the session`,
      t.access === null && t.refresh === null && s.events.includes('jx:session-ended'),
      JSON.stringify({ t, events: s.events }));
  }

  for (const behaviour of ['offline', 'http500']) {
    const s = scenario(kind, behaviour);
    await s.request().catch(() => {});
    const t = s.tokens();
    check(`${label}: a ${behaviour} refresh keeps the session`,
      t.access === 'A1' && t.refresh === 'R1' && !s.events.includes('jx:session-ended'),
      JSON.stringify({ t, events: s.events }));
  }
}

// Storefront only: another tab rotated while this one was waiting.
{
  const store = storage({ jx_access_token: 'A2', jx_refresh_token: 'R2', jx_auth_type: 'customer' });
  let fetched = 0;
  const api = loadClient(path.join(here, '../src/lib/api.ts'), {
    fetchImpl: async () => { fetched++; return json(envelope({})); },
    store,
    events: [],
  });
  const res = await api.refreshSession('R1', 'customer');
  check('enter_: an already-rotated token is adopted, not re-presented',
    res === null && fetched === 0, JSON.stringify({ res, fetched }));
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
