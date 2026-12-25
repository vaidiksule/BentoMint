// public key: it can only add rows to creator_requests, never read them
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
const f=document.getElementById('ask'),$=s=>f.querySelector(s),msg=$('#msg'),steps=[...f.querySelectorAll('.step')],root=document.documentElement,body=document.body;
const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches;let step=1,app='',busy=false,world=null;
// ---- request form
const show=n=>{step=n;steps.forEach(s=>s.hidden=+s.dataset.step!==n);msg.textContent=''};
const parse=v=>{v=v.trim();if(!v||/\s/.test(v)||v.length>290)return null;try{const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)&&!u.username?u:null}catch{return null}};
const fail=(t,el)=>{msg.textContent=t;el&&el.focus()};
const toForm=e=>{e&&e.preventDefault();scrollTo({top:0,behavior:quiet?'auto':'smooth'});(step===1?$('#url'):step===2?$('#email'):steps[2]).focus({preventScroll:true})};
$('#back').onclick=()=>{show(1);world&&world.reset();$('#url').focus()};document.querySelectorAll('main .btn').forEach(b=>b.onclick=toForm);if(location.hash==='#url')toForm();
f.oninput=()=>{msg.textContent=''};
f.onsubmit=async e=>{e.preventDefault();if(busy)return;
 if(step===1){const u=parse($('#url').value);if(!u)return fail('Enter your app’s web address, like yourapp.com.',$('#url'));
  app=u.href.replace(/\/$/,'');$('#appname').textContent=$('#doneapp').textContent=u.hostname.replace(/^www\./,'')+(u.pathname.length>1?u.pathname:'');show(2);world&&world.hint();$('#who').focus({preventScroll:true});return}
 if(step!==2)return;
 const m=$('#email').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)||m.length>254)return fail('Enter an email address so we can send your matches.',$('#email'));
 busy=true;msg.textContent='';const b=$('#send');b.disabled=true;b.textContent='Saving your request';
 try{const r=await fetch(DB+'/rest/v1/creator_requests',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({app_url:app,audience:$('#who').value.trim(),email:m})});
  if(!r.ok)throw 0;$('#donemail').textContent=m;show(3);world&&world.launch();steps[2].focus({preventScroll:true})}
 catch{fail('Your request was not saved. Check your connection and press the button again.')}
 finally{busy=false;b.disabled=false;b.textContent='Send me 3 free matches'}};
// signed in to the screenshot extension: say where it went
try{if(localStorage.getItem('sb-uzslnyfrezqxnqtlwbpn-auth-token'))document.querySelector('header .ext').textContent='Open screenshot extension'}catch{}
// ---- the valley follows the scroll
const secs=[...document.querySelectorAll('.scene')],paper=document.querySelector('.paper'),tags=[...document.querySelectorAll('.tag')],narrow=innerWidth<760,STORY=narrow?[21,3,11,6,9,13,20]:[7,3,11,6,8,16,20],DROP=[0,4,5,6].map(i=>STORY[i]);const lede=document.querySelector('.sort p');let spans=[],vh=innerHeight,pt=0,ph=0;
const measure=()=>{vh=innerHeight;spans=secs.map(s=>{const t=s.offsetTop;return[t,t+Math.max(0,s.offsetHeight-vh)]});pt=paper.offsetTop;ph=paper.offsetHeight};
let sub=0;const at=y=>{for(let i=0;i<spans.length;i++){const[a,b]=spans[i];if(y<a){const p=i?spans[i-1][1]:0;return i-1+(a>p?(y-p)/(a-p):1)}if(y<=b){if(i===1)sub=b>a?(y-a)/(b-a):0;return i}}return spans.length-1};
const sync=()=>{const y=scrollY,k=at(y);if(k<1)sub=0;else if(k>1)sub=1;secs.forEach((s,i)=>s.style.setProperty('--o',Math.max(0,Math.min(1,1.25-Math.abs(k-i)*2.6)).toFixed(3)));root.style.setProperty('--shade',(k<.9||k>5.5?1:k<1.9?.9:k<4.5?.25:1));
 if(world){world.set(k,sub);world.pause(document.hidden||(y>pt+44&&y+vh<pt+ph-44))}};
const place=k=>{const vis=Math.max(0,1-Math.abs(k-1)*3),put=[],floor=vis>0?lede.getBoundingClientRect().bottom+6:0;tags.forEach((t,n)=>{const no=t.classList.contains('no');let show=vis>.3&&(no?sub>(n%2?.6:.38):sub>.8);if(vis>0){let[x,y]=world.project(STORY[n]);if(x<8||x>innerWidth-8)show=false;const w=t.offsetWidth,h=t.offsetHeight+4;x=Math.max(6,Math.min(innerWidth-w-6,x-14));y-=34;if(show){for(let g=0;g<6&&put.some(p=>x<p[0]+p[2]+4&&p[0]<x+w+4&&Math.abs(p[1]-y)<h);g++)y-=h;if(y<floor)show=false;else put.push([x,y,w])}t.style.transform=`translate(${Math.round(x)}px,${Math.round(y)}px)`}t.style.opacity=show?1:0})};
measure();addEventListener('resize',()=>{measure();sync()});addEventListener('scroll',sync,{passive:true});document.fonts&&document.fonts.ready.then(()=>{measure();sync()});new ResizeObserver(()=>{measure();sync()}).observe(paper);sync();
const boot=async()=>{const c=document.createElement('canvas');let gl;try{gl=c.getContext('webgl2')}catch{}if(!gl)return;gl.getExtension('WEBGL_lose_context')?.loseContext();
 try{const{start}=await import('/site/scene.js');world=start(document.getElementById('valley'),{story:STORY,drop:DROP});world.onframe=place;window.__valley=world;sync();requestAnimationFrame(()=>requestAnimationFrame(()=>body.classList.add('live')))}catch(e){world=null;console.warn('Valley could not start',e)}};
if(document.readyState==='complete')boot();else addEventListener('load',boot);
