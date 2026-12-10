const amqp=require('amqplib');
const C=require('./common');
const {db,wrap}=C;
const app=C.appBase('notification');
app.get('/api/v1/notifications',C.auth,wrap(async(req,res)=>res.json((await db.query("SELECT * FROM deliveries WHERE msisdn=$1 AND kind<>'OTP' ORDER BY created_at DESC LIMIT 50",[req.user.sub])).rows)));
app.get('/api/v1/notifications/demo-inbox',wrap(async(req,res)=>{
 if(process.env.DEMO_MODE!=='true')return res.sendStatus(404);
 const msisdn=C.phone(req.query.msisdn);
 // Local simulation of owning an SMS handset, deliberately not a production endpoint.
 const messages=await C.redis.lRange('demo-sms:'+msisdn,0,9);
 res.json(messages.map(JSON.parse).filter(p=>p.expiresAt>Date.now()));
}));
let connected=false;
async function consume(){
 if(connected)return;
 const conn=await amqp.connect(process.env.RABBITMQ_URL);
 conn.on('error',()=>{});conn.on('close',()=>{connected=false;});
 const ch=await conn.createConfirmChannel();
 await ch.assertExchange('sricare.events','topic',{durable:true});
 await ch.assertQueue('sricare.dead',{durable:true});
 for(const name of ['otp','alerts']){
 await ch.assertQueue('sricare.'+name,{durable:true});
 await ch.bindQueue('sricare.'+name,'sricare.events',name);
 // Separate channel/prefetch means an alert backlog cannot occupy the OTP worker.
 const worker=await conn.createConfirmChannel();await worker.prefetch(name==='otp'?5:10);
 await worker.consume('sricare.'+name,async msg=>{
 if(!msg)return;
 try {
 const p=JSON.parse(msg.content);
 if(!p.id||!p.msisdn||!p.kind)throw new Error('Invalid notification');
 if(p.kind==='OTP'){
 if(p.expiresAt>Date.now()&&process.env.DEMO_MODE==='true'){
 // Atomically deduplicate and append the SMS; redelivery after a crash is safe.
 await C.redis.eval("if redis.call('SET',KEYS[1],'1','NX','EX',600) then redis.call('LPUSH',KEYS[2],ARGV[1]); redis.call('EXPIRE',KEYS[2],300); end; return 1",{keys:['sms-event:'+p.id,'demo-sms:'+p.msisdn],arguments:[JSON.stringify(p)]});
 await db.query("INSERT INTO deliveries(id,msisdn,kind,message,status) VALUES($1,$2,$3,'Verification code sent','DELIVERED_SIMULATED') ON CONFLICT DO NOTHING",[p.id,p.msisdn,p.kind]);
 }
 }else{
 if(p.simulateFailure)throw new Error('Simulated provider failure');
 await db.query("INSERT INTO deliveries(id,msisdn,kind,message,channel,status) VALUES($1,$2,$3,$4,$5,'DELIVERED_SIMULATED') ON CONFLICT DO NOTHING",[p.id,p.msisdn,p.kind,p.message,p.channel||'SMS']);
 }
 worker.ack(msg);
 }catch(e){
 const tries=Number(msg.properties.headers?.attempts||0)+1;
 await new Promise(r=>setTimeout(r,500));
 try {
 await new Promise((resolve,reject)=>worker.sendToQueue(tries>=3?'sricare.dead':'sricare.'+name,msg.content,{persistent:true,headers:{attempts:tries}},e=>e?reject(e):resolve()));
 worker.ack(msg);
 }catch{worker.nack(msg,false,true);}
 }
 });
 }
 connected=true;
}
C.start(app,'notification').then(()=>C.loop(consume,2000)).catch(e=>{console.error(e.message);process.exit(1);});
