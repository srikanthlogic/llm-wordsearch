// @vitest-environment node
import fs from 'fs';
import os from 'os';
import path from 'path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import vercelHandler from '../../api/admin/corpus/index';
import netlifyHandler from '../../netlify/functions/corpus.mts';
import { createApp } from '../../server/index';
import { resetRateLimit } from '../../services/adminCorpusService';

// #189 (split from #166): admin-publish MOUNT wiring on all three surfaces.
// The shared handler is unit-tested in test/services/adminCorpusService.test.ts;
// this file pins that each thin adapter forwards env correctly — and that the
// modules LOAD in a Node-like runtime. The #156 production 500 was a
// module-load crash in the Vercel Edge mount's import chain, invisible to
// handler-level tests; merely importing the adapters here is part of the guard.

const TOKEN = 'mount-test-admin-token';
const ENV_KEYS = ['ADMIN_TOKEN', 'GITHUB_TOKEN', 'GITHUB_REPO', 'GITHUB_BRANCH', 'WORDKEY_CORPUS_DIR', 'WORDKEY_VERSION'];
const savedEnv: Record<string, string | undefined> = {};

function setEnv(key: string, value: string | undefined) {
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
}

function validDomainBody(domain = 'payments') {
  return {
    domain,
    title: 'Payments Domain',
    blurb: 'Blurb.',
    locale: 'en',
    provenance: 'owner-authored',
    entries: [
      { term: 'interchange', gloss: 'G1.', context: 'C1.', usage: 'U1.', related: [] },
      { term: 'mandate', gloss: 'G2.', context: 'C2.', usage: 'U2.', related: [] },
      { term: 'settlement', gloss: 'G3.', context: 'C3.', usage: 'U3.', related: [] },
      { term: 'chargeback', gloss: 'G4.', context: 'C4.', usage: 'U4.', related: [] },
    ],
  };
}

function post(body: unknown, token: string | null = TOKEN) {
  return new Request('https://wordkey.test/api/admin/corpus', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

function get(token: string | null = TOKEN) {
  // #167 security-f6: the enabled/backend probe now requires the token
  // (the OwnerGate always sends it); sending it here keeps the mount
  // assertions about env forwarding, not auth.
  return new Request('https://wordkey.test/api/admin/corpus', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

let corpusDir: string;

beforeEach(() => {
  for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
  for (const k of ENV_KEYS) setEnv(k, undefined);
  resetRateLimit();
  corpusDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wordkey-mounts-'));
});

afterEach(() => {
  for (const k of ENV_KEYS) setEnv(k, savedEnv[k]);
  vi.unstubAllGlobals();
  fs.rmSync(corpusDir, { recursive: true, force: true });
});

describe('Vercel Edge mount (api/admin/corpus)', () => {
  it('loads and fails closed (404, not 500) with no env configured — #156 guard', async () => {
    expect((await vercelHandler(get())).status).toBe(404);
    expect((await vercelHandler(post(validDomainBody()))).status).toBe(404);
  });

  it('stays closed with only ADMIN_TOKEN set (no git backend on Edge)', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    expect((await vercelHandler(get())).status).toBe(404);
  });

  it('reports the github backend when token + git env are forwarded', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    setEnv('GITHUB_TOKEN', 'gh-token');
    setEnv('GITHUB_REPO', 'owner/repo');
    const res = await vercelHandler(get());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled: true, backend: 'github' });
  });

  it('401s a wrong token and 400s an invalid payload with the right token', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    setEnv('GITHUB_TOKEN', 'gh-token');
    setEnv('GITHUB_REPO', 'owner/repo');
    expect((await vercelHandler(post(validDomainBody(), 'wrong-token'))).status).toBe(401);
    expect((await vercelHandler(post({ nope: true }))).status).toBe(400);
  });

  it('publishes via the GitHub Contents API with env forwarded to the handler', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    setEnv('GITHUB_TOKEN', 'gh-token');
    setEnv('GITHUB_REPO', 'owner/repo');
    setEnv('GITHUB_BRANCH', 'corpus-branch');
    const fetchMock = vi.fn(async (url: string | URL, init?: Parameters<typeof fetch>[1]) => {
      if (!init?.method || init.method === 'GET') return new Response('not found', { status: 404 });
      return Response.json({ commit: { sha: 'abc' } }, { status: 201 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await vercelHandler(post(validDomainBody()));
    expect(res.status).toBe(200);
    expect((await res.json()).backend).toBe('github');
    const putCall = fetchMock.mock.calls.find(([, init]) => (init as Parameters<typeof fetch>[1])?.method === 'PUT');
    expect(String(putCall?.[0])).toContain('repos/owner/repo/contents/corpus/payments.json');
    expect(JSON.parse(String((putCall?.[1] as Parameters<typeof fetch>[1]).body)).branch).toBe('corpus-branch');
  });
});

describe('Netlify mount (netlify/functions/corpus.mts)', () => {
  it('fails closed (404) when ADMIN_TOKEN is unset', async () => {
    setEnv('WORDKEY_CORPUS_DIR', corpusDir);
    expect((await netlifyHandler(get())).status).toBe(404);
    expect((await netlifyHandler(post(validDomainBody()))).status).toBe(404);
  });

  it('publishes to the local corpus dir from WORDKEY_CORPUS_DIR', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    setEnv('WORDKEY_CORPUS_DIR', corpusDir);
    const res = await netlifyHandler(post(validDomainBody('settlement')));
    // domain slug drives the filename; 'settlement' body keeps domain field in sync
    expect(res.status).toBe(200);
    expect((await res.json()).backend).toBe('local');
    const written = JSON.parse(fs.readFileSync(path.join(corpusDir, 'settlement.json'), 'utf8'));
    expect(written.domain).toBe('settlement');
  });

  it('401s a wrong token before any write', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    setEnv('WORDKEY_CORPUS_DIR', corpusDir);
    expect((await netlifyHandler(post(validDomainBody(), 'nope'))).status).toBe(401);
    expect(fs.readdirSync(corpusDir)).toEqual([]);
  });
});

describe('Hono self-host mount (server/index.ts)', () => {
  function app() {
    return createApp({ staticDir: corpusDir, corpusDir, version: '1.0.0' });
  }

  it('fails closed (404) on the mounted route when ADMIN_TOKEN is unset', async () => {
    const res = await app().request('/api/admin/corpus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify(validDomainBody()),
    });
    expect(res.status).toBe(404);
  });

  it('writes to the mounted corpus dir with the right token (local backend)', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    const res = await app().request('/api/admin/corpus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify(validDomainBody()),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).backend).toBe('local');
    expect(fs.existsSync(path.join(corpusDir, 'payments.json'))).toBe(true);
  });

  it('forwards git env so the github backend wins over local', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    setEnv('GITHUB_TOKEN', 'gh-token');
    setEnv('GITHUB_REPO', 'owner/repo');
    const res = await app().request('/api/admin/corpus', {
      headers: { Authorization: `Bearer ${TOKEN}` },
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ enabled: true, backend: 'github' });
  });

  it('401s the enabled/backend probe without a token (#167 security-f6)', async () => {
    setEnv('ADMIN_TOKEN', TOKEN);
    setEnv('GITHUB_TOKEN', 'gh-token');
    setEnv('GITHUB_REPO', 'owner/repo');
    const res = await app().request('/api/admin/corpus');
    expect(res.status).toBe(401);
    expect(await res.json()).not.toHaveProperty('backend');
  });
});
