// PAY-142: let customers save a card at checkout for faster repeat purchases.
// Only the processor token and display details are stored; never the raw card number.

const store = new Map(); // customerId -> array of saved cards (demo in-memory store)

function saveCard({ customerId, paymentMethod }) {
  if (!customerId) throw new Error('customerId is required');
  if (!paymentMethod || !paymentMethod.token) throw new Error('paymentMethod.token is required');
  if (paymentMethod.number) throw new Error('raw card numbers must never be sent to this service');

  const card = {
    id: `card_${store.size + 1}_${Date.now()}`,
    token: paymentMethod.token,
    brand: paymentMethod.brand || 'unknown',
    last4: paymentMethod.last4 || '0000',
  };
  const cards = store.get(customerId) || [];
  cards.push(card);
  store.set(customerId, cards);
  return { id: card.id, brand: card.brand, last4: card.last4 };
}

function getSavedCard(customerId, cardId) {
  return (store.get(customerId) || []).find((c) => c.id === cardId) || null;
}

function clearAll() {
  store.clear();
}

module.exports = { saveCard, getSavedCard, clearAll };
