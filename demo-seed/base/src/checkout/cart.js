// Checkout: a minimal in-memory cart with tax and totals.

const TAX_RATE = 0.065; // Florida state sales tax

function createCart() {
  return { items: [] };
}

function addItem(cart, { sku, priceCents, quantity = 1 }) {
  if (!sku) throw new Error('sku is required');
  if (!Number.isInteger(priceCents) || priceCents < 0) throw new Error('priceCents must be a non-negative integer');
  const existing = cart.items.find((i) => i.sku === sku);
  if (existing) existing.quantity += quantity;
  else cart.items.push({ sku, priceCents, quantity });
  return cart;
}

function totals(cart) {
  const subtotalCents = cart.items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
  const taxCents = Math.round(subtotalCents * TAX_RATE);
  return { subtotalCents, taxCents, totalCents: subtotalCents + taxCents };
}

module.exports = { createCart, addItem, totals, TAX_RATE };
