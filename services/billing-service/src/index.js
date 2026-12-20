const { randomUUID } = require('crypto');
const C = require('./common');
const { db, wrap, fail, tx, event } = C;
const app = C.appBase('billing');
app.get('/internal/bills/:invoice', C.internal, wrap(async (req, res) => {
    const row = (await db.query('SELECT * FROM invoices WHERE number=$1', [req.params.invoice])).rows[0];
    if (!row) fail(404, 'Invoice not found'); res.json(row);
}));
app.post('/internal/bills/:invoice/mark-paid', C.internal, wrap(async (req, res) => {
    await tx(async c => {
        const i = (await c.query('SELECT * FROM invoices WHERE number=$1 FOR UPDATE', [req.params.invoice])).rows[0];
        if (!i) fail(404, 'Invoice not found');
        if (i.msisdn !== req.body.msisdn || Number(i.amount) !== Number(req.body.amount)) fail(409, 'Payment does not match invoice');
        if (i.status === 'PAID') { if (i.payment_id !== req.body.paymentId) fail(409, 'Invoice already settled'); return; }
        await c.query("UPDATE invoices SET status='PAID',risk=false,payment_id=$2,paid_at=now() WHERE number=$1", [i.number, req.body.paymentId]);
        await event(c, i.msisdn, 'PAYMENT_CONFIRMED', 'Payment received for ' + i.number);
    }); res.json({ status: 'PAID' });
}));
app.use('/api', C.auth);
app.get('/api/v1/bills/current', wrap(async (req, res) => res.json((await db.query("SELECT * FROM invoices WHERE msisdn=$1 ORDER BY due_date DESC LIMIT 1", [req.user.sub])).rows[0] || null)));
app.get('/api/v1/bills/history', wrap(async (req, res) => res.json((await db.query('SELECT * FROM invoices WHERE msisdn=$1 ORDER BY due_date DESC', [req.user.sub])).rows)));
app.post('/api/v1/bills/demo-generate', wrap(async (req, res) => {
    if (process.env.DEMO_MODE !== 'true') return res.sendStatus(404);
    const amount = Number(req.body.amount);
    const dueInDays = req.body.dueInDays === undefined ? 7 : Number(req.body.dueInDays);
    if (!Number.isFinite(amount) || amount < 1 || amount > 1000000) fail(400, 'Enter an amount between 1 and 1,000,000 LKR');
    if (!Number.isInteger(dueInDays) || dueInDays < 1 || dueInDays > 90) fail(400, 'Due days must be an integer between 1 and 90');
    const number = 'INV-DEMO-' + randomUUID().slice(0, 8).toUpperCase();
    const row = await tx(async c => {
        const created = (await c.query("INSERT INTO invoices(number,msisdn,amount,status,due_date,risk) VALUES($1,$2,$3,'UNPAID',current_date+$4::int,false) RETURNING *", [number, req.user.sub, amount.toFixed(2), dueInDays])).rows[0];
        await event(c, req.user.sub, 'BILL_DUE', 'Test bill ' + number + ' for LKR ' + amount.toFixed(2) + ' generated.');
        return created;
    });
    res.status(201).json(row);
}));
app.post('/api/v1/bills/generate-batch', C.internal, wrap(async (req, res) => {
    const count = await tx(async c => {
        const rows = (await c.query("SELECT * FROM invoices WHERE status<>'PAID'")).rows;
        for (const row of rows) await event(c, row.msisdn, 'BILL_DUE', 'Bill ' + row.number + ' is due. Please pay before service disconnection.');
        return rows.length;
    }); res.status(202).json({ queued: count });
}));
C.start(app, 'billing').catch(e => { console.error(e.message); process.exit(1); });
