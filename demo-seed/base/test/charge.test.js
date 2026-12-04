const test = require('node:test');
const assert = require('node:assert');
const { charge, MAX_CHARGE_CENTS } = require('../src/payments/charge');

const processor = { async createCharge() { return { id: 'ch_test', status: 'succeeded' }; } };

test('charges a valid amount', async () => {
  const r = await charge({ processor, customerId: 'cus_1', amountCents: 500, paymentMethod: { token: 'tok_visa' } });
  assert.strictEqual(r.status, 'succeeded');
});

test('rejects amounts over the safety cap', async () => {
  await assert.rejects(() => charge({ processor, customerId: 'cus_1', amountCents: MAX_CHARGE_CENTS + 1, paymentMethod: { token: 't' } }));
});
