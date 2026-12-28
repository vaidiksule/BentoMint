// public key: it can only add rows to creator_requests, never read them
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)],still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mp=(x,a,b)=>cl((x-a)/(b-a)),ez=x=>1-(1-x)**3,io=x=>x<.5?4*x**3:1-(-2*x+2)**3/2,OUT='cubic-bezier(.16,1,.3,1)';
const spr=(z,T)=>{const wd=Math.PI/T,w=wd/Math.sqrt(1-z*z);return t=>1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))};
// signed in to the screenshot extension: say where it went
try{if(localStorage.getItem('sb-uzslnyfrezqxnqtlwbpn-auth-token'))$$('.ext').forEach(a=>a.textContent='Open screenshot extension')}catch{}

// ================= the request sheet
const dlg=$('#sheet'),f=$('#ask'),q=s=>$(s,f),msg=q('#msg'),steps=$$('.step',f),log=q('#log');let step=1,app='',busy=false;
const HEAD={apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'};
const show=n=>{step=n;steps.forEach(s=>s.hidden=+s.dataset.step!==n);dlg.classList.toggle('wide',n===5);dlg.scrollTop=0;msg.textContent='';steps.find(s=>+s.dataset.step===n).append(msg)};
const parse=v=>{v=v.trim();if(!v||/\s/.test(v)||v.length>290)return null;try{const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)&&!u.username?u:null}catch{return null}};
const BAD='Enter your app’s web address, like yourapp.com.';
const fail=(t,el)=>{msg.textContent=t;const b=steps.find(s=>+s.dataset.step===step).querySelector('.bt');b&&b.before(msg);el&&el.focus()},focusStep=n=>steps.find(s=>+s.dataset.step===n).focus({preventScroll:true});
const open=()=>{if(!dlg.open)dlg.showModal()},take=u=>{app=u.href.replace(/\/$/,'');q('#appname').textContent=u.hostname.replace(/^www\./,'')+(u.pathname.length>1?u.pathname:'');show(2);open();q('#who').focus({preventScroll:true})};
$$('.ask').forEach(a=>{const i=$('input',a),er=a.nextElementSibling;a.onsubmit=e=>{e.preventDefault();if(busy){open();return}const u=parse(i.value);if(!u){er.textContent=BAD;i.focus();return}er.textContent='';take(u)};i.oninput=()=>er.textContent=''});
$$('[data-start]').forEach(b=>b.onclick=e=>{e.preventDefault();if(!busy&&step!==5&&step!==2)show(1);open();if(step===1)q('#url').focus({preventScroll:true})});
$('.xb',dlg).onclick=()=>dlg.close();dlg.onclick=e=>{if(e.target===dlg)dlg.close()};q('#back').onclick=()=>{show(1);q('#url').value=app.replace(/^https:\/\//,'');q('#url').focus()};$$('.again',f).forEach(b=>b.onclick=()=>dlg.close());
if(location.hash==='#url'){show(1);open()}
f.oninput=()=>{msg.textContent=''};
const finish=()=>$$('li',log).forEach(l=>l.className='ok'),line=t=>{finish();const l=document.createElement('li');l.textContent=t;log.append(l)};
const done=(h,t)=>{q('#donehead').textContent=h;q('#donetext').textContent=t;show(3);focusStep(3);if(!still)q('.tick').animate([{transform:'scale(.2) rotate(-25deg)',opacity:0},{transform:'scale(1.14)',opacity:1,offset:.6},{transform:'none'}],560)};
f.onsubmit=async e=>{e.preventDefault();if(busy)return;
 if(step===1){const u=parse(q('#url').value);return u?take(u):fail(BAD,q('#url'))}
 if(step!==2)return;
 const m=q('#email').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)||m.length>254)return fail('Enter your email address, like you@yourapp.com.',q('#email'));
 busy=true;const ask={app_url:app,audience:q('#who').value.trim(),email:m};let saved=false,stop='',later=false;
 log.textContent='';show(4);focusStep(4);line('Starting your search');
 try{
  const r=await fetch(DB+'/functions/v1/match',{method:'POST',headers:HEAD,body:JSON.stringify(ask)});
  if(!r.ok){const e=(await r.json().catch(()=>({}))).error;saved=e==='day_limit';later=e==='not_ready';if(e==='person_limit')stop='You have used today’s free searches. Try again tomorrow.';else if(r.status===400)stop=e;if(!saved)throw 0}
  else{let buf='',end=null;const rd=r.body.getReader(),dec=new TextDecoder();
   for(;;){const{done,value}=await rd.read();buf+=done?dec.decode():dec.decode(value,{stream:true});const rows=buf.split('\n');buf=done?'':rows.pop();for(const t of rows){if(!t.trim())continue;const x=JSON.parse(t);if(x.step)line(x.step);else end=x}if(done)break}
   if(end&&end.done&&end.creators.length){finish();if(!still)await new Promise(r=>setTimeout(r,700));results(end);open();return}
   if(end&&end.error&&end.error!=='failed'){stop=end.error;throw 0}
   if(end)saved=true;else throw 0}
 }catch{
  if(stop){const one=/link|page/i.test(stop);show(one?1:2);if(one)q('#url').value=app.replace(/^https:\/\//,'');busy=false;return fail(stop,one?q('#url'):null)}
  if(!saved)try{saved=(await fetch(DB+'/rest/v1/creator_requests',{method:'POST',headers:{...HEAD,Prefer:'return=minimal'},body:JSON.stringify(ask)})).ok}catch{}
 }finally{busy=false}
 if(saved)done(later?'Got it!':'We’ll find these by hand.',(later?'':'The instant search could not finish this one. ')+'We’ll email your 3 matches to '+m+' within 2 working days.');
 else{show(2);fail('Your request was not saved. Check your connection and press the button again.')}};
// results: everything from the server is added as text, never as HTML
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e},link=(u,x)=>{const a=el('a','',x);if(/^https:\/\/www\.youtube\.com\//.test(u))a.href=u;a.target='_blank';a.rel='noopener';return a};
const num=n=>n>=1000?(n/1000).toFixed(n<10000?1:0).replace('.0','')+'K':String(n),ago=d=>{const n=Math.floor((Date.now()-Date.parse(d))/864e5);return n<1?'Today':n===1?'Yesterday':n<45?n+' days ago':Math.round(n/30)+' months ago'};
const stats=a=>{const d=el('div','stats');for(const[b,t]of a){const p=el('p');p.append(el('b','',b),el('span','',t));d.append(p)}return d};
const results=x=>{const list=q('.picks'),n=x.creators.length;q('#rh').textContent=(n===1?'1 creator':n+' creators')+' for '+x.app.name;q('#rs').textContent=x.app.what;list.textContent='';
 for(const c of x.creators){const li=el('li'),h=el('h3');h.append(link(c.url,c.name));const v=el('p','proof');v.append('Matching video: ',link(c.video.url,c.video.title));
  const note=el('div','note');for(const t of c.pitch.split(/\n+/))if(t.trim())note.append(el('p','',t.trim()));const b=el('button','bt','Copy pitch');b.type='button';b.onclick=async()=>{try{await navigator.clipboard.writeText(c.pitch);b.textContent='Copied'}catch{getSelection().selectAllChildren(note);b.textContent='Selected. Press copy.'}setTimeout(()=>b.textContent='Copy pitch',2500)};
  li.append(h,stats([[c.subs===null?'Hidden':num(c.subs),'subscribers'],[ago(c.last),'last video']]),el('p','',c.why),v,el('p','proof','Views on recent videos: '+c.views.map(k=>k.toLocaleString('en-US')).join(', ')),note,b);list.append(li)}
 const b=q('#full');b.disabled=false;b.textContent='I want all 25';b.onclick=async()=>{b.disabled=true;b.textContent='Saving';try{const r=await fetch(DB+'/functions/v1/match',{method:'POST',headers:HEAD,body:JSON.stringify({action:'full',token:x.token})});if(!r.ok)throw 0;b.textContent='Saved. We’ll email you.'}catch{b.disabled=false;b.textContent='Not saved. Try again'}};
 show(5);focusStep(5)};

// ================= hero: words rise once, then the kind of app rolls
if(!still){$$('.hr .l>span').forEach((e,i)=>e.animate([{transform:'translateY(112%) rotate(3deg)'},{transform:'none'}],{duration:1150,delay:80+i*95,easing:OUT,fill:'backwards'}));$$('.hr .in1').forEach((e,i)=>e.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:1000,delay:480+i*110,easing:OUT,fill:'backwards'}));$('#hp').animate([{transform:'translateY(60vh) rotate(9deg)'},{transform:'none'}],{duration:1500,delay:180,easing:OUT,fill:'backwards'})}
const rl=$('.rl');for(const w of['AI tool.','extension.']){const b=el('b','',w);b.setAttribute('aria-hidden','true');rl.append(b)}const W=$$('b',rl);let wi=0;const fit=()=>rl.style.width=W[wi].offsetWidth+'px';W.forEach((b,i)=>{if(i)b.style.transform='translateY(130%)'});fit();document.fonts?.ready.then(fit);
if(!still)setInterval(()=>{if(document.hidden||scrollY>innerHeight)return;const a=W[wi];wi=(wi+1)%W.length;const b=W[wi],o={duration:800,easing:OUT,fill:'forwards'};a.animate([{transform:'none'},{transform:'translateY(-130%)'}],o);b.animate([{transform:'translateY(130%)'},{transform:'none'}],o);fit()},2600);
// the hero chat plays by itself; every name in it is made up
const ct=$('#hp .ct'),wait=x=>new Promise(r=>setTimeout(r,x)),pop=(h,c='b')=>{const d=document.createElement('div');d.className=c;d.innerHTML=h;ct.append(d);if(!still)d.animate([{transform:'scale(.5)',opacity:0},{transform:'scale(1.03)',opacity:1,offset:.7},{transform:'none'}],{duration:460,easing:'ease-out'});return d};
const DOTS=['f','x f','f','x f','x f','f','x f'],card=(a,n,t)=>`<span class="av">${a}</span><span><b>${n}</b><small>${t}</small></span>`,M3=[['M','Maya','12K subscribers. Posted yesterday.'],['T','Theo','4K subscribers. Posted today.'],['I','Ines','31K subscribers. Posted yesterday.']];
const chk=d=>`Checking 7 channels<div class="st">${DOTS.map(x=>`<i class="${d?x:''}"></i>`).join('')}</div><span>${d?'3 are worth your email.':'Reading their latest videos'}</span>`;
(async()=>{if(still){pop('tidytabs.app','b me');pop(chk(1));M3.forEach(m=>pop(card(...m),'mc'));return}
 for(;;){while(scrollY>innerHeight)await wait(600);ct.textContent='';await wait(1300);pop('tidytabs.app','b me');await wait(800);const d=pop(chk(0)),I=$$('i',d);await wait(600);for(let i=0;i<7;i++){I[i].className=DOTS[i];await wait(190)}await wait(250);d.lastChild.textContent='3 are worth your email.';await wait(650);for(const m of M3){pop(card(...m),'mc');await wait(330)}await wait(700);pop('Your 3 pitches are ready.');await wait(4200);await ct.animate([{opacity:1},{opacity:0}],{duration:400}).finished}})();

// ================= one line that lights up as you read
const sy=$('#say');sy.innerHTML=sy.textContent.split(' ').map(w=>`<span>${w}</span>`).join(' ');const SW=$$('span',sy);
// ================= story: scroll is the play head
const sr=$('.sr'),TX=$$('.tx div'),sp=$('#sp'),scr=$('.sc',sp),ty=$('#ty'),g2=$('.go2',sp),R=$$('.r',sp),pp=$('.pp',sp),B=$$('.b',pp),fy=$('.fd.y'),fg=$('.fd.g'),nu=$('.nu'),val=$('.fd.g img'),URLT='tidytabs.app';let lt0=-1;
const bub=(e,x)=>{e.style.transform=`scale(${.6+.4*x})`;e.style.opacity=mp(x,0,.45)},WIN=[[-.1,.17],[.235,.445],[.505,.64]];
const story=p=>{
 TX.forEach((t,i)=>{const[a,b]=WIN[i],x=mp(p,a,a+.045)*(1-mp(p,b,b+.045)),d=p<(a+b)/2?1:-1;t.style.opacity=x;t.style.transform=`translateY(${(1-x)*46*d}px)`});
 const n=Math.round(mp(p,.005,.1)*URLT.length);if(n!==lt0){ty.textContent=URLT.slice(0,n);lt0=n}g2.style.transform=`scale(${1-.07*Math.sin(mp(p,.125,.165)*Math.PI)})`;scr.style.transform=`translateY(${-101*io(mp(p,.17,.235))}%)`;
 R.forEach((r,i)=>{const no=!r.classList.contains('k'),a=.25+i*.021;r.style.setProperty('--o',mp(p,a,a+.02));if(no){const s=ez(mp(p,a+.02,a+.05));r.style.setProperty('--s',s);r.style.opacity=1-.62*s}else r.style.transform=`scale(${1+.035*Math.sin(mp(p,a+.01,a+.05)*Math.PI)})`});
 pp.style.transform=`translateX(${101*(1-io(mp(p,.44,.505)))}%)`;bub(B[0],ez(mp(p,.5,.535)));bub(B[1],ez(mp(p,.545,.58)));bub(B[2],ez(mp(p,.595,.63)));
 const y=io(mp(p,.655,.75)),g=io(mp(p,.85,.94)),r=sp.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height*.6;
 fy.style.clipPath=`circle(${y*150}vmax at ${cx}px ${cy}px)`;nu.style.transform=`scale(${.55+.45*ez(mp(p,.67,.8))})`;fg.style.clipPath=`circle(${g*150}vmax at 50% 62%)`;fg.lastElementChild.style.transform=`translateY(${(1-ez(mp(p,.88,.97)))*70}px)`;val.style.transform=`scale(${1.22-.18*ez(mp(p,.85,1))})`;
 sp.style.transform=`rotate(${(1-mp(p,0,.2))*-3}deg)`};
const dt=$('.dt'),DT=$$('button',dt),cu=$('.cu'),DP=[.1,.39,.63,.8,1];let di=-1,ly=-1,lt=0;
DT.forEach((b,i)=>b.onclick=()=>scrollTo({top:sr.getBoundingClientRect().top+scrollY+DP[i]*(sr.offsetHeight-innerHeight),behavior:still?'auto':'smooth'}));
const mark=(p,r)=>{const n=p<.2?0:p<.475?1:p<.7?2:p<.89?3:4;if(n!==di){DT.forEach((b,i)=>{b.classList.toggle('on',i===n);i===n?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current')});dt.classList.toggle('w1',n===4);di=n}
 const t=performance.now();if(Math.abs(scrollY-ly)>1){ly=scrollY;lt=t}cu.classList.toggle('on',t-lt>1100&&r.top<=2&&p<.95)};

// ================= what you get: a small working app
const IC=['M224 120v96a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8v-52a4 4 0 0 0-4-4h-40a4 4 0 0 0-4 4v52a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-96a16 16 0 0 1 4.700-11.300l80-80a16 16 0 0 1 22.600 0l80 80A16 16 0 0 1 224 120z','M128 24a104 104 0 1 0 0 208 104 104 0 0 0 0-208zm49 84-56 56a10 10 0 0 1-14 0l-28-28a10 10 0 0 1 14-14l21 21 49-49a10 10 0 0 1 14 14z','M224 48H32a8 8 0 0 0-8 8v136a16 16 0 0 0 16 16h176a16 16 0 0 0 16-16V56a8 8 0 0 0-8-8zM128 142 54 74a7 7 0 0 1 9-10l65 60 65-60a7 7 0 0 1 9 10z'];
const pns=$('#pns'),br=$('.br'),bi=$('i',br),r3=(a,b,c)=>`<div class="rw"><i>${a}</i>${b}<u>${c}</u></div>`;
const PN=[`<h4>Tidy Tabs</h4><div class="n">3</div><div class="t">creators worth your email</div><div class="sh"><div class="ye">Maya<b>12K</b></div>${r3('T','Theo','4K')}${r3('I','Ines','31K')}</div>`,`<h4 style="padding-bottom:.6em">Maya’s channel</h4><div class="sh">${[['1','Last video','Yesterday'],['2','Recent views','4,200'],['3','Shows tools','Yes'],['4','Like your app','2 videos']].map(x=>r3(...x)).join('')}<div class="ye" style="background:var(--g);color:#fff;justify-content:center;margin-top:.7em">Worth your email</div></div>`,`<h4 style="padding-bottom:.6em">Your pitch</h4><div class="sh"><div class="b">Hi Maya, in your video on closing 100 tabs you did it all by hand.</div><div class="b">I made Tidy Tabs. It groups them in one click. Want free access to try it?</div><div class="ye" style="justify-content:center">Copy pitch</div></div>`];
const slide=(e,a,b,w)=>{e.style.transform=`translateX(${b}px)`;if(still||a===b)return;const fn=spr(.69,.3),k=[];let p=0;for(let i=0;i<=44;i++){const x=i===44?1:fn(i/44*.62),v=i===44?0:Math.min(.12,Math.abs(x-p)*1.3);p=x;k.push({transform:`translateX(${a+(b-a)*x}px) scale(${1+v},${1-v*.45})`})}e.animate(k,620)};
let ti=0,hand=0;br.insertAdjacentHTML('beforeend',['Matches','Checks','Pitch'].map((l,i)=>`<button type="button"${i?'':' class="on"'}><svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="${IC[i]}"/></svg>${l}</button>`).join(''));const mk=i=>{const e=el('div','pn');e.innerHTML=PN[i];pns.append(e);return e};let cur=mk(0);
const TB=$$('button',br),tab=i=>{if(i===ti)return;const d=i>ti?1:-1,w=bi.offsetWidth;slide(bi,ti*w,i*w);ti=i;TB.forEach((b,j)=>b.classList.toggle('on',j===i));const o=cur;cur=mk(i);const e={duration:still?1:460,easing:'cubic-bezier(.22,.9,.24,1)',fill:'both'};cur.animate([{transform:`translateX(${d*100}%)`},{transform:'none'}],e);o.animate([{transform:'none'},{transform:`translateX(${-d*100}%)`}],e).onfinish=()=>o.remove()};
TB.forEach((b,i)=>b.onclick=()=>{hand=1;tab(i)});let seen=false;new IntersectionObserver(x=>seen=x[0].isIntersecting,{threshold:.4}).observe($('#ow'));if(!still)setInterval(()=>{if(seen&&!hand&&!document.hidden)tab((ti+1)%3)},3000);
// price steps grow, messages land
if(!still){const ob=new IntersectionObserver(x=>x.forEach(e=>{if(!e.isIntersecting)return;ob.unobserve(e.target);const i=e.target.dataset.i;e.target.animate(i?[{transform:'scaleY(.25)',opacity:0},{transform:'scaleY(1.03)',opacity:1,offset:.7},{transform:'none'}]:[{transform:'translateY(50px) scale(.8)',opacity:0},{transform:'translateY(-4px) scale(1.02)',opacity:1,offset:.7},{transform:'none'}],{duration:760,delay:(+i||0)*120,easing:'cubic-bezier(.22,.9,.24,1)',fill:'backwards'})}),{threshold:.3});$$('.pg div').forEach((e,i)=>{e.dataset.i=i;ob.observe(e)});$$('.cd .mg').forEach(e=>ob.observe(e))}

// ================= one loop, eased, only transforms
const nv=$('.nv'),SE=$$('[data-t]'),CD=$$('.cd'),RG=$$('.rg');let p0=-1,lit=-1,mx=0,my=0,qx=0,qy=0,T0=0;
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}},{passive:true});
const vis=e=>{const r=e.getBoundingClientRect();return r.bottom>-100&&r.top<innerHeight+100?r:null};
const loop=t=>{requestAnimationFrame(loop);const H=innerHeight,dtm=Math.min(60,t-T0||16);T0=t;if(dlg.open)return;
 for(const s of SE){const r=s.getBoundingClientRect();if(r.top<=44&&r.bottom>44){let l=s.dataset.t==='l';if(s===sr)l=p0<.88;nv.classList.toggle('li',l)}}
 const a=vis(sy);if(a){const k=Math.round(mp(H*.82-a.top,0,a.height+H*.25)*SW.length);if(k!==lit){SW.forEach((e,i)=>e.classList.toggle('on',i<k));lit=k}}
 const r=vis(sr);if(r){const p=cl(-r.top/(r.height-H));if(p0<0||still)p0=p;const o=p0;p0+=(p-p0)*(1-Math.exp(-dtm/110));if(Math.abs(p-p0)<.0002)p0=p;if(o!==p0||!story.on){story(p0);story.on=1}mark(p0,r)}else p0=sr.getBoundingClientRect().top>0?0:1;
 if(!still){qx+=(mx-qx)*.06;qy+=(my-qy)*.06;RG.forEach(g=>{const b=vis(g.parentElement);if(!b)return;const s=t/1000,d=(b.top+b.height/2-H/2)/H;[...g.children].forEach((c,i)=>{c.style.transform=`translate(${qx*(i+1)*16}px,${qy*(i+1)*16-d*(i+1)*34}px) scale(${1+Math.sin(s*.7-i*.9)*.012})`})});
  CD.forEach((c,i)=>{const n=CD[i+1];if(!n)return;const x=mp(n.getBoundingClientRect().top,H*.95,H*.12);c.style.transform=`scale(${1-x*.055})`})}};
addEventListener('resize',()=>{fit();story.on=0;const w=bi.offsetWidth;bi.style.transform=`translateX(${ti*w}px)`});story(0);requestAnimationFrame(loop);
