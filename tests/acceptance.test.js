const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const base=process.env.API_URL||'http://localhost:8080';
const phone='0770000003', password='Acceptance-Password-123!';
async function call(path,body,token,headers={}){
 const r=await fetch(base+'/api/v1/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
 return {status:r.status,data:await r.json()};
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,ms=20000){const end=Date.now()+ms;while(Date.now()<end){const v=await fn();if(v)return v;await pause(500);}throw new Error('Timed out waiting for workflow');}
test('Sri-Care acceptance: identity, ownership, provisioning, payment and notifications',async t=>{
 let token;
 await t.test('anonymous requests cannot view bills',async()=>assert.equal((await call('bills/current')).status,401));
 await t.test('register or sign in dedicated acceptance subscriber',async()=>{
 const reg=await call('auth/register',{msisdn:phone,accountReference:'STL-1003',password});
 if(reg.status===201){
 assert.equal((await call('auth/verify-otp',{msisdn:phone,code:'000000'})).status,400);
 const sms=await until(async()=>{const r=await call('notifications/demo-inbox?msisdn='+phone);return r.data.find(x=>x.purpose==='register');});
 const code=sms.message.match(/\d{6}/)[0];
 assert.equal((await call('auth/verify-otp',{msisdn:phone,code})).status,200);
 assert.equal((await call('auth/verify-otp',{msisdn:phone,code})).status,400);
 }else assert.equal(reg.status,409);
 const login=await call('auth/login',{msisdn:phone,password});assert.equal(login.status,200);token=login.data.token;assert.ok(token.split('.').length===3);
 });
 await t.test('password verification rejects a bad login',async()=>assert.equal((await call('auth/login',{msisdn:phone,password:'incorrect-password'})).status,401));
 await t.test('billing belongs to authenticated customer',async()=>{
 const r=await call('bills/history',null,token);assert.equal(r.status,200);assert.ok(r.data.every(x=>x.msisdn===phone));
 assert.equal((await call('payments/pay',{billInvoiceNumber:'INV-1-CURRENT',paymentMethodToken:'demo-success'},token,{'Idempotency-Key':randomUUID()})).status,404);
 });
 await t.test('activation/deactivation persist and duplicate activation is idempotent',async()=>{
 const key=randomUUID(),body={serviceCode:'SRV_ROAMING_GLOBAL',action:'ACTIVATE'};
 const a=await call('services/toggle',body,token,{'Idempotency-Key':key});assert.equal(a.status,200);
 const b=await call('services/toggle',body,token,{'Idempotency-Key':key});assert.deepEqual(a.data,b.data);
 assert.equal((await call('services/toggle',{...body,action:'DEACTIVATE'},token,{'Idempotency-Key':key})).status,409);
 assert.equal((await call('services/my',null,token)).data.find(x=>x.code===body.serviceCode).active,true);
 assert.equal((await call('services/toggle',{...body,action:'DEACTIVATE'},token,{'Idempotency-Key':randomUUID()})).status,200);
 });
 await t.test('forged payment webhook is rejected',async()=>assert.equal((await call('payments/webhook',{status:'CAPTURED'},null,{'X-STL-Signature':'sha256=fake'})).status,401));
 await t.test('decline preserves unpaid bill; success settles once using server amount',async()=>{
 const bill=(await call('bills/current',null,token)).data;
 if(bill.status==='PAID'){assert.ok((await call('payments/history',null,token)).data.some(p=>p.status==='CAPTURED'&&p.settled));return;}
 const decline=await call('payments/pay',{billInvoiceNumber:bill.number,paymentMethodToken:'demo-decline'},token,{'Idempotency-Key':randomUUID()});
 assert.equal(decline.status,202);
 await until(async()=> (await call('payments/history',null,token)).data.some(p=>p.id===decline.data.id&&p.status==='FAILED'));
 assert.notEqual((await call('bills/current',null,token)).data.status,'PAID');
 const key=randomUUID(),body={billInvoiceNumber:bill.number,paymentMethodToken:'demo-success',amount:1};
 const a=await call('payments/pay',body,token,{'Idempotency-Key':key});assert.equal(a.status,202);assert.equal(Number(a.data.amount),Number(bill.amount));
 const dup=await call('payments/pay',body,token,{'Idempotency-Key':key});assert.equal(dup.data.id,a.data.id);
 await until(async()=> (await call('bills/current',null,token)).data.status==='PAID');
 await until(async()=> (await call('payments/history',null,token)).data.some(p=>p.id===a.data.id&&p.settled));
 });
 await t.test('event consumer produces customer-scoped alerts without exposing OTPs',async()=>{
 const alerts=await until(async()=>{const r=await call('notifications',null,token);return r.data.some(x=>x.kind==='PAYMENT_CONFIRMED')&&r.data;});
 assert.ok(alerts.every(x=>x.msisdn===phone&&x.kind!=='OTP'));
 });
 await t.test('password change revokes old session, then restores acceptance password',async()=>{
 const next=password+'new';
 assert.equal((await call('auth/change-password',{currentPassword:password,password:next},token)).status,200);
 assert.equal((await call('bills/current',null,token)).status,401);
 const login=await call('auth/login',{msisdn:phone,password:next});assert.equal(login.status,200);
 assert.equal((await call('auth/change-password',{currentPassword:next,password},login.data.token)).status,200);
 });
 await t.test('OTP recovery resets the password without staff intervention',async()=>{
 await pause(31000); // Respect the resend cooldown after first registration.
 const r=await call('auth/forgot-password',{msisdn:phone});assert.equal(r.status,200);
 const sms=await until(async()=>{const r=await call('notifications/demo-inbox?msisdn='+phone);return r.data.find(x=>x.purpose==='reset');});
 const code=sms.message.match(/\d{6}/)[0];
 assert.equal((await call('auth/reset-password',{msisdn:phone,code,password})).status,200);
 assert.equal((await call('auth/reset-password',{msisdn:phone,code,password})).status,400);
 assert.equal((await call('auth/login',{msisdn:phone,password})).status,200);
 });
});
