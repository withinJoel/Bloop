import { createExchange } from "./HybridKeys.js";

const exchange = createExchange();
self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await exchange(data));
  } catch {
    self.postMessage({ error: true });
  }
};
