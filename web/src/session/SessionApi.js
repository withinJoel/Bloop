const startedAt = Date.now();
const startedTick = performance.now();
let elapsed = 0;

// Wall time covers device sleep on browsers where the monotonic clock pauses.
export function sessionClock() {
  elapsed = Math.max(
    elapsed,
    Date.now() - startedAt,
    performance.now() - startedTick,
  );
  return elapsed;
}

export function operationId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export async function sessionRequest(
  action,
  payload,
  token,
  { signal, keepalive = false } = {},
) {
  const response = await fetch(`/api/${action}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(payload),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
      : AbortSignal.timeout(8000),
    cache: "no-store",
    credentials: "same-origin",
    redirect: "error",
    keepalive,
  });
  if (!response.ok) {
    throw Object.assign(new Error("Session request unavailable"), {
      status: response.status,
    });
  }
  return response.json();
}
