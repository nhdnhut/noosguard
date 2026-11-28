/* e2e-runner: claims queued runs from NoosGuard, runs the Playwright
   journeys against the public addresses, writes the HTML report, videos and
   screenshots to the shared artifacts volume, removes the run's test data,
   and reports a summary. Everything a run creates is marked with its id. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const NG = (process.env.NG_INTERNAL_URL || 'http://noosguard:8787').replace(/\/$/, '');
const TOKEN = process.env.NG_RUNNER_TOKEN || '';
const ROOT = process.env.ARTIFACTS_DIR || '/artifacts';
if (!TOKEN) throw new Error('NG_RUNNER_TOKEN is required');

const api = async (p, body) => {
  const res = await fetch(`${NG}/api/internal${p}`, {
    method: 'POST',
    headers: { 'x-ng-runner-token': TOKEN, 'content-type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) throw new Error(`${p}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
};

const exec = (cmd, args, env) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => resolve({ code, out: out.slice(-20_000) }));
  });

function summarise(runDir) {
  const file = path.join(runDir, 'results.json');
  if (!fs.existsSync(file)) return null;
  const r = JSON.parse(fs.readFileSync(file, 'utf8'));
  const rel = (p) => (p && p.startsWith(runDir) ? path.relative(runDir, p) : null);
  const tests = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const res = t.results?.[t.results.length - 1] ?? {};
        tests.push({
          title: spec.title,
          status: res.status ?? t.status,
          durationMs: res.duration ?? 0,
          error: res.error?.message ? res.error.message.replace(/\u001b\[[0-9;]*m/g, '').slice(0, 600) : null,
          steps: (res.steps ?? []).map((s) => ({ title: s.title, ok: !s.error, durationMs: s.duration })),
          attachments: (res.attachments ?? []).filter((a) => a.path).map((a) => ({ name: a.name, type: a.contentType, path: rel(a.path) })).filter((a) => a.path),
        });
      }
    }
    for (const s of suite.suites ?? []) walk(s);
  };
  for (const s of r.suites ?? []) walk(s);
  const count = (st) => tests.filter((t) => t.status === st).length;
  return {
    totals: { passed: count('passed'), failed: count('failed') + count('timedOut'), skipped: count('skipped'), durationMs: r.stats?.duration ?? 0 },
    tests,
    report: fs.existsSync(path.join(runDir, 'report', 'index.html')) ? 'report/index.html' : null,
  };
}

async function runOnce(id) {
  const run = id.replace(/[^0-9a-f]/g, '').slice(0, 10);
  const runDir = path.join(ROOT, id);
  fs.mkdirSync(runDir, { recursive: true });
  console.log(`[runner] run ${id} (marker ${run}) starting`);
  const pw = await exec('npx', ['playwright', 'test'], { E2E_RUN: run, E2E_OUT: runDir });
  fs.writeFileSync(path.join(runDir, 'console.txt'), pw.out);
  const cleanup = await exec('node', ['cleanup.mjs'], { E2E_RUN: run });
  fs.writeFileSync(path.join(runDir, 'cleanup.txt'), cleanup.out);
  const summary = summarise(runDir);
  if (!summary) {
    await api(`/tests/${id}/complete`, { status: 'ERROR', error: pw.out.slice(-3000) });
    return;
  }
  summary.cleanup = cleanup.code === 0 ? cleanup.out.trim().split('\n').pop() : `cleanup failed: ${cleanup.out.slice(-500)}`;
  await api(`/tests/${id}/complete`, { status: summary.totals.failed ? 'FAILED' : 'PASSED', summary });
  console.log(`[runner] run ${id}: ${JSON.stringify(summary.totals)}`);
}

// Keep the 30 most recent runs' artifacts.
function prune() {
  if (!fs.existsSync(ROOT)) return;
  const dirs = fs.readdirSync(ROOT).map((d) => ({ d, t: fs.statSync(path.join(ROOT, d)).mtimeMs })).sort((a, b) => b.t - a.t);
  for (const { d } of dirs.slice(30)) fs.rmSync(path.join(ROOT, d), { recursive: true, force: true });
}

for (;;) {
  try {
    const { run } = await api('/tests/claim');
    if (run) {
      await runOnce(run.id);
      prune();
      continue;
    }
  } catch (err) {
    console.error('[runner]', err instanceof Error ? err.message : err);
  }
  await new Promise((r) => setTimeout(r, 30_000));
}
