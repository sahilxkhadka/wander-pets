import { discount } from './discount.js';

/** What the customer pays for everything in the cart. */
export function total(items, code) {
  const sum = items.reduce((all, item) => all + item.price, 0);
  return sum - discount(sum, code);
}
