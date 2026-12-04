// Checkout flow: total the cart, then charge the customer.
const { totals } = require('./cart');
const { charge } = require('../payments/charge');

async function checkout({ cart, customerId, paymentMethod, processor }) {
  if (!cart.items.length) throw new Error('cart is empty');
  const { totalCents } = totals(cart);
  const receipt = await charge({ processor, customerId, amountCents: totalCents, paymentMethod });
  return { ...receipt, items: cart.items.length };
}

module.exports = { checkout };
