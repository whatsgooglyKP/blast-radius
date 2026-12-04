// Payments: charge a customer for a cart total.
// The processor is injected so tests never touch a real gateway.

const MAX_CHARGE_CENTS = 1_000_000; // $10,000 safety cap

function validateAmount(amountCents) {
  if (!Number.isInteger(amountCents) || amountCents <= 0) {
    throw new Error('amountCents must be a positive integer');
  }
  if (amountCents > MAX_CHARGE_CENTS) {
    throw new Error('amount exceeds the per-charge safety cap');
  }
}

async function charge({ processor, customerId, amountCents, currency = 'USD', paymentMethod }) {
  validateAmount(amountCents);
  if (!customerId) throw new Error('customerId is required');
  if (!paymentMethod || !paymentMethod.token) throw new Error('paymentMethod.token is required');

  const result = await processor.createCharge({
    customerId,
    amountCents,
    currency,
    source: paymentMethod.token,
    idempotencyKey: `${customerId}-${amountCents}-${Date.now()}`,
  });

  return { chargeId: result.id, status: result.status, amountCents, currency };
}

module.exports = { charge, validateAmount, MAX_CHARGE_CENTS };
