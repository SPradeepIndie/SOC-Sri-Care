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

app.use((req,res,next)=>same(req.headers['x-api-key'],process.env.PROV_API_KEY)?next():res.status(401).json({error:'Invalid API key'}));
for(const action of ['activation','deactivation'])app.post('/api/v1/provisioning/service-'+action,(req,res)=>{
 const key=req.headers['idempotency-key'],fingerprint=JSON.stringify({...req.body,action});
 if(!key)return res.status(400).json({error:'Idempotency key required'});
 if(records[key]&&records[key].fingerprint!==fingerprint)return res.status(409).json({error:'Idempotency conflict'});
 if(!records[key]){records[key]={fingerprint,result:{status:'SUCCESS',transactionId:randomUUID(),active:action==='activation',serviceCode:req.body.serviceCode}};save();}
 res.json(records[key].result);
});
app.listen(process.env.PORT||4001);
