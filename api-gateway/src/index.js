const express = require('express');
const cors = require('cors');
const { createProxyMiddleware } = require('http-proxy-middleware');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());

app.get('/health', (_req, res) => {
  res.json({ service: 'api-gateway', status: 'UP', timestamp: new Date().toISOString() });
});

const routes = [
  { prefix: '/api/v1/auth', target: process.env.IDENTITY_URL || 'http://localhost:3001' },
  { prefix: '/api/v1/services', target: process.env.PROVISIONING_URL || 'http://localhost:3002' },
  { prefix: '/api/v1/bills', target: process.env.BILLING_URL || 'http://localhost:3003' },
  { prefix: '/api/v1/payments', target: process.env.PAYMENT_URL || 'http://localhost:3004' },
  { prefix: '/api/v1/notifications', target: process.env.NOTIFICATION_URL || 'http://localhost:3005' },
];

for (const { prefix, target } of routes) {
  app.use(prefix, createProxyMiddleware({ target, changeOrigin: true }));
}

app.listen(PORT, () => {
  console.log(`[api-gateway] Listening on port ${PORT}`);
});
