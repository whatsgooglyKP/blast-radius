const test = require('node:test');
const assert = require('node:assert');
const { createCart, addItem, totals } = require('../src/checkout/cart');

test('totals include tax', () => {
  const cart = addItem(createCart(), { sku: 'MUG', priceCents: 1000, quantity: 2 });
  assert.deepStrictEqual(totals(cart), { subtotalCents: 2000, taxCents: 130, totalCents: 2130 });
});

test('adding the same sku increases quantity', () => {
  const cart = createCart();
  addItem(cart, { sku: 'MUG', priceCents: 1000 });
  addItem(cart, { sku: 'MUG', priceCents: 1000 });
  assert.strictEqual(cart.items[0].quantity, 2);
});
