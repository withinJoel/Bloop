// Keeps the screen on until the signal aborts. Browsers drop the lock when the
// page is hidden, so it is requested again when the page comes back.
export function keepScreenAwake(
  signal,
  {
    wakeLock = globalThis.navigator?.wakeLock,
    page = globalThis.document,
  } = {},
) {
  if (!wakeLock || signal.aborted) return;
  let lock;
  let pending = false;
  async function acquire() {
    if (pending || signal.aborted || page.visibilityState !== "visible") return;
    if (lock && !lock.released) return;
    pending = true;
    try {
      lock = await wakeLock.request("screen");
      // The session may have ended while the browser was answering.
      if (signal.aborted) await lock.release();
    } catch {
      // Refused, for example on low battery. The session carries on without it.
    } finally {
      pending = false;
    }
  }
  page.addEventListener("visibilitychange", acquire, { signal });
  signal.addEventListener(
    "abort",
    () => void lock?.release().catch(() => {}),
    { once: true },
  );
  void acquire();
}
