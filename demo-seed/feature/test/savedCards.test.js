const test = require('node:test');
const assert = require('node:assert');
const { saveCard, getSavedCard, clearAll } = require('../src/payments/savedCards');

test('saves a tokenized card and returns display details only', () => {
  clearAll();
  const saved = saveCard({ customerId: 'cus_1', paymentMethod: { token: 'tok_visa', brand: 'visa', last4: '4242' } });
  assert.strictEqual(saved.last4, '4242');
  assert.strictEqual(saved.token, undefined);
  assert.ok(getSavedCard('cus_1', saved.id));
});

test('refuses raw card numbers', () => {
  assert.throws(() => saveCard({ customerId: 'cus_1', paymentMethod: { token: 't', number: '4242424242424242' } }));
});
