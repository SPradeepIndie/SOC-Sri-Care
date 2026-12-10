const {randomUUID,createHmac}=require('crypto');
const C=require('./common');
const {db,wrap,fail,tx}=C;
const app=C.appBase('payment');
const internalHeaders={'Content-Type':'application/json','X-Internal-Key':process.env.INTERNAL_API_KEY};
app.post('/api/v1/payments/webhook',wrap(async(req,res)=>{
 const expected='sha256='+createHmac('sha256',process.env.WEBHOOK_HMAC_SECRET).update(req.rawBody).digest('hex');
 if(!C.same(expected,req.headers['x-stl-signature']))fail(401,'Invalid callback signature');
 const p=req.body;
 if(!['CAPTURED','FAILED'].includes(p.status))fail(400,'Invalid payment status');
 await tx(async c=>{
 const row=(await c.query('SELECT * FROM transactions WHERE id=$1 FOR UPDATE',[p.paymentId])).rows[0];
 if(!row)fail(404,'Payment not found');
 if(row.invoice!==p.invoice||Number(row.amount)!==Number(p.amount)||p.currency!=='LKR')fail(409,'Callback does not match payment');
 if(row.status!=='PROCESSING') {
 if(row.status!==p.status||row.gateway_id!==p.gatewayId)fail(409,'Conflicting callback');
 return;
 }
 await c.query('UPDATE transactions SET status=$2,gateway_id=$3 WHERE id=$1',[row.id,p.status,p.gatewayId]);
 if(p.status==='FAILED')await C.event(c,row.msisdn,'PAYMENT_FAILED','Payment failed for '+row.invoice);
 });
 res.json({received:true});
}));
app.use('/api',C.auth);
app.post('/api/v1/payments/pay',wrap(async(req,res)=>{
 const key=C.key(req),msisdn=req.user.sub,invoice=req.body.billInvoiceNumber,method=req.body.paymentMethodToken;
 if(!['demo-success','demo-decline'].includes(method))fail(400,'Choose a simulated payment method');
 const prior=(await db.query('SELECT * FROM transactions WHERE msisdn=$1 AND request_key=$2',[msisdn,key])).rows[0];
 if(prior){if(prior.invoice!==invoice||prior.method!==method)fail(409,'Idempotency key belongs to another request');return res.status(202).json(prior);}
 const bill=await C.request(process.env.BILLING_SERVICE_URL+'/internal/bills/'+encodeURIComponent(invoice),{headers:internalHeaders});
 if(bill.msisdn!==msisdn)fail(404,'Invoice not found');
 if(bill.status==='PAID')fail(409,'Invoice is already paid');
 const row=(await db.query('INSERT INTO transactions(id,request_key,invoice,msisdn,amount,method) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',[randomUUID(),key,invoice,msisdn,bill.amount,method])).rows[0];
 res.status(202).json(row);
}));
app.get('/api/v1/payments/history',wrap(async(req,res)=>res.json((await db.query('SELECT id,invoice,amount,status,settled,created_at FROM transactions WHERE msisdn=$1 ORDER BY created_at DESC',[req.user.sub])).rows)));
async function reconcile(){
 const rows=(await db.query("SELECT * FROM transactions WHERE status='PROCESSING' OR (status='CAPTURED' AND NOT settled) ORDER BY created_at LIMIT 20")).rows;
 for(const p of rows) {
 try {
 if(p.status==='PROCESSING'){
 await C.request(process.env.MOCK_BANK_URL+'/api/v1/payments/charge',{method:'POST',headers:{'Content-Type':'application/json','X-API-Key':process.env.BANK_API_KEY,'Idempotency-Key':p.id},body:JSON.stringify({paymentId:p.id,invoice:p.invoice,amount:p.amount,currency:'LKR',paymentMethodToken:p.method})});
 }else{
 await C.request(process.env.BILLING_SERVICE_URL+'/internal/bills/'+encodeURIComponent(p.invoice)+'/mark-paid',{method:'POST',headers:internalHeaders,body:JSON.stringify({paymentId:p.id,msisdn:p.msisdn,amount:p.amount})});
 await db.query('UPDATE transactions SET settled=true WHERE id=$1',[p.id]);
 }
 }catch(e){console.error('Payment reconciliation pending:',p.id,e.status||e.code);}
 }
}
C.start(app,'payment').then(()=>C.loop(reconcile,1500)).catch(e=>{console.error(e.message);process.exit(1);});
