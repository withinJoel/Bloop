export class HashClient {
  #worker = new Worker(new URL("../workers/HashWorker.js", import.meta.url), {
    type: "module",
  });
  #pending;
  #source;
  constructor() {
    this.#worker.onmessage = ({ data }) => {
      const pending = this.#pending;
      this.#pending = null;
      if (data.error) pending?.reject(new Error(data.error));
      else pending?.resolve(data.result);
    };
    this.#worker.onerror = () => this.close();
    this.#worker.onmessageerror = () => this.close();
  }
  run(message) {
    return new Promise((resolve, reject) => {
      if (!this.#worker || this.#pending)
        throw new Error("File worker unavailable.");
      this.#pending = { resolve, reject };
      if (message.type === "read" && message.file) {
        if (this.#source === message.file)
          message = { ...message, file: undefined };
        else this.#source = message.file;
      }
      this.#worker.postMessage(message, message.buffer ? [message.buffer] : []);
    });
  }
  close() {
    this.#worker?.terminate();
    this.#worker = null;
    this.#source = null;
    this.#pending?.reject(new Error("File worker stopped."));
    this.#pending = null;
  }
}
