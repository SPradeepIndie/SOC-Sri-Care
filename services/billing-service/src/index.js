const C=require('./common');
const {db,wrap,fail,tx,event}=C;
const app=C.appBase('billing');
app.get('/internal/bills/:invoice',C.internal,wrap(async(req,res)=>{
 const row=(await db.query('SELECT * FROM invoices WHERE number=$1',[req.params.invoice])).rows[0];
 if(!row)fail(404,'Invoice not found');res.json(row);
}));
app.post('/internal/bills/:invoice/mark-paid',C.internal,wrap(async(req,res)=>{
 await tx(async c=>{
 const i=(await c.query('SELECT * FROM invoices WHERE number=$1 FOR UPDATE',[req.params.invoice])).rows[0];
 if(!i)fail(404,'Invoice not found');
 if(i.msisdn!==req.body.msisdn||Number(i.amount)!==Number(req.body.amount))fail(409,'Payment does not match invoice');
 if(i.status==='PAID'){if(i.payment_id!==req.body.paymentId)fail(409,'Invoice already settled');return;}
 await c.query("UPDATE invoices SET status='PAID',risk=false,payment_id=$2,paid_at=now() WHERE number=$1",[i.number,req.body.paymentId]);
 await event(c,i.msisdn,'PAYMENT_CONFIRMED','Payment received for '+i.number);
 });res.json({status:'PAID'});
}));
app.use('/api',C.auth);
app.get('/api/v1/bills/current',wrap(async(req,res)=>res.json((await db.query("SELECT * FROM invoices WHERE msisdn=$1 ORDER BY due_date DESC LIMIT 1",[req.user.sub])).rows[0]||null)));
app.get('/api/v1/bills/history',wrap(async(req,res)=>res.json((await db.query('SELECT * FROM invoices WHERE msisdn=$1 ORDER BY due_date DESC',[req.user.sub])).rows)));
app.post('/api/v1/bills/generate-batch',C.internal,wrap(async(req,res)=>{
 const count=await tx(async c=>{
 const rows=(await c.query("SELECT * FROM invoices WHERE status<>'PAID'")).rows;
 for(const row of rows)await event(c,row.msisdn,'BILL_DUE','Bill '+row.number+' is due. Please pay before service disconnection.');
 return rows.length;
 });res.status(202).json({queued:count});
}));
C.start(app,'billing').catch(e=>{console.error(e.message);process.exit(1);});
