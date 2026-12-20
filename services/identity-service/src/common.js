const express = require('express');
const { rateLimit } = require('express-rate-limit');
const { Pool } = require('pg');
const { createClient } = require('redis');
const amqp = require('amqplib');
const jwt = require('jsonwebtoken');
const { randomUUID, timingSafeEqual } = require('crypto');
const db = new Pool();
const redis = createClient({ url: process.env.REDIS_URL });
redis.on('error', () => console.error('Redis temporarily unavailable'));
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };
function same(a, b) { const x = Buffer.from(a || ''), y = Buffer.from(b || ''); return x.length === y.length && timingSafeEqual(x, y); }
function appBase(name) {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '32kb', verify: (req, res, buf) => { req.rawBody = buf; } }));
    app.use(rateLimit({ windowMs: 60000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false }));
    app.get('/health', wrap(async (req, res) => { await db.query('SELECT 1'); await redis.ping(); res.json({ service: name, status: 'UP' }); }));
    return app;
}
const auth = wrap(async (req, res, next) => {
    try { req.user = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'sri-care', audience: 'sri-care-clients' }); }
    catch { return res.status(401).json({ error: 'Please log in' }); }
    const version = Number(await redis.get('version:' + req.user.sub) || 0);
    if (req.user.v !== version) return res.status(401).json({ error: 'Session expired' });
    next();
});
function internal(req, res, next) {
    if (!same(req.headers['x-internal-key'], process.env.INTERNAL_API_KEY)) return res.status(401).json({ error: 'Internal authentication required' });
    next();
}
async function tx(fn) {
    const c = await db.connect();
    try { await c.query('BEGIN'); const result = await fn(c); await c.query('COMMIT'); return result; }
    catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
}
async function event(c, msisdn, kind, message, extra = {}) {
    const channels = kind === 'OTP' ? ['SMS'] : (extra.channel ? [extra.channel] : ['SMS', 'EMAIL', 'PUSH']);
    for (const channel of channels) {
        const payload = { id: randomUUID(), msisdn, kind, message, channel, ...extra };
        await c.query('INSERT INTO outbox(id,payload) VALUES($1,$2)', [payload.id, payload]);
    }
}
function errorHandler(err, req, res, next) {
    console.error(err.status ? err.message : 'Request failed: ' + err.code);
    res.status(err.status || (err.code === '23505' ? 409 : 503)).json({ error: err.status ? err.message : err.code === '23505' ? 'Request conflicts with an existing record' : 'Service temporarily unavailable' });
}
async function request(url, options = {}) {
    const r = await fetch(url, { ...options, signal: AbortSignal.timeout(6000) });
    const body = await r.json();
    if (!r.ok) fail(r.status, body.error || 'Upstream request failed');
    return body;
}
let publisher;
async function publishOutbox() {
    if (!publisher) {
        const conn = await amqp.connect(process.env.RABBITMQ_URL);
        conn.on('error', () => { }); conn.on('close', () => { publisher = null; });
        publisher = await conn.createConfirmChannel();
        publisher.on('error', () => { publisher = null; });
        await publisher.assertExchange('sricare.events', 'topic', { durable: true });
        for (const q of ['otp', 'alerts']) {
            await publisher.assertQueue('sricare.' + q, { durable: true });
            await publisher.bindQueue('sricare.' + q, 'sricare.events', q);
        }
    }
    const rows = (await db.query('SELECT id,payload FROM outbox WHERE NOT sent ORDER BY created_at LIMIT 30')).rows;
    for (const row of rows) {
        await new Promise((resolve, reject) => publisher.publish('sricare.events', row.payload.kind === 'OTP' ? 'otp' : 'alerts', Buffer.from(JSON.stringify(row.payload)), { persistent: true, messageId: row.id }, e => e ? reject(e) : resolve()));
        await db.query('UPDATE outbox SET sent=true WHERE id=$1', [row.id]);
    }
}
function loop(fn, ms = 1000) {
    let busy = false;
    const tick = async () => { if (busy) return; busy = true; try { await fn(); } catch (e) { console.error('Background retry:', e.code || e.message); } finally { busy = false; } };
    setInterval(tick, ms); tick();
}
async function start(app, name) {
    app.use(errorHandler);
    await redis.connect(); await db.query('SELECT 1');
    loop(publishOutbox);
    app.listen(process.env.PORT, () => console.log(name + ' ready'));
}
function password(p) { if (typeof p !== 'string' || p.length < 10 || p.length > 128) fail(400, 'Password must contain 10–128 characters'); return p; }
function phone(p) { if (!/^0[0-9]{9}$/.test(p || '')) fail(400, 'Enter a ten-digit mobile number'); return p; }
function key(req) { const k = req.headers['idempotency-key']; if (typeof k !== 'string' || k.length < 8 || k.length > 100) fail(400, 'An Idempotency-Key of 8–100 characters is required'); return k; }
module.exports = { db, redis, wrap, fail, same, appBase, auth, internal, tx, event, request, loop, start, password, phone, key };
