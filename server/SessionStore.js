import { Redis } from "@upstash/redis";
import { Denial, digest, requireAccess } from "./Auth.js";

// Same synchronous transition for both adapters. A conflict re-runs it on a fresh
// snapshot. Callbacks must have no side effects outside their working copy.
const clock = `
local t=redis.call('TIME')
local now=t[1]*1000+math.floor(t[2]/1000)
`;
const READ =
  clock +
  `
return {now,redis.call('HGET',KEYS[1],'body') or ''}
`;
const COMMIT =
  clock +
  `
local rev=redis.call('HGET',KEYS[1],'version') or ''
if rev~=ARGV[1] or now>=tonumber(ARGV[2]) then return 0 end
if ARGV[3]=='keep' then redis.call('PEXPIRE',KEYS[1],tonumber(ARGV[5])-now)
elseif ARGV[3]=='' then redis.call('DEL',KEYS[1])
else
 redis.call('HSET',KEYS[1],'version',ARGV[3],'body',ARGV[4])
 redis.call('PEXPIRE',KEYS[1],tonumber(ARGV[5])-now)
end
return 1
`;
const COUNT = `
local n=redis.call('INCR',KEYS[1])
if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1]) end
return n
`;
export class RedisStore {
  constructor(url, token) {
    try {
      const endpoint = new URL(url);
      requireAccess(
        endpoint.protocol === "https:" &&
          !endpoint.username &&
          !endpoint.password &&
          endpoint.pathname === "/" &&
          !endpoint.search &&
          !endpoint.hash &&
          typeof token === "string" &&
          token.trim(),
        503,
      );
      this.client = new Redis({
        url: endpoint.origin,
        token,
        retry: false,
        automaticDeserialization: false,
        enableAutoPipelining: false,
        signal: () => AbortSignal.timeout(4000),
      });
    } catch {
      // URL and SDK exceptions can include the supplied configuration.
      throw new Denial(503);
    }
  }
  async health() {
    requireAccess((await this.client.ping()) === "PONG", 503);
  }
  async limit(key, max, ms = 60000) {
    const count = await this.client.eval(
      COUNT,
      ["bloop:limit:" + digest("rate", key)],
      [ms],
    );
    requireAccess(
      Number.isSafeInteger(Number(count)) && Number(count) > 0,
      503,
    );
    requireAccess(Number(count) <= max, 429);
  }
  async change(id, transition) {
    const keys = ["bloop:v1:" + id];
    for (let attempt = 0; attempt < 16; attempt++) {
      const [time, body] = await this.client.eval(READ, keys, []);
      const now = Number(time);
      const state = body ? JSON.parse(body) : {};
      const before = state.version ?? "";
      const result = transition(state, now);
      const next = (state.version ?? 0) + 1;
      const deadline = state.until;
      const validUntil = Math.min(
        deadline,
        state.guard ?? Infinity,
        now + 4000,
      );
      delete state.guard;
      const unchanged = body && JSON.stringify(state) === body;
      const version = state.stopped ? "" : unchanged ? "keep" : next;
      state.version = next;
      const committed = await this.client.eval(COMMIT, keys, [
        before,
        validUntil,
        version,
        version === next ? JSON.stringify(state) : "",
        deadline,
      ]);
      if (Number(committed) === 1) return result;
    }
    throw new Denial(503);
  }
}

export class LocalStore {
  constructor(now = Date.now) {
    this.now = now;
    this.records = new Map();
  }
  async health() {
    return true;
  }
  get(key) {
    if (!this.sweep)
      this.sweep = setInterval(() => {
        for (const [index, value] of this.records)
          if (value.until <= this.now()) this.records.delete(index);
        if (!this.records.size) {
          clearInterval(this.sweep);
          this.sweep = null;
        }
      }, 15000).unref();
    const now = this.now();
    if (this.records.size >= 2048) {
      for (const [id, record] of this.records)
        if (record.until <= now) this.records.delete(id);
      requireAccess(this.records.size < 2048 || this.records.has(key), 503);
    }
    const value = this.records.get(key);
    if (value?.until > now) return structuredClone(value);
    this.records.delete(key);
    return {};
  }
  async limit(key, max, ms = 60000) {
    const index = digest("rate", key);
    const entry = this.get(index);
    entry.until ??= this.now() + ms;
    entry.count = (entry.count ?? 0) + 1;
    this.records.set(index, entry);
    requireAccess(entry.count <= max, 429);
  }
  async change(id, transition) {
    const state = this.get(id);
    const result = transition(state, this.now());
    delete state.guard;
    if (state.stopped) this.records.delete(id);
    else this.records.set(id, state);
    return result;
  }
}
