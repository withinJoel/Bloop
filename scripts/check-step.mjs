import { readFile, access } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const opts = new Map();
for (let i = 0; i < args.length; i += 2) {
  if (!args[i]?.startsWith('--') || args[i + 1] === undefined) throw new Error('Arguments must be --key value pairs.');
  opts.set(args[i].slice(2), args[i + 1]);
}
const stepNo = Number(opts.get('step'));
const model = opts.get('model');
const effort = opts.get('effort');
const fail = (message) => { console.error(`BLOCKED: ${message}`); process.exitCode = 1; };
if (!Number.isInteger(stepNo) || stepNo < 1 || stepNo > 21) { fail('unknown step ID'); process.exit(); }

const ledger = JSON.parse(await readFile('Docs/PROGRESS.json', 'utf8'));
const step = ledger.steps.find((item) => item.id === stepNo);
if (!step) { fail('requested step is missing from the ledger'); process.exit(); }
if (step.model !== model || step.effort !== effort) { fail(`declared model/effort mismatch; assigned ${step.model} / ${step.effort}`); process.exit(); }
if (step.status === 'PASS' && !step.blockers?.length) { fail('step already passed; do not repeat it'); process.exit(); }
for (let priorId = 1; priorId < stepNo; priorId++) {
  const prior = ledger.steps.find((item) => item.id === priorId);
  if (prior?.status !== 'PASS' || prior.approvedByHuman !== true || !prior.artifactCommit || !prior.approvalEvidence) {
    fail(`Step ${String(priorId).padStart(2, '0')} is pending human approval`); process.exit();
  }
  const exists = spawnSync('git', ['cat-file', '-e', `${prior.artifactCommit}^{commit}`], { encoding: 'utf8' });
  if (exists.status !== 0) { fail(`Step ${String(priorId).padStart(2, '0')} artifact commit is missing`); process.exit(); }
  const remote = spawnSync('git', ['merge-base', '--is-ancestor', prior.artifactCommit, 'origin/main']);
  if (remote.status !== 0) { fail(`Step ${String(priorId).padStart(2, '0')} approval is not pushed to origin/main`); process.exit(); }
}
if (stepNo > 1 && step.status === 'PENDING') { fail('step status is PENDING; activate it through the authorized workflow'); process.exit(); }
for (const path of step.requiredEvidence ?? []) {
  try { await access(path); } catch { fail(`required evidence is missing: ${path}`); process.exit(); }
}
process.stdout.write(`PASS: Step ${String(stepNo).padStart(2, '0')} prerequisites, assignment, and ledger gate are satisfied.\n`);
