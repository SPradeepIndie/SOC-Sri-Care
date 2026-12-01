const express = require('express');

const app = express();
const PORT = process.env.PORT || 3001;
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ service: 'identity-service', status: 'UP', timestamp: new Date().toISOString() });
});

app.post('/api/v1/auth/register', (req, res) => {
  res.status(201).json({ message: 'OTP dispatched (starter stub)', msisdn: req.body?.msisdn });
});

app.post('/api/v1/auth/verify-otp', (_req, res) => {
  res.json({ message: 'Account activated (starter stub)' });
});

app.post('/api/v1/auth/login', (_req, res) => {
  res.json({ token: 'starter-jwt-placeholder' });
});

app.post('/api/v1/auth/forgot-password', (_req, res) => {
  res.json({ message: 'Password recovery OTP dispatched (starter stub)' });
});

app.listen(PORT, () => {
  console.log(`[identity-service] Listening on port ${PORT}`);
});
