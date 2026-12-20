const express=require('express');
const {rateLimit}=require('express-rate-limit');
const fs=require('fs');
const {randomUUID,createHmac,timingSafeEqual}=require('crypto');
const app=express();app.use(express.json({limit:'32kb'}));
app.use(rateLimit({windowMs:60000,limit:600,standardHeaders:'draft-7',legacyHeaders:false}));
fs.mkdirSync('/data',{recursive:true});
let records={};try{records=JSON.parse(fs.readFileSync('/data/records.json','utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
function save(){fs.writeFileSync('/data/records.tmp',JSON.stringify(records));fs.renameSync('/data/records.tmp','/data/records.json');}
function same(a,b){const x=Buffer.from(a||''),y=Buffer.from(b||'');return x.length===y.length&&timingSafeEqual(x,y);}
app.get('/health',(req,res)=>res.json({status:'UP',simulated:true}));

app.use((req,res,next)=>same(req.headers['x-api-key'],process.env.BANK_API_KEY)?next():res.status(401).json({error:'Invalid API key'}));
app.post('/api/v1/payments/charge',(req,res)=>{
 const key=req.headers['idempotency-key'],p=req.body, fingerprint=JSON.stringify(p);
 if(!key||!p.paymentId||!Number.isFinite(Number(p.amount))||Number(p.amount)<=0||p.currency!=='LKR')return res.status(400).json({error:'Invalid charge'});
 if(records[key]&&records[key].fingerprint!==fingerprint)return res.status(409).json({error:'Idempotency conflict'});
 if(!records[key]){
 records[key]={fingerprint,delivered:false,payload:{paymentId:p.paymentId,invoice:p.invoice,amount:p.amount,currency:'LKR',gatewayId:randomUUID(),status:p.paymentMethodToken==='demo-decline'?'FAILED':'CAPTURED'}};save();
 }
 res.status(202).json({accepted:true,gatewayId:records[key].payload.gatewayId});
});
let busy=false;
setInterval(async()=>{
 if(busy)return;busy=true;
 try{for(const row of Object.values(records).filter(r=>!r.delivered)){
 const body=JSON.stringify(row.payload),signature='sha256='+createHmac('sha256',process.env.WEBHOOK_HMAC_SECRET).update(body).digest('hex');
 try{const r=await fetch(process.env.PAYMENT_WEBHOOK_URL,{method:'POST',headers:{'Content-Type':'application/json','X-STL-Signature':signature},body,signal:AbortSignal.timeout(5000)});if(r.ok){row.delivered=true;save();}}catch{}
 }}finally{busy=false;}
},1000);
app.listen(process.env.PORT||4002);
