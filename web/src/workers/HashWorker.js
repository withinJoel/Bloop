import { createHashTask } from "./FileHash.js";
const run = createHashTask();
self.onmessage = async ({ data }) => {
  try {
    const result = await run(data);
    self.postMessage({ result }, result instanceof ArrayBuffer ? [result] : []);
  } catch {
    self.postMessage({ error: "Could not read or hash the file." });
  }
};
