import React, {useEffect,useState} from 'react';
import './style.css';
const base=import.meta.env.VITE_API_BASE_URL||'http://localhost:8080';
const money=n=>new Intl.NumberFormat('en-LK',{style:'currency',currency:'LKR'}).format(n);
export default function App(){
 const [token,setToken]=useState(sessionStorage.getItem('token')||'');
 const [phone,setPhone]=useState(sessionStorage.getItem('phone')||'0770000001');
 const [page,setPage]=useState('login'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [services,setServices]=useState([]),[bills,setBills]=useState([]),[payments,setPayments]=useState([]),[alerts,setAlerts]=useState([]),[inbox,setInbox]=useState([]);
 const [method,setMethod]=useState('demo-success'),[tab,setTab]=useState('dashboard');
 const [billAmount,setBillAmount]=useState('1500'),[billDueDays,setBillDueDays]=useState('7');
 async function api(path,body,extra={}){
 const r=await fetch(base+'/api/v1/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...extra},...(body?{body:JSON.stringify(body)}:{})});
 const data=await r.json();if(!r.ok)throw new Error(data.error||'Request failed');return data;
 }
 async function act(fn){setBusy(true);setNotice('');try{await fn();}catch(e){setNotice(e.message);}finally{setBusy(false);}}
 async function refresh(){
 const [s,b,p,n]=await Promise.all(['services/my','bills/history','payments/history','notifications'].map(x=>api(x)));
 setServices(s);setBills(b);setPayments(p);setAlerts(n);
 }
 useEffect(()=>{if(token)act(refresh);},[token]);
 function logout(){setToken('');sessionStorage.removeItem('token');setPage('login');}
 async function submit(e){
 e.preventDefault();const values=Object.fromEntries(new FormData(e.target));values.msisdn=phone;
 await act(async()=>{
 if(page==='login'){const r=await api('auth/login',values);sessionStorage.setItem('token',r.token);sessionStorage.setItem('phone',phone);setToken(r.token);return;}
 const routes={register:'register',verify:'verify-otp',forgot:'forgot-password',reset:'reset-password',change:'change-password'};
 const r=await api('auth/'+routes[page],values);setNotice(r.message);
 if(page==='register')setPage('verify');else if(page==='forgot')setPage('reset');else if(page==='change'){logout();}else setPage('login');
 });
 }
 return <main>
 <header><div><span className="eyebrow">SRI TEL • CUSTOMER CARE</span><h1>Sri-Care</h1></div>{token&&<div>{phone} <button className="secondary" onClick={logout}>Sign out</button></div>}</header>
 <aside className="demo">Local prototype · Payments and SMS/email/push delivery are simulated. No money is transferred.</aside>
 {notice&&<p role="status" className="notice">{notice}</p>}
 {!token||page==='change'?<div className="auth-grid">
 <section className="card"><h2>{{login:'Welcome back',register:'Create your account',verify:'Verify your number',forgot:'Recover your account',reset:'Set a new password',change:'Change your password'}[page]}</h2>
 <form onSubmit={submit}>
 <label>Mobile number<input value={phone} onChange={e=>setPhone(e.target.value)} required disabled={!!token}/></label>
 {page==='register'&&<label>Account reference<input name="accountReference" placeholder="STL-1001" required/></label>}
 {['verify','reset'].includes(page)&&<label>Verification code<input name="code" inputMode="numeric" pattern="[0-9]{6}" required/></label>}
 {page==='change'&&<label>Current password<input name="currentPassword" type="password" required/></label>}
 {['login','register','reset','change'].includes(page)&&<label>{page==='login'?'Password':'New password'}<input name="password" type="password" minLength={10} maxLength={128} required/></label>}
 <button disabled={busy}>{busy?'Please wait…':'Continue'}</button>
 </form>
 <nav>{!token&&['login','register','verify','forgot'].map(p=><button className="link" key={p} onClick={()=>{setPage(p);setNotice('');}}>{{login:'Sign in',register:'Register',verify:'Verify code',forgot:'Forgot password?'}[p]}</button>)}
 {token&&<button className="link" onClick={()=>setPage('login')}>Back to dashboard</button>}</nav>
 </section>
 <section className="card muted"><h2>Demonstration SMS handset</h2><p>For this local demo, the inbox stands in for receiving a text message on your phone.</p>
 <p>Existing subscribers: <strong>0770000001 / STL-1001</strong> or <strong>0770000002 / STL-1002</strong>. Choose your own password.</p>
 <button className="secondary" disabled={busy} onClick={()=>act(async()=>setInbox(await api('notifications/demo-inbox?msisdn='+encodeURIComponent(phone))))}>Check simulated SMS</button>
 {inbox.map(p=><p key={p.id}>{p.message} ({p.purpose})</p>)}
 </section></div>:<>
 <div className="toolbar"><div className="tabs" role="tablist"><button role="tab" aria-selected={tab==='dashboard'} className={tab==='dashboard'?'tab active':'tab'} onClick={()=>setTab('dashboard')}>Dashboard</button><button role="tab" aria-selected={tab==='test-bill'} className={tab==='test-bill'?'tab active':'tab'} onClick={()=>setTab('test-bill')}>Generate test bill</button></div><div><button className="secondary" disabled={busy} onClick={()=>act(refresh)}>Refresh status</button><button className="link" onClick={()=>setPage('change')}>Change password</button></div></div>
 {tab==='test-bill'?<section className="card"><h2>Generate test bill</h2><p>Local demonstration helper (<code>DEMO_MODE</code>). Creates a new unpaid invoice for your account so you can repeat payment tests without resetting the database.</p>
 <form onSubmit={e=>{e.preventDefault();act(async()=>{const created=await api('bills/demo-generate',{amount:Number(billAmount),dueInDays:Number(billDueDays)});await refresh();setNotice('Created test bill '+created.number+' ('+money(created.amount)+')');setTab('dashboard');});}}>
 <label>Amount (LKR)<input type="number" min="1" max="1000000" step="0.01" value={billAmount} onChange={e=>setBillAmount(e.target.value)} required/></label>
 <label>Due in (days)<input type="number" min="1" max="90" step="1" value={billDueDays} onChange={e=>setBillDueDays(e.target.value)} required/></label>
 <button disabled={busy}>{busy?'Please wait…':'Generate test bill'}</button>
 </form></section>:<div className="grid">
 <section className="card"><h2>Your services</h2>{services.map(s=><article key={s.code}><div><strong>{s.name}</strong><small>{money(s.price)} · {s.active?'Active':'Inactive'}</small></div><button disabled={busy} className={s.active?'secondary':''} onClick={()=>act(async()=>{await api('services/toggle',{serviceCode:s.code,action:s.active?'DEACTIVATE':'ACTIVATE'},{'Idempotency-Key':crypto.randomUUID()});await refresh();setNotice('Service updated');})}>{s.active?'Deactivate':'Activate'}</button></article>)}</section>
 <section className="card"><h2>Bills & payment</h2><label>Simulated card outcome<select value={method} onChange={e=>setMethod(e.target.value)}><option value="demo-success">Approve payment</option><option value="demo-decline">Decline payment</option></select></label>
 {bills.map(b=><article key={b.number}><div><strong>{money(b.amount)}</strong><small>{b.number} · {b.status}</small><small>Due {b.due_date.slice(0,10)}</small></div>{b.status!=='PAID'&&<button disabled={busy||payments.some(p=>p.invoice===b.number&&['PROCESSING','CAPTURED'].includes(p.status))} onClick={()=>act(async()=>{await api('payments/pay',{billInvoiceNumber:b.number,paymentMethodToken:method},{'Idempotency-Key':crypto.randomUUID()});await refresh();setNotice('Payment submitted. Refresh status in a few seconds.');})}>Pay bill</button>}</article>)}
 </section>
 <section className="card"><h2>Payment history</h2>{!payments.length&&<p>No payments yet.</p>}{payments.map(p=><article key={p.id}><div><strong>{money(p.amount)} · {p.status}</strong><small>{p.invoice}</small><small>{p.status==='CAPTURED'?(p.settled?'Bill updated':'Updating bill…'):'Simulated gateway'}</small></div></article>)}</section>
 <section className="card"><h2>Notifications</h2>{!alerts.length&&<p>Your alerts will appear here.</p>}{alerts.map(a=><article key={a.id}><div>{a.message}<small>{a.channel} · Simulated delivery</small></div></article>)}</section>
 </div>}</>}
 <footer>Sri-Care · CSC4222 Service Oriented Computing</footer>
 </main>;
}
