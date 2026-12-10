const C=require('./common');
const {db,wrap,fail,tx,event}=C;
const app=C.appBase('provisioning');
app.use('/api',C.auth);
app.get('/api/v1/services/catalog',wrap(async(req,res)=>res.json((await db.query('SELECT * FROM catalog ORDER BY code')).rows)));
app.get('/api/v1/services/my',wrap(async(req,res)=>res.json((await db.query('SELECT c.*,coalesce(s.active,false) AS active FROM catalog c LEFT JOIN subscriptions s ON s.code=c.code AND s.msisdn=$1 ORDER BY c.code',[req.user.sub])).rows)));
app.post('/api/v1/services/toggle',wrap(async(req,res)=>{
 const key=C.key(req),{serviceCode:code,action}=req.body,msisdn=req.user.sub;
 if(!['ACTIVATE','DEACTIVATE'].includes(action))fail(400,'Choose ACTIVATE or DEACTIVATE');
 const result=await tx(async c=>{
 await c.query('SELECT pg_advisory_xact_lock(hashtext($1))',[msisdn]);
 const old=(await c.query('SELECT * FROM operations WHERE id=$1',[msisdn+':'+key])).rows[0];
 if(old){if(old.code!==code||old.action!==action)fail(409,'Idempotency key was used for another request');return old.result;}
 if(!(await c.query('SELECT 1 FROM catalog WHERE code=$1',[code])).rowCount)fail(400,'Unknown service');
 const r=await C.request(process.env.MOCK_PROV_URL+'/api/v1/provisioning/service-'+(action==='ACTIVATE'?'activation':'deactivation'),{method:'POST',headers:{'Content-Type':'application/json','X-API-Key':process.env.PROV_API_KEY,'Idempotency-Key':msisdn+':'+key},body:JSON.stringify({msisdn,serviceCode:code,action})});
 await c.query('INSERT INTO subscriptions(msisdn,code,active) VALUES($1,$2,$3) ON CONFLICT(msisdn,code) DO UPDATE SET active=excluded.active,updated_at=now()',[msisdn,code,action==='ACTIVATE']);
 await c.query('INSERT INTO operations VALUES($1,$2,$3,$4,$5)',[msisdn+':'+key,msisdn,code,action,r]);
 await event(c,msisdn,'SERVICE_PROVISIONED',code+' '+(action==='ACTIVATE'?'activated':'deactivated'));
 return r;
 });res.json(result);
}));
C.start(app,'provisioning').catch(e=>{console.error(e.message);process.exit(1);});
