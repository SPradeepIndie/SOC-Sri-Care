const { randomInt, createHash } = require('crypto');
const { promisify } = require('util');
const scrypt = promisify(require('crypto').scrypt);
const { randomBytes } = require('crypto');
const jwt = require('jsonwebtoken');
const C = require('./common');
const { db, redis, wrap, fail, tx, event, password, phone } = C;
const app = C.appBase('identity');
async function hash(p) { const salt = randomBytes(16).toString('hex'); return salt + ':' + (await scrypt(p, salt, 64)).toString('hex'); }
async function matches(p, h) { const [salt, value] = h.split(':'); return C.same((await scrypt(p, salt, 64)).toString('hex'), value); }
const digest = s => createHash('sha256').update(s).digest('hex');
async function reserve(msisdn) {
    if (!await redis.set('otp-cooldown:' + msisdn, '1', { NX: true, EX: 30 })) fail(429, 'Wait 30 seconds before requesting another code');
}
async function issue(msisdn, purpose, reserved = false) {
    if (!reserved) await reserve(msisdn);
    const code = String(randomInt(100000, 1000000));
    await redis.set('otp:' + purpose + ':' + msisdn, JSON.stringify({ hash: digest(code), attempts: 0 }), { EX: 300 });
    await event(db, msisdn, 'OTP', 'Verification code: ' + code, { purpose, expiresAt: Date.now() + 300000 });
}
async function consume(msisdn, purpose, code) {
    const result = await redis.eval(
        "local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local d=cjson.decode(v); if d.hash==ARGV[1] then redis.call('DEL',KEYS[1]); return 1 end; d.attempts=d.attempts+1; if d.attempts>=5 then redis.call('DEL',KEYS[1]) else redis.call('SET',KEYS[1],cjson.encode(d),'KEEPTTL') end; return 0",
        { keys: ['otp:' + purpose + ':' + msisdn], arguments: [digest(String(code || ''))] });
    if (result !== 1) fail(400, 'Invalid or expired code');
}
app.post('/api/v1/auth/register', wrap(async (req, res) => {
    const msisdn = phone(req.body.msisdn), p = password(req.body.password);
    const subscriber = (await db.query('SELECT * FROM subscribers WHERE msisdn=$1 AND account_reference=$2', [msisdn, req.body.accountReference])).rows[0];
    if (!subscriber) fail(400, 'Subscriber details do not match');
    if ((await db.query('SELECT 1 FROM accounts WHERE msisdn=$1 AND active', [msisdn])).rowCount) fail(409, 'Account already registered');
    await reserve(msisdn);
    const h = await hash(p);
    const row = (await db.query('INSERT INTO accounts(msisdn,password_hash) VALUES($1,$2) ON CONFLICT(msisdn) DO UPDATE SET password_hash=excluded.password_hash WHERE NOT accounts.active RETURNING msisdn', [msisdn, h])).rows[0];
    if (!row) fail(409, 'Account already registered');
    await issue(msisdn, 'register', true); res.status(201).json({ message: 'Verification code sent to simulated SMS inbox' });
}));
app.post('/api/v1/auth/verify-otp', wrap(async (req, res) => {
    const msisdn = phone(req.body.msisdn); await consume(msisdn, 'register', req.body.code);
    await db.query('UPDATE accounts SET active=true WHERE msisdn=$1', [msisdn]); res.json({ message: 'Account activated' });
}));
app.post('/api/v1/auth/login', wrap(async (req, res) => {
    const msisdn = phone(req.body.msisdn);
    const attempts = await redis.incr('login:' + msisdn); if (attempts === 1) await redis.expire('login:' + msisdn, 60); if (attempts > 10) fail(429, 'Try again in one minute');
    const a = (await db.query('SELECT * FROM accounts WHERE msisdn=$1', [msisdn])).rows[0];
    if (!a?.active || typeof req.body.password !== 'string' || !await matches(req.body.password, a.password_hash)) fail(401, 'Incorrect credentials');
    const v = Number(await redis.get('version:' + msisdn) || 0);
    res.json({ token: jwt.sign({ sub: msisdn, v }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '30m', issuer: 'sri-care', audience: 'sri-care-clients' }), msisdn });
}));
app.post('/api/v1/auth/forgot-password', wrap(async (req, res) => {
    const msisdn = phone(req.body.msisdn);
    if ((await db.query('SELECT 1 FROM accounts WHERE msisdn=$1 AND active', [msisdn])).rowCount) await issue(msisdn, 'reset');
    res.json({ message: 'If an active account exists, a recovery code has been sent' });
}));
app.post('/api/v1/auth/reset-password', wrap(async (req, res) => {
    const msisdn = phone(req.body.msisdn), p = password(req.body.password);
    await consume(msisdn, 'reset', req.body.code);
    await db.query('UPDATE accounts SET password_hash=$2 WHERE msisdn=$1 AND active', [msisdn, await hash(p)]);
    await redis.incr('version:' + msisdn); res.json({ message: 'Password reset. Please log in' });
}));
app.post('/api/v1/auth/change-password', C.auth, wrap(async (req, res) => {
    const p = password(req.body.password), msisdn = req.user.sub;
    const a = (await db.query('SELECT * FROM accounts WHERE msisdn=$1', [msisdn])).rows[0];
    if (typeof req.body.currentPassword !== 'string' || !await matches(req.body.currentPassword, a.password_hash)) fail(400, 'Current password is incorrect');
    await db.query('UPDATE accounts SET password_hash=$2 WHERE msisdn=$1', [msisdn, await hash(p)]);
    await redis.incr('version:' + msisdn); res.json({ message: 'Password changed. Please log in again' });
}));
C.start(app, 'identity').catch(e => { console.error(e.message); process.exit(1); });
