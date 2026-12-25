// Shares the work out among the cores of this computer: every hand is a thread that does one job after the other.
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

export class Crew {
  #hands = [];
  #free = [];
  #jobs = [];

  /** How many jobs can be done at the same time. */
  many = availableParallelism();

  /**
   * Has something done as soon as a hand is free. Jobs that were asked for first come first.
   * @param {(job: any) => any} what a function that a module here exports, see hand.js
   * @param {object} job what it needs: only plain things, they go to another thread
   * @returns {Promise<any>} what comes of it
   */
  do(what, job) {
    return new Promise((ok, no) => {
      this.#jobs.push({ name: what.name, job, ok, no });
      this.#next();
    });
  }

  #next() {
    while (this.#jobs.length) {
      if (!this.#free.length && this.#hands.length < this.many) this.#hire();
      const hand = this.#free.pop();
      if (!hand) return;
      const { name, job, ok, no } = this.#jobs.shift();
      hand.once('message', (result) => {
        hand.off('error', no);
        this.#free.push(hand);
        ok(result);
        this.#next();
      });
      hand.once('error', no);
      hand.postMessage({ name, job });
    }
  }
  #hire() {
    const hand = new Worker(new URL('./hand.js', import.meta.url));
    this.#hands.push(hand);
    this.#free.push(hand);
  }

  /** Everybody goes home. */
  dismiss() {
    return Promise.all(this.#hands.map((hand) => hand.terminate()));
  }
}
