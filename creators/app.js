(()=>{
// public key: it can only add rows to creator_requests, never read them
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
const f=document.getElementById('ask'),$=s=>f.querySelector(s),msg=$('#msg');
const steps=[...f.querySelectorAll('.step')];let step=1,app='',busy=false;
// nearest front houses to the middle, so they are visible on phones too
const homes=[...document.querySelectorAll('.scene .h')].slice(9).sort((a,b)=>mid(a)-mid(b));
function mid(h){return Math.abs(h.transform.baseVal[0].matrix.e-800)}
const light=n=>homes.slice(0,3).forEach((h,i)=>setTimeout(()=>h.classList.toggle('on',i<n),i<n?i*450:0));
const show=n=>{step=n;steps.forEach(s=>s.hidden=+s.dataset.step!==n);msg.textContent=''};
const parse=v=>{v=v.trim();if(!v||/\s/.test(v)||v.length>290)return null;try{const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)&&!u.username?u:null}catch{return null}};
const fail=(t,el)=>{msg.textContent=t;el&&el.focus()};
f.oninput=()=>{msg.textContent=''};
$('#back').onclick=()=>{show(1);light(0);$('#url').focus()};
document.querySelector('.btn').onclick=e=>{e.preventDefault();scrollTo({top:0});(step===1?$('#url'):step===2?$('#email'):steps[2]).focus({preventScroll:true})};
f.onsubmit=async e=>{e.preventDefault();if(busy)return;
 if(step===1){const u=parse($('#url').value);if(!u)return fail('Enter your app’s web address, like yourapp.com.',$('#url'));
  app=u.href.replace(/\/$/,'');$('#appname').textContent=$('#doneapp').textContent=u.hostname.replace(/^www\./,'')+(u.pathname.length>1?u.pathname:'');show(2);light(1);$('#who').focus({preventScroll:true});return}
 if(step!==2)return;
 const m=$('#email').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)||m.length>254)return fail('Enter an email address so we can send your matches.',$('#email'));
 busy=true;msg.textContent='';const b=$('#send');b.disabled=true;b.textContent='Saving your request';
 try{const r=await fetch(DB+'/rest/v1/creator_requests',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({app_url:app,audience:$('#who').value.trim(),email:m})});
  if(!r.ok)throw 0;$('#donemail').textContent=m;show(3);light(3);steps[2].focus({preventScroll:true})}
 catch{fail('Your request was not saved. Check your connection and press the button again.')}
 finally{busy=false;b.disabled=false;b.textContent='Send me 3 free matches'}};
})();
