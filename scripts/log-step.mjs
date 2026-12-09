import { appendFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const allowedEvents = new Set(['START', 'ACTION', 'TEST', 'DOC', 'BLOCKER', 'END', 'APPROVAL']);
const args = process.argv.slice(2);
const options = new Map();
for (let i = 0; i < args.length; i += 2) {
  if (!args[i]?.startsWith('--') || args[i + 1] === undefined) {
    throw new Error('Usage: node scripts/log-step.mjs --step NN --event EVENT --message "summary"');
  }
  options.set(args[i].slice(2), args[i + 1]);
}

const step = options.get('step');
const event = options.get('event');
const message = options.get('message');
if (!/^\d{1,2}$/.test(step ?? '') || Number(step) < 1 || Number(step) > 21) throw new Error('Step must be 01 through 21.');
if (!allowedEvents.has(event)) throw new Error(`Event must be one of: ${[...allowedEvents].join(', ')}`);
if (!message?.trim()) throw new Error('Message is required.');

const now = new Date();
const local = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
}).formatToParts(now).reduce((parts, part) => ({ ...parts, [part.type]: part.value }), {});
const ist = `${local.year}-${local.month}-${local.day}T${local.hour}:${local.minute}:${local.second}.${String(now.getUTCMilliseconds()).padStart(3, '0')}+05:30`;
const utc = now.toISOString();
const runId = process.env.BLOOP_RUN_ID || randomUUID();
const model = (process.env.BLOOP_MODEL || 'GPT-6 Luna').replace(/[\r\n|]/g, ' ');
const effort = (process.env.BLOOP_EFFORT || 'Low').replace(/[\r\n|]/g, ' ');
const sanitized = message.replace(/[\r\n|]/g, ' ').replace(/\b(?:password|token|secret|credential)\s*[:=]\s*\S+/gi, '[REDACTED]').trim();
const day = `${local.year}-${local.month}-${local.day}`;
const file = join('Docs', 'WORKLOG', `${day}.md`);
await mkdir(join('Docs', 'WORKLOG'), { recursive: true });
const header = `## ${day} — Step ${String(Number(step)).padStart(2, '0')} / run ${runId}\n`;
const entry = `- ${ist} | ${utc} | Step ${String(Number(step)).padStart(2, '0')} | ${event} | ${model} / ${effort} | ${sanitized}\n`;
await appendFile(file, `${header}${entry}`, { encoding: 'utf8', flag: 'a' });
process.stdout.write(JSON.stringify({ runId, ist, utc, file, event }) + '\n');
