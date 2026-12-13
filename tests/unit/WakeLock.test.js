import assert from "node:assert/strict";
import test from "node:test";
import { keepScreenAwake } from "../../web/src/session/WakeLock.js";

const tick = () => new Promise((resolve) => setImmediate(resolve));

test("the screen stays awake until the session ends", async () => {
  const locks = [];
  const wakeLock = {
    async request() {
      const lock = {
        released: false,
        async release() {
          this.released = true;
        },
      };
      locks.push(lock);
      return lock;
    },
  };
  const page = new EventTarget();
  const show = async (visibilityState) => {
    page.visibilityState = visibilityState;
    page.dispatchEvent(new Event("visibilitychange"));
    await tick();
  };
  page.visibilityState = "visible";
  const session = new AbortController();
  keepScreenAwake(session.signal, { wakeLock, page });
  await tick();
  assert.equal(locks.length, 1);

  // The browser drops the lock when the page is hidden.
  locks[0].released = true;
  await show("hidden");
  assert.equal(locks.length, 1);
  await show("visible");
  assert.equal(locks.length, 2);

  session.abort();
  await tick();
  assert.equal(locks[1].released, true);
  await show("visible");
  assert.equal(locks.length, 2);
});
