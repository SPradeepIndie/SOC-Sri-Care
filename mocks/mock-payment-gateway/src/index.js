const express = require('express');

const app = express();
const PORT = process.env.PORT || 4002;
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ service: 'mock-payment-gateway', status: 'UP', timestamp: new Date().toISOString() });
});

app.post('/api/v1/payments/charge', (req, res) => {
  setTimeout(() => {
    res.json({
      paymentStatus: 'CAPTURED',
      gatewayTransactionId: `PGW-TX-${Date.now()}`,
      billInvoiceNumber: req.body?.billInvoiceNumber,
      amountPaid: req.body?.amount,
      currency: req.body?.currency || 'LKR',
      bankApprovalCode: 'AUTH_918274',
      settledAt: new Date().toISOString(),
    });
  }, 180);
});

app.listen(PORT, () => {
  console.log(`[mock-payment-gateway] Listening on port ${PORT}`);
});
