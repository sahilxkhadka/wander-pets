import test from 'node:test';
import assert from 'node:assert';
import { total } from '../src/cart.js';
test('adds up the cart', () => { assert.equal(total([{ price: 4, quantity: 3 }]), 12); });
