const express = require('express');

const app = express();
const PORT = process.env.PORT || 3005;
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ service: 'notification-service', status: 'UP', timestamp: new Date().toISOString() });
});

app.get('/api/v1/notifications', (_req, res) => {
  res.json([{ channel: 'SMS', message: 'Welcome to Sri-Care!', deliveryStatus: 'DELIVERED_SIMULATED' }]);
});

app.listen(PORT, () => {
  console.log(`[notification-service] Listening on port ${PORT}`);
});
