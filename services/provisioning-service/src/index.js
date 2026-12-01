const express = require('express');

const app = express();
const PORT = process.env.PORT || 3002;
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ service: 'provisioning-service', status: 'UP', timestamp: new Date().toISOString() });
});

app.get('/api/v1/services/catalog', (_req, res) => {
  res.json([
    { serviceCode: 'SRV_ROAMING_GLOBAL', name: 'International Roaming', monthlyFeeLkr: 1500 },
    { serviceCode: 'SRV_RING_IN_TONE', name: 'Ring-In Tone Personalisation', monthlyFeeLkr: 150 },
    { serviceCode: 'SRV_DATA_TOPUP_5GB', name: '5GB Data Top-Up Pack', monthlyFeeLkr: 650 },
  ]);
});

app.post('/api/v1/services/toggle', (req, res) => {
  res.json({ status: 'PENDING_IMPLEMENTATION', requested: req.body });
});

app.listen(PORT, () => {
  console.log(`[provisioning-service] Listening on port ${PORT}`);
});
