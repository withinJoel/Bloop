import { readFile, writeFile, mkdir, access, appendFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opts = new Map();
for (let i = 0; i < args.length; i += 2) {
  if (!args[i]?.startsWith('--') || args[i + 1] === undefined) throw new Error('Arguments must be --key value pairs.');
  opts.set(args[i].slice(2), args[i + 1]);
}
const id = Number(opts.get('step'));
const commit = opts.get('commit');
if (!Number.isInteger(id) || id < 1 || id > 21 || !commit) throw new Error('Usage: node scripts/approve-step.mjs --step NN --commit <artifact-commit>');
if (process.env.BLOOP_HUMAN_APPROVAL !== 'Joel') throw new Error('Human-only: Joel must run this script directly with BLOOP_HUMAN_APPROVAL=Joel after review.');

const ledgerPath = 'Docs/PROGRESS.json';
const ledger = JSON.parse(await readFile(ledgerPath, 'utf8'));
const entry = ledger.steps.find((item) => item.id === id);
if (!entry || entry.status !== 'READY_FOR_REVIEW') throw new Error('Step must be READY_FOR_REVIEW before approval.');
if (entry.tests.length === 0 || entry.evidence.length === 0 || !entry.actualModel || !entry.actualEffort) throw new Error('Tests, evidence, and declared actual model/effort are required.');
const shaResult = spawnSync('git', ['rev-parse', `${commit}^{commit}`], { encoding: 'utf8' });
if (shaResult.status !== 0) throw new Error('Artifact commit does not resolve to a commit.');
const sha = shaResult.stdout.trim();
if (sha !== spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).stdout.trim()) throw new Error('Approval must reference the reviewed current HEAD artifact commit.');
for (const path of entry.evidence) await access(path);
const now = new Date();
const local = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now).reduce((a, p) => ({ ...a, [p.type]: p.value }), {});
const date = `${local.year}-${local.month}-${local.day}`;
const ist = `${date}T${local.hour}:${local.minute}:${local.second}.${String(now.getUTCMilliseconds()).padStart(3, '0')}+05:30`;
const approvalPath = join('Docs', 'Evidence', String(id).padStart(2, '0'), 'APPROVAL.md');
await mkdir(join('Docs', 'Evidence', String(id).padStart(2, '0')), { recursive: true });
await writeFile(approvalPath, `# Human approval — Step ${String(id).padStart(2, '0')}\n\n- Approved by: Joel (declared by human invocation)\n- Approved at: ${ist} / ${now.toISOString()}\n- Artifact commit: ${sha}\n- Assigned model/effort: ${entry.model} / ${entry.effort}\n- Declared actual model/effort: ${entry.actualModel} / ${entry.actualEffort}\n`, { flag: 'wx' });
entry.status = 'PASS';
entry.artifactCommit = sha;
entry.approvedByHuman = true;
entry.approvalDate = ist;
entry.approvalEvidence = approvalPath;
await writeFile(ledgerPath, `${JSON.stringify(ledger, null, 2)}\n`);
const logPath = join('Docs', 'WORKLOG', `${date}.md`);
await appendFile(logPath, `- ${ist} | ${now.toISOString()} | Step ${String(id).padStart(2, '0')} | APPROVAL | Joel | Human approval recorded for ${sha}.\n`, 'utf8');
process.stdout.write(`Approved Step ${String(id).padStart(2, '0')}; commit ${sha}; see ${approvalPath}.\n`);
