// Minimal HTTP server exposing the checkout endpoint (no framework needed).
const http = require('http');
const { createCart, addItem } = require('./checkout/cart');
const { checkout } = require('./checkout/checkout');
const { saveCard } = require('./payments/savedCards');

// Fake processor so the demo runs without a real payment gateway.
const fakeProcessor = {
  async createCharge({ amountCents }) {
    return { id: `ch_${Date.now()}`, status: 'succeeded', amountCents };
  },
};

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}); } catch (e) { reject(e); }
    });
  });
}

const routes = {
  'POST /checkout': async (body) => {
    const cart = createCart();
    for (const item of body.items || []) addItem(cart, item);
    const receipt = await checkout({ cart, customerId: body.customerId, paymentMethod: body.paymentMethod, processor: fakeProcessor });
    // PAY-142: optionally save the card used at checkout.
    if (body.saveCard) {
      receipt.savedCard = saveCard({ customerId: body.customerId, paymentMethod: body.paymentMethod });
    }
    return receipt;
  },
  // PAY-142: save a card without checking out.
  'POST /cards': async (body) => saveCard({ customerId: body.customerId, paymentMethod: body.paymentMethod }),
};

const server = http.createServer(async (req, res) => {
  const handler = routes[`${req.method} ${req.url}`];
  if (!handler) { res.writeHead(404).end(); return; }
  try {
    const result = await handler(await readJson(req));
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: error.message }));
  }
});

if (require.main === module) {
  server.listen(process.env.PORT || 3000, () => console.log('checkout service listening'));
}

module.exports = { server, routes };
