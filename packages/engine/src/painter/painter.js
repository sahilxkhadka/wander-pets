// What all dogs share: the body they are made from, and the hands that paint.
import { Dog } from './dog.js';
import { Fur } from './fur.js';
import { modelOf } from './model.js';
import { lookOf } from './own.js';

export class Painter {
  /** fur: the bytes of fur.wasm, or what WebAssembly.compile() made of them; model: the bytes of dog_skin.skn. */
  static async load(fur, model) {
    return new Painter(await Fur.load(fur), modelOf(model));
  }
  constructor(fur, model) {
    this.fur = fur;
    this.model = model;
  }
  /** Gets a dog ready: one of the five by name, a home-made dog, or either of them as a puppy: { puppy: dog }. There is
   * room for one at a time, the one before cannot be painted any more. options: see Dog. */
  dog(dog, options) {
    return new Dog(this.fur, this.model, lookOf(dog), options);
  }
}
