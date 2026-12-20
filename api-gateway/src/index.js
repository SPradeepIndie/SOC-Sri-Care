const express=require('express');
const cors=require('cors');
const jwt=require('jsonwebtoken');
const {createProxyMiddleware}=require('http-proxy-middleware');
const {rateLimit}=require('express-rate-limit');
const app=express();
app.disable('x-powered-by');
app.use(cors({origin:process.env.WEB_ORIGIN||'http://localhost:5173'}));
app.use(rateLimit({windowMs:60000,limit:150,standardHeaders:'draft-7',legacyHeaders:false}));
app.get('/health',(req,res)=>res.json({service:'gateway',status:'UP'}));
const publicRoutes=new Set(['register','verify-otp','login','forgot-password','reset-password'].map(x=>'/api/v1/auth/'+x));
app.use((req,res,next)=>{
 if(publicRoutes.has(req.path)||req.path==='/api/v1/payments/webhook'||(process.env.DEMO_MODE==='true'&&req.path==='/api/v1/notifications/demo-inbox'))return next();
 try{jwt.verify((req.headers.authorization||'').replace(/^Bearer /,''),process.env.JWT_SECRET,{algorithms:['HS256'],issuer:'sri-care',audience:'sri-care-clients'});}
 catch{return res.status(401).json({error:'Please log in'});}
 next();
});
for(const [prefix,target] of [
 ['/api/v1/auth',process.env.IDENTITY_URL],['/api/v1/services',process.env.PROVISIONING_URL],
 ['/api/v1/bills',process.env.BILLING_URL],['/api/v1/payments',process.env.PAYMENT_URL],
 ['/api/v1/notifications',process.env.NOTIFICATION_URL]
]){
 app.use(createProxyMiddleware({
 pathFilter:path=>path===prefix||path.startsWith(prefix+'/'),target,changeOrigin:true,proxyTimeout:10000,
 on:{proxyReq:(proxyReq)=>{proxyReq.removeHeader('x-user-id');proxyReq.removeHeader('x-msisdn');proxyReq.removeHeader('x-internal-key');},
 error:(err,req,res)=>{if(!res.headersSent)res.writeHead(503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:'Service temporarily unavailable'}));}}
 }));
}
app.use((req,res)=>res.status(404).json({error:'Unknown endpoint'}));
app.listen(process.env.PORT||8080,()=>console.log('Gateway ready'));
