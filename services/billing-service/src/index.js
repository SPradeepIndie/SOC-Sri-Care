const express = require('express');

const app = express();
const PORT = process.env.PORT || 3003;
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ service: 'billing-service', status: 'UP', timestamp: new Date().toISOString() });
});

app.get('/api/v1/bills/current', (_req, res) => {
  res.json({ invoiceNumber: 'INV-STL-2026-11-88491', amountLkr: 2850.0, status: 'UNPAID' });
});

app.get('/api/v1/bills/history', (_req, res) => {
  res.json([{ invoiceNumber: 'INV-STL-2026-10-77120', amountLkr: 2400.0, status: 'PAID' }]);
});

app.listen(PORT, () => {
  console.log(`[billing-service] Listening on port ${PORT}`);
});
