export class ReadScheduler {
  #waiting = [];
  #running = 0;

  constructor(parallelism = 4) {
    this.parallelism = parallelism;
  }

  read(readFrame) {
    return new Promise((resolve, reject) => {
      if (this.#waiting.length >= 20) {
        reject(new Error("The file read queue is full."));
        return;
      }
      this.#waiting.push({ readFrame, resolve, reject });
      this.#start();
    });
  }

  #start() {
    while (this.#running < this.parallelism && this.#waiting.length) {
      const job = this.#waiting.shift();
      this.#running++;
      void this.#run(job);
    }
  }

  async #run(job) {
    try {
      job.resolve(await job.readFrame());
    } catch (error) {
      job.reject(error);
    } finally {
      this.#running--;
      this.#start();
    }
  }
}
