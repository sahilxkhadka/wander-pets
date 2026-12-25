// The side of the page: asks a worker for pictures of a dog. While one is being painted only the newest wish waits, and
// those that have time.

export class Easel {
  #worker;
  #count = 0;
  #now = null; // what is being painted
  #next = null; // and what comes then
  #later = []; // and what comes when there is nothing else to do

  /** worker: one that runs serve(), see serve.js. */
  constructor(worker) {
    this.#worker = worker;
    worker.onmessage = ({ data: { id, picture, error } }) => {
      const job = this.#now;
      if (job?.id !== id) return;
      this.#now = null;
      if (error) job.no(Error(error));
      else job.ok(picture);
      this.#go();
    };
    worker.onerror = (event) => {
      event.preventDefault?.();
      const why = Error(event.message || 'The painter did not start.');
      for (const job of this.#clear()) job.no(why);
    };
  }

  /** Paints a picture, see Stills.paint() for the wish. Gives null if a newer wish has taken its place; that cannot happen
   * to one that has time. */
  paint(wish, { hasTime = false } = {}) {
    return new Promise((ok, no) => {
      const job = { id: ++this.#count, wish, ok, no };
      if (hasTime) {
        this.#later.push(job);
      } else {
        this.#next?.ok(null);
        this.#next = job;
      }
      this.#go();
    });
  }
  #go() {
    if (this.#now) return;
    const job = this.#next ?? this.#later.shift();
    if (!job) return;
    if (job === this.#next) this.#next = null;
    this.#now = job;
    this.#worker.postMessage({ id: job.id, wish: job.wish });
  }

  remove() {
    this.#worker.terminate();
    for (const job of this.#clear()) job.ok(null);
  }
  /** Forgets all wishes, and gives them. */
  #clear() {
    const all = [this.#now, this.#next, ...this.#later].filter(Boolean);
    this.#now = this.#next = null;
    this.#later = [];
    return all;
  }
}
