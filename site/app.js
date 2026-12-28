// public key: it can only add rows to creator_requests, never read them
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
const f=document.getElementById('ask'),$=s=>f.querySelector(s),msg=$('#msg'),steps=[...f.querySelectorAll('.step')],root=document.documentElement,body=document.body;
const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches;let step=1,app='',busy=false,world=null;
// ---- request form
const show=n=>{step=n;steps.forEach(s=>s.hidden=+s.dataset.step!==n);body.classList.toggle('asking',n>1);msg.textContent=''};
const parse=v=>{v=v.trim();if(!v||/\s/.test(v)||v.length>290)return null;try{const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)&&!u.username?u:null}catch{return null}};
const fail=(t,el)=>{msg.textContent=t;el&&el.focus()};
const toForm=e=>{e&&e.preventDefault();scrollTo({top:0,behavior:quiet?'auto':'smooth'});(step===1?$('#url'):step===2?$('#email'):steps.find(x=>+x.dataset.step===step)).focus({preventScroll:true})};
$('#back').onclick=()=>{show(1);world&&world.reset();$('#url').focus()};document.querySelectorAll('main .btn,header .btn').forEach(b=>b.onclick=toForm);if(location.hash==='#url')toForm();
f.oninput=()=>{msg.textContent=''};
f.onsubmit=async e=>{e.preventDefault();if(busy)return;
 if(step===1){const u=parse($('#url').value);if(!u)return fail('Enter your app’s web address, like yourapp.com.',$('#url'));
  app=u.href.replace(/\/$/,'');$('#appname').textContent=u.hostname.replace(/^www\./,'')+(u.pathname.length>1?u.pathname:'');document.getElementById('results').hidden=true;show(2);world&&world.hint();$('#who').focus({preventScroll:true});return}
 if(step!==2)return;
 const m=$('#email').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)||m.length>254)return fail('Enter your email address, like you@yourapp.com.',$('#email'));
 busy=true;msg.textContent='';const ask={app_url:app,audience:$('#who').value.trim(),email:m};let saved=false,stop='',later=false;
 log.textContent='';show(4);steps.find(x=>x.dataset.step==='4').focus({preventScroll:true});line('Starting your search');
 try{
  const r=await fetch(DB+'/functions/v1/match',{method:'POST',headers:HEAD,body:JSON.stringify(ask)});
  if(!r.ok){const e=(await r.json().catch(()=>({}))).error;saved=e==='day_limit';later=e==='not_ready';if(e==='person_limit')stop='You have used today’s free searches. Try again tomorrow.';else if(r.status===400)stop=e;if(!saved)throw 0}
  else{let buf='',end=null;const rd=r.body.getReader(),dec=new TextDecoder();
   for(;;){const{done,value}=await rd.read();buf+=done?dec.decode():dec.decode(value,{stream:true});const rows=buf.split('\n');buf=done?'':rows.pop();for(const t of rows){if(!t.trim())continue;const x=JSON.parse(t);if(x.step)line(x.step);else end=x}if(done)break}
   if(end&&end.done&&end.creators.length){finish();world&&world.launch();setTimeout(()=>results(end),quiet?0:1500);done('Your matches are ready','They are just below. Check each channel before you write.');return}
   if(end&&end.error&&end.error!=='failed'){stop=end.error;throw 0}
   if(end)saved=true;else throw 0}
 }catch{
  if(stop){show(/link|page/i.test(stop)?1:2);busy=false;return fail(stop,/link|page/i.test(stop)?$('#url'):null)}
  if(!saved)try{saved=(await fetch(DB+'/rest/v1/creator_requests',{method:'POST',headers:{...HEAD,Prefer:'return=minimal'},body:JSON.stringify(ask)})).ok}catch{}
 }finally{busy=false}
 if(saved)done(later?'Request saved':'We’ll find these by hand',(later?'':'The instant search could not finish this one. ')+'We’ll email your 3 matches to '+m+' within 2 working days.');
 else{show(2);fail('Your request was not saved. Check your connection and press the button again.')}};
const HEAD={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},log=$('#log');
const finish=()=>log.querySelectorAll('li').forEach(l=>l.className='ok'),line=t=>{finish();const l=document.createElement('li');l.textContent=t;log.append(l)};
const done=(h,t)=>{$('#donehead').textContent=h;$('#donetext').textContent=t;show(3);steps.find(x=>x.dataset.step==='3').focus({preventScroll:true})};
// ---- results: everything from the server is added as text, never as HTML
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e},link=(u,x)=>{const a=el('a','',x);if(/^https:\/\/www\.youtube\.com\//.test(u))a.href=u;a.target='_blank';a.rel='noopener';return a};
const num=n=>n>=1000?(n/1000).toFixed(n<10000?1:0).replace('.0','')+(n>=1e6?'':'K'):String(n),ago=d=>{const n=Math.floor((Date.now()-Date.parse(d))/864e5);return n<1?'today':n===1?'yesterday':n<45?n+' days ago':Math.round(n/30)+' months ago'};
const cap=t=>t[0].toUpperCase()+t.slice(1),stats=a=>{const d=el('div','stats');for(const[b,t]of a){const p=el('p');p.append(el('b','',b),el('span','',t));d.append(p)}return d};
const results=x=>{const s=document.getElementById('results'),list=s.querySelector('.picks'),n=x.creators.length;s.querySelector('#rh').textContent=(n===1?'1 creator':n+' creators')+' for '+x.app.name;s.querySelector('.rsub').textContent=x.app.what;list.textContent='';
 for(const c of x.creators){const li=el('li','letter'),h=el('h3');h.append(link(c.url,c.name));li.append(h,stats([[c.subs===null?'Hidden':num(c.subs),'subscribers'],[cap(ago(c.last)),'last video']]),el('p','why',c.why));
  const v=el('p','proof');v.append('Matching video: ',link(c.video.url,c.video.title));li.append(v,el('p','proof','Views on recent videos: '+c.views.map(k=>k.toLocaleString('en-US')).join(', ')));
  const note=el('div','note');for(const t of c.pitch.split(/\n+/))if(t.trim())note.append(el('p','',t.trim()));const b=el('button','copy','Copy pitch');b.type='button';b.onclick=async()=>{try{await navigator.clipboard.writeText(c.pitch);b.textContent='Copied'}catch{const g=getSelection();g.selectAllChildren(note);b.textContent='Selected. Press copy.'}setTimeout(()=>b.textContent='Copy pitch',2500)};li.append(note,b);list.append(li)}
 const f=document.getElementById('full');f.disabled=false;f.textContent='I want all 25';f.onclick=async()=>{f.disabled=true;f.textContent='Saving';try{const r=await fetch(DB+'/functions/v1/match',{method:'POST',headers:HEAD,body:JSON.stringify({action:'full',token:x.token})});if(!r.ok)throw 0;f.textContent='Saved. We’ll email you.'}catch{f.disabled=false;f.textContent='Not saved. Try again'}};
 s.hidden=false;measure();sync();scrollTo({top:s.offsetTop-90,behavior:quiet?'auto':'smooth'});s.focus({preventScroll:true})};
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
 tags.forEach((t,n)=>{const no=t.classList.contains('no'),[w,h]=box[n];let show=vis>.3&&(no?sub>(n%2?.6:.38):sub>.8),[x,y]=world.project(STORY[n]);if(x<8||x>innerWidth-8)show=false;x=clamp(x-14,20,innerWidth-w-20);y-=34;let up=0;
  if(show){for(let g=0;g<6&&put.some(p=>x<p[0]+p[2]+4&&p[0]<x+w+4&&Math.abs(p[1]-y+up)<h);g++)up+=h;if(y-up<floor)show=false;else put.push([x,y-up,w])}
  if(show)lift[n]=lift[n]===null?up:lift[n]+(up-lift[n])*.12;t.style.transform=`translate3d(${x.toFixed(2)}px,${(y-(lift[n]||0)).toFixed(2)}px,0)`;const v=show?1:0;if(t._o!==v||!v){t._o=v;t.style.opacity=v}})};
measure();addEventListener('resize',()=>{measure();sync()});addEventListener('scroll',sync,{passive:true});document.addEventListener('visibilitychange',sync);document.fonts&&document.fonts.ready.then(()=>{measure();sync()});new ResizeObserver(()=>{measure();sync()}).observe(paper);sync();
const boot=async()=>{const c=document.createElement('canvas');let gl;try{gl=c.getContext('webgl2')}catch{}if(!gl)return;gl.getExtension('WEBGL_lose_context')?.loseContext();
 try{const{start}=await import('/site/scene.js?v=5');const w=await start(document.getElementById('valley'),{story:STORY,drop:DROP});world=w;sync();w.snap();w.onframe=place;window.__valley=w;requestAnimationFrame(()=>requestAnimationFrame(()=>body.classList.add('live')))}catch(e){world=null;console.warn('Valley could not start',e)}};
if(document.readyState==='complete')boot();else addEventListener('load',boot);
