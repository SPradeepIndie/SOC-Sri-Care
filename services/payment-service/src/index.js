const express = require('express');

const app = express();
const PORT = process.env.PORT || 3004;
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ service: 'payment-service', status: 'UP', timestamp: new Date().toISOString() });
});

app.post('/api/v1/payments/pay', (req, res) => {
  res.status(202).json({ status: 'PROCESSING', invoice: req.body?.billInvoiceNumber });
});

app.post('/api/v1/payments/webhook', (req, res) => {
  res.json({ received: true, signatureHeader: req.headers['x-stl-signature'] || null });
});

app.listen(PORT, () => {
  console.log(`[payment-service] Listening on port ${PORT}`);
});
