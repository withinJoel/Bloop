import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '..');
const gate = join(root, 'scripts', 'check-step.mjs');
const logger = join(root, 'scripts', 'log-step.mjs');
const baseSteps = [{ id: 1, model: 'GPT-6 Luna', effort: 'Low', status: 'PENDING', approvedByHuman: false, requiredEvidence: [] }, { id: 2, model: 'GPT-6.2 Sol', effort: 'Medium', status: 'PENDING', approvedByHuman: false, requiredEvidence: [] }];

async function fixture(steps = baseSteps) {
  const cwd = await mkdtemp(join(tmpdir(), 'bloop-gate-'));
  await mkdir(join(cwd, 'Docs'), { recursive: true });
  await writeFile(join(cwd, 'Docs', 'PROGRESS.json'), JSON.stringify({ schemaVersion: 2, steps }));
  const git = (args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
  for (const args of [['init', '-b', 'main'], ['config', 'user.email', 'test@example.invalid'], ['config', 'user.name', 'Fixture'], ['commit', '--allow-empty', '-m', 'fixture'], ['branch', 'origin/main']]) {
    const result = git(args);
    if (result.status !== 0) throw new Error(result.stderr);
  }
  return { cwd, git };
}

async function gateRun(cwd, step, model, effort) {
  return spawnSync(process.execPath, [gate, '--step', String(step), '--model', model, '--effort', effort], { cwd, encoding: 'utf8' });
}

test('gate accepts active Step 01 with assigned model and effort', async (t) => {
  const f = await fixture(); t.after(() => rm(f.cwd, { recursive: true, force: true }));
  const result = await gateRun(f.cwd, 1, 'GPT-6 Luna', 'Low');
  assert.equal(result.status, 0, result.stderr);
});

test('gate rejects wrong model and wrong effort', async (t) => {
  const f = await fixture(); t.after(() => rm(f.cwd, { recursive: true, force: true }));
  const wrongModel = await gateRun(f.cwd, 1, 'GPT-6.2 Sol', 'Low');
  const wrongEffort = await gateRun(f.cwd, 1, 'GPT-6 Luna', 'Medium');
  assert.notEqual(wrongModel.status, 0);
  assert.notEqual(wrongEffort.status, 0);
});

test('gate rejects Step 02 while Step 01 is pending', async (t) => {
  const f = await fixture(); t.after(() => rm(f.cwd, { recursive: true, force: true }));
  const result = await gateRun(f.cwd, 2, 'GPT-6.2 Sol', 'Medium');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Step 01 is pending human approval/);
});

test('gate rejects missing evidence, absent approval, and invalid artifact commit', async (t) => {
  for (const mutate of [
    (step) => { step.requiredEvidence = ['missing-report.md']; },
    (step) => { step.status = 'PASS'; step.artifactCommit = 'HEAD'; step.approvalEvidence = 'APPROVAL.md'; },
    (step) => { step.status = 'PASS'; step.approvedByHuman = true; step.artifactCommit = 'not-a-commit'; step.approvalEvidence = 'APPROVAL.md'; },
  ]) {
    const steps = structuredClone(baseSteps); mutate(steps[0]);
    const f = await fixture(steps); t.after(() => rm(f.cwd, { recursive: true, force: true }));
    const result = await gateRun(f.cwd, 1, 'GPT-6 Luna', 'Low');
    assert.notEqual(result.status, 0);
  }
});

test('logger writes sanitized actual timestamps and rejects malformed arguments', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'bloop-log-')); t.after(() => rm(cwd, { recursive: true, force: true }));
  const env = { ...process.env, BLOOP_RUN_ID: 'test-run', BLOOP_MODEL: 'GPT-6 Luna', BLOOP_EFFORT: 'Low' };
  const result = spawnSync(process.execPath, [logger, '--step', '01', '--event', 'ACTION', '--message', 'token=secret-value changed governance'], { cwd, env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const log = await readFile(join(cwd, 'Docs', 'WORKLOG', new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()) + '.md'), 'utf8');
  assert.match(log, /\+05:30/);
  assert.match(log, /Z \| Step 01 \| ACTION/);
  assert.doesNotMatch(log, /secret-value/);
  assert.match(log, /\[REDACTED\]/);
  const bad = spawnSync(process.execPath, [logger, '--step', '01', '--event', 'NOPE', '--message', 'x'], { cwd, env, encoding: 'utf8' });
  assert.notEqual(bad.status, 0);
});

test('approval script is human-only and does not auto-approve', async (t) => {
  const cwd = await mkdtemp(join(tmpdir(), 'bloop-approve-')); t.after(() => rm(cwd, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [join(root, 'scripts', 'approve-step.mjs'), '--step', '01', '--commit', 'HEAD'], { cwd, encoding: 'utf8' });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Human-only/);
});
