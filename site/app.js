// public key: it can only add rows to creator_requests, never read them
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
const f=document.getElementById('ask'),$=s=>f.querySelector(s),msg=$('#msg'),steps=[...f.querySelectorAll('.step')],root=document.documentElement,body=document.body;
const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches;let step=1,app='',busy=false,world=null;
// ---- request form
const show=n=>{step=n;steps.forEach(s=>s.hidden=+s.dataset.step!==n);msg.textContent=''};
const parse=v=>{v=v.trim();if(!v||/\s/.test(v)||v.length>290)return null;try{const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)&&!u.username?u:null}catch{return null}};
const fail=(t,el)=>{msg.textContent=t;el&&el.focus()};
const toForm=e=>{e&&e.preventDefault();scrollTo({top:0,behavior:quiet?'auto':'smooth'});(step===1?$('#url'):step===2?$('#email'):steps[2]).focus({preventScroll:true})};
$('#back').onclick=()=>{show(1);world&&world.reset();$('#url').focus()};document.querySelectorAll('main .btn,header .btn').forEach(b=>b.onclick=toForm);if(location.hash==='#url')toForm();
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
try{if(localStorage.getItem('sb-uzslnyfrezqxnqtlwbpn-auth-token'))document.querySelectorAll('.ext').forEach(a=>a.textContent='Open screenshot extension')}catch{}
const menu=document.getElementById('menu');menu.onclick=e=>{if(e.target.closest('a'))menu.hidePopover?.()};
// ---- one eased value moves the camera, the light and the words together
const secs=[...document.querySelectorAll('.scene')],pins=secs.map(s=>s.firstElementChild),paper=document.querySelector('.paper'),shade=document.querySelector('.shade'),tags=[...document.querySelectorAll('.tag')],narrow=innerWidth<760,STORY=narrow?[21,3,11,6,9,13,20]:[7,3,11,6,8,16,20],DROP=[0,4,5,6].map(i=>STORY[i]),SHADE=[1,.9,.3,.25,.3,1,1],lede=document.querySelector('.sort p');
let spans=[],vh=innerHeight,pt=0,ph=0,floorY=0,box=[];const lift=tags.map(()=>null),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const measure=()=>{vh=innerHeight;spans=secs.map((s,i)=>{const a=s.offsetTop,b=a+Math.max(0,s.offsetHeight-vh),d=b>a?.1:0;return{a,b,lo:i?i-d:0,hi:i+d}});pt=paper.offsetTop;ph=paper.offsetHeight;floorY=lede.offsetTop+lede.offsetHeight+6;box=tags.map(t=>[t.offsetWidth,t.offsetHeight+4])};
// the camera keeps drifting while a section is held, so the page never stops dead
const at=y=>{for(let i=0;i<spans.length;i++){const s=spans[i];if(y<s.a){const p=spans[i-1];return p?p.hi+(s.lo-p.hi)*(s.a>p.b?(y-p.b)/(s.a-p.b):1):0}if(y<=s.b)return s.b>s.a?s.lo+(s.hi-s.lo)*(y-s.a)/(s.b-s.a):i}return spans.length-1};
const paint=k=>{pins.forEach((p,i)=>{const d=k-i,o=clamp(1.3-Math.abs(d)*2.6),v=o.toFixed(3);if(p._o!==v){p._o=v;p.style.opacity=v}if(o>0&&!quiet)p.style.transform=`translate3d(0,${(-d*70).toFixed(2)}px,0)`});const i=Math.min(5,Math.floor(k)),v=(SHADE[i]+(SHADE[i+1]-SHADE[i])*(k-i)).toFixed(3);if(shade._o!==v){shade._o=v;shade.style.opacity=v}};
const sync=()=>{const y=scrollY,k=at(y),s=spans[1];body.classList.toggle('past',y>vh*.7);if(world){world.set(k,clamp((y-s.a)/(s.b-s.a||1)));world.pause(document.hidden||(y>pt+44&&y+vh<pt+ph-44))}else paint(k)};
const place=k=>{paint(k);const vis=Math.max(0,1-Math.abs(k-1)*3),put=[];if(!vis){if(place.on){place.on=0;tags.forEach((t,n)=>{t.style.opacity=0;lift[n]=null})}return}place.on=1;
 const y0=scrollY,s=spans[1],sub=clamp((y0-s.a)/(s.b-s.a||1)),floor=floorY+(y0<s.a?s.a-y0:y0>s.b?s.b-y0:0);
 tags.forEach((t,n)=>{const no=t.classList.contains('no'),[w,h]=box[n];let show=vis>.3&&(no?sub>(n%2?.6:.38):sub>.8),[x,y]=world.project(STORY[n]);if(x<8||x>innerWidth-8)show=false;x=clamp(x-14,6,innerWidth-w-6);y-=34;let up=0;
  if(show){for(let g=0;g<6&&put.some(p=>x<p[0]+p[2]+4&&p[0]<x+w+4&&Math.abs(p[1]-y+up)<h);g++)up+=h;if(y-up<floor)show=false;else put.push([x,y-up,w])}
  if(show)lift[n]=lift[n]===null?up:lift[n]+(up-lift[n])*.12;t.style.transform=`translate3d(${x.toFixed(2)}px,${(y-(lift[n]||0)).toFixed(2)}px,0)`;const v=show?1:0;if(t._o!==v||!v){t._o=v;t.style.opacity=v}})};
measure();addEventListener('resize',()=>{measure();sync()});addEventListener('scroll',sync,{passive:true});document.addEventListener('visibilitychange',sync);document.fonts&&document.fonts.ready.then(()=>{measure();sync()});new ResizeObserver(()=>{measure();sync()}).observe(paper);sync();
const boot=async()=>{const c=document.createElement('canvas');let gl;try{gl=c.getContext('webgl2')}catch{}if(!gl)return;gl.getExtension('WEBGL_lose_context')?.loseContext();
 try{const{start}=await import('/site/scene.js?v=3');const w=await start(document.getElementById('valley'),{story:STORY,drop:DROP});world=w;sync();w.snap();w.onframe=place;window.__valley=w;requestAnimationFrame(()=>requestAnimationFrame(()=>body.classList.add('live')))}catch(e){world=null;console.warn('Valley could not start',e)}};
if(document.readyState==='complete')boot();else addEventListener('load',boot);
