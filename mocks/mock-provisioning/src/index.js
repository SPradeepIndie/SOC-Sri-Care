const express = require('express');

const app = express();
const PORT = process.env.PORT || 4001;
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ service: 'mock-provisioning', status: 'UP', timestamp: new Date().toISOString() });
});

app.post('/api/v1/provisioning/service-activation', (req, res) => {
  setTimeout(() => {
    res.json({
      status: 'SUCCESS',
      statusCode: 200,
      transactionId: `TX-HLR-${Date.now()}`,
      msisdn: req.body?.msisdn,
      serviceCode: req.body?.serviceCode,
      networkStatus: 'COMMITTED_TO_HLR_HSS',
      timestamp: new Date().toISOString(),
    });
  }, 150);
});

app.post('/api/v1/provisioning/service-deactivation', (req, res) => {
  setTimeout(() => {
    res.json({
      status: 'SUCCESS',
      statusCode: 200,
      transactionId: `TX-HLR-DEACT-${Date.now()}`,
      msisdn: req.body?.msisdn,
      serviceCode: req.body?.serviceCode,
      networkStatus: 'REMOVED_FROM_HLR_HSS',
      timestamp: new Date().toISOString(),
    });
  }, 150);
});

app.listen(PORT, () => {
  console.log(`[mock-provisioning] Listening on port ${PORT}`);
});
