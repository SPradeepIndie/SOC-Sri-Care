import React from 'react';

export default function App() {
  const apiUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

  return (
    <main style={{ fontFamily: 'sans-serif', maxWidth: 720, margin: '2rem auto', padding: '0 1rem' }}>
      <h1>Sri-Care Customer Self-Care Portal</h1>
      <p>Connected API Gateway: <code>{apiUrl}</code></p>
      <ul>
        <li>Self-Service Registration &amp; OTP Verification</li>
        <li>Telco VAS Toggles (Roaming, Ring-in Tone, Data Top-Up)</li>
        <li>Bill Viewing &amp; Card Payment</li>
        <li>Best-Effort Notifications Feed</li>
      </ul>
    </main>
  );
}
