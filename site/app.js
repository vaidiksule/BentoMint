// public key: it can only add rows, never read them
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
// running on your own computer: show everything, send nothing
const PREVIEW=/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname)||/claudeusercontent|claude\.ai/.test(location.hostname);
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)],still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mp=(x,a,b)=>cl((x-a)/(b-a)),ez=x=>1-(1-x)**3,io=x=>x<.5?4*x**3:1-(-2*x+2)**3/2,OUT='cubic-bezier(.16,1,.3,1)';
const spr=(z,T)=>{const wd=Math.PI/T,w=wd/Math.sqrt(1-z*z);return t=>1-Math.exp(-z*w*t)*(Math.cos(wd*t)+z*w/wd*Math.sin(wd*t))};
// signed in to the screenshot extension: say where it went
try{if(localStorage.getItem('sb-uzslnyfrezqxnqtlwbpn-auth-token'))$$('.ext').forEach(a=>a.textContent='Open screenshot extension')}catch{}

// ================= the campaign: sliders on the page and the form share these numbers
const BUD=[0,300,500,1000],usd=n=>'$'+n.toLocaleString('en-US'),nv=$('#nv'),nb=$('#nb'),fv=$('#fv'),fb=$('#fb'),PC=$$('.pc span'),tt=$('#tt');let shown=200,cnt=0;
const NOTE=$('#nbn').innerHTML,FREE='Some small creators cover a product just for free access. Many will say no, so finding a yes is harder.';
const price=v=>{const from=shown,t0=performance.now();cancelAnimationFrame(cnt);if(still||from===v){shown=v;tt.textContent=usd(v);return}const go=t=>{const x=ez(cl((t-t0)/480));shown=Math.round(from+(v-from)*x);tt.textContent=usd(shown);if(x<1)cnt=requestAnimationFrame(go)};cnt=requestAnimationFrame(go)};
const draw=()=>{const n=+nv.value,b=BUD[+nb.value],vs=n+(n===1?' video':' videos');nv.style.setProperty('--f',(n-1)/4*100+'%');nb.style.setProperty('--f',nb.value/3*100+'%');$('#nvo').textContent=n;$('#nbo').textContent=b?usd(b):'Free';nb.setAttribute('aria-valuetext',b?'Up to '+usd(b):'Free access');PC.forEach((e,i)=>e.classList.toggle('on',i<n));price(n*200);$('#ttn').textContent=`for ${vs}, once`;$('#tl').textContent=n>1?'To the creators':'To the creator';$('#tc').textContent=b?'Up to '+usd(b*n):'Free access';$('#nbn').innerHTML=b?NOTE:FREE;if(fv){fv.value=n;fb.value=b;$('#sm1').textContent=b?`${vs}. Creators are paid separately, up to ${usd(b*n)} in total.`:`${vs}. Creators get free access.`;$('#sm2').textContent=usd(n*200)}};
nv.oninput=nb.oninput=draw;if(fv){fv.onchange=()=>{nv.value=fv.value;draw()};fb.onchange=()=>{nb.value=BUD.indexOf(+fb.value);draw()}}draw();
const WAIT=!fv; // no campaign fields on the page: this is the waitlist

// ================= the form
const dlg=$('#sheet'),f=$('#ask'),q=s=>$(s,f),msg=q('#msg'),steps=$$('.step',f);let step=1,app='',busy=false;
const show=n=>{step=n;steps.forEach(s=>s.hidden=+s.dataset.step!==n);dlg.scrollTop=0;msg.textContent='';steps.find(s=>+s.dataset.step===n).append(msg)};
const parse=v=>{v=v.trim();if(!v||/\s/.test(v)||v.length>290)return null;try{const u=new URL(/^https?:\/\//i.test(v)?v:'https://'+v);return /^https?:$/.test(u.protocol)&&/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)&&!u.username?u:null}catch{return null}};
const BAD='Enter your app’s web address, like yourapp.com.';
const fail=(t,el)=>{msg.textContent=t;const b=steps.find(s=>+s.dataset.step===step).querySelector('.bt');b&&b.before(msg);el&&el.focus()},focusStep=n=>steps.find(s=>+s.dataset.step===n).focus({preventScroll:true});
const open=()=>{if(!dlg.open)dlg.showModal()},take=u=>{app=u.href.replace(/\/$/,'');q('#appname').textContent=u.hostname.replace(/^www\./,'')+(u.pathname.length>1?u.pathname:'');show(2);open();focusStep(2)};
const start=()=>{if(!busy){if(step===3){app='';show(1)}else if(step!==2)show(1)}open();if(step===1)q('#url').focus({preventScroll:true})};
$$('.ask').forEach(a=>{const i=$('input',a),er=a.nextElementSibling;a.onsubmit=e=>{e.preventDefault();if(busy){open();return}const u=parse(i.value);if(!u){er.textContent=BAD;i.focus();return}er.textContent='';take(u)};i.oninput=()=>er.textContent=''});
$$('[data-start]').forEach(b=>b.onclick=e=>{e.preventDefault();start()});$('#bk').onclick=start;
$('.xb',dlg).onclick=()=>dlg.close();dlg.onclick=e=>{if(e.target===dlg)dlg.close()};q('#back').onclick=()=>{show(1);q('#url').value=app.replace(/^https:\/\//,'');q('#url').focus()};$$('.again',f).forEach(b=>b.onclick=()=>dlg.close());
if(location.hash==='#url')start();
f.oninput=()=>{msg.textContent=''};
const done=(h,t)=>{const gd=q('#godash');if(gd)gd.hidden=PREVIEW;q('#donehead').textContent=h;q('#donetext').textContent=t;show(3);focusStep(3);if(!still)q('.tick').animate([{transform:'scale(.2) rotate(-25deg)',opacity:0},{transform:'scale(1.14)',opacity:1,offset:.6},{transform:'none'}],560)};
const post=(t,b)=>fetch(DB+'/rest/v1/'+t,{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(b)});
f.onsubmit=async e=>{e.preventDefault();if(busy)return;
 if(step===1){const u=parse(q('#url').value);return u?take(u):fail(BAD,q('#url'))}
 if(step!==2)return;
 const m=q('#email').value.trim(),about=q('#who').value.trim();
 if(WAIT){if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)||m.length>254)return fail('Enter your email address, like you@yourapp.com.',q('#email'));
  if(PREVIEW)return done('Preview only.','This copy runs on your computer, so nothing was sent.');
  busy=true;const s=q('#send'),label=s.textContent,c=window.bmSource?.()||{};s.disabled=true;s.textContent='Joining';let r=null;
  try{r=await post('rpc/join_waitlist',{p_email:m,p_product:app,p_brief:about,p_source:c.source||'',p_referrer:c.referrer||'',p_landing:c.landing||'/'})}catch{}
  busy=false;s.disabled=false;s.textContent=label;
  return r?.ok?done('You’re on the list!',`We’ll email ${m} when we open. Waitlist founders get in first.`):fail('That didn’t save. Check your connection and press the button again.')}
 const docs=q('#docs').value.trim(),n=+fv.value,b=+fb.value;
 if(about.length<3)return fail('Tell us who your product is for.',q('#who'));
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m)||m.length>254)return fail('Enter your email address, like you@yourapp.com.',q('#email'));
 if(PREVIEW)return done('Preview only.','This copy runs on your computer, so nothing was sent. On the live site, the campaign is saved and this screen confirms it.');
 busy=true;const s=q('#send'),label=s.textContent;s.disabled=true;s.textContent='Sending';let ok=false;
 try{ok=(await post('campaigns',{app_url:app,email:m,videos:n,creator_budget:b,about,docs})).ok}catch{}
 busy=false;s.disabled=false;s.textContent=label;
 ok?done('Got it!',`We’ll look at your product and email ${m} within 2 working days. If that’s a Google account, you can follow your campaign in the dashboard.`):fail('Your campaign was not saved. Check your connection and press the button again.')};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};

// ================= hero: words rise, the sun comes up, birds bring letters out of the valley
if(!still){$$('.hr .l>span').forEach((e,i)=>e.animate([{transform:'translateY(112%) rotate(3deg)'},{transform:'none'}],{duration:1150,delay:80+i*95,easing:OUT,fill:'backwards'}));$$('.hr .in1').forEach((e,i)=>e.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:1000,delay:420+i*110,easing:OUT,fill:'backwards'}))}
const rl=$('.rl');for(const w of['AI tool','extension','SaaS']){const b=el('b','',w);b.setAttribute('aria-hidden','true');rl.append(b)}const W=$$('b',rl);let wi=0;const fit=()=>rl.style.width=W[wi].offsetWidth+'px';W.forEach((b,i)=>{if(i)b.style.transform='translateY(130%)'});fit();document.fonts?.ready.then(fit);
if(!still)setInterval(()=>{if(document.hidden||scrollY>innerHeight)return;const a=W[wi];wi=(wi+1)%W.length;const b=W[wi],o={duration:800,easing:OUT,fill:'forwards'};a.animate([{transform:'none'},{transform:'translateY(-130%)'}],o);b.animate([{transform:'translateY(130%)'},{transform:'none'}],o);fit()},2600);
const ART='/site/art/',pic=(n,c)=>`<picture${c?` class="${c}"`:''}><source srcset="${ART}${n}.avif" type="image/avif"><img src="${ART}${n}.webp" alt=""></picture>`,bird=()=>{const b=el('div','bd');b.innerHTML=pic('bird')+pic('wing','wg');return b};
const hero=$('.hr'),flock=$('#flock'),FL=[0,.37,.7].map(o=>{const b=bird();flock.append(b);return{b,o,w:0}});
// x and y in % of the scene, then size: far away by the sun, then up and past you
const RT=[[66,68,.05],[59,66,.12],[50,58,.24],[49,40,.42],[60,24,.62],[82,14,.84],[112,3,1.1]],RTm=[[30,70,.06],[44,68,.14],[70,62,.28],[66,54,.44],[40,55,.6],[60,64,.8],[125,52,1.05]];
const cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3),along=(R,t)=>{const n=R.length-1,x=cl(t)*n,i=Math.min(n-1,x|0),u=x-i,g=k=>R[Math.max(0,Math.min(n,k))];return[0,1,2].map(k=>cr(g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k],u))};
const LY=Object.fromEntries(['sky','sun','hill','tree','left','right','mid'].map(n=>[n,$('.l-'+n)])),ht=$('.ht');
const scene=(p,x,y,t)=>{const H=innerHeight,V=innerWidth,T=(n,a,b,s=1,r=0)=>LY[n].style.transform=`translate3d(${a}px,${b}px,0) scale(${s})`+(r?` rotate(${r}deg)`:''),up=still?0:(1-ez(cl(t/2600)))*H*.13;
 T('sky',-x*5,p*H*.05);T('sun',-x*8,-y*4+up+p*H*.12,1+p*.1);T('hill',-x*16,-y*7+p*H*.02,1+p*.16);T('tree',-x*34+p*V*.05,-y*14+p*H*.05,1+p*.34);
 T('mid',-x*58,-y*20+p*H*.22,1+p*.5);T('left',-x*84-p*V*.12,-y*28+p*H*.14,1+p*.75);T('right',-x*84+p*V*.12,-y*28+p*H*.14,1+p*.75);
 ht.style.transform=`translate3d(${x*10}px,${-p*H*.3}px,0)`;ht.style.opacity=1-mp(p,.25,.7);ht.style.visibility=p>.72?'hidden':'';
 const R=V<861?RTm:RT;FL.forEach((f,i)=>{const u=still?[.5,.68,.3][i]:((t-1200)/15000+f.o)%1,on=still||t>1200;const[a,b,s]=along(R,u),[a2,b2]=along(R,u+.012),d=a2-a,w=f.w||(f.w=f.b.offsetWidth);f.d=(f.d||1)+((d<0?-1:1)-(f.d||1))*.12;
  f.b.style.transform=`translate3d(${a/100*V-w/2-x*30*s}px,${b/100*H+Math.sin(t/260+i*2)*7*s-y*14*s}px,0) scale(${s*f.d},${s}) rotate(${cl((b2-b)*(V<861?3:5),-16,16)*1}deg)`;f.b.style.opacity=on?mp(u,0,.05):0})};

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

// ================= the sixty days: a path drawn by scrolling, with a bird at its end
const tr=$('.tr'),MS=$$('.ms',tr),pth=$$('path',tr),tb=bird();tr.append(tb);let plen=1,pk=0,pq=-1,pd=1;
const route=()=>{const w=tr.offsetWidth,h=tr.offsetHeight,sm=innerWidth<861,X=sm?[30,46,20,48,22,40]:[.5,.62,.38,.62,.38,.62,.5].map(v=>v*w),Y=sm?[0,.16,.36,.56,.76,1]:[0,.09,.29,.49,.69,.89,1.03];let d=`M${X[0]} ${Y[0]*h}`;for(let i=1;i<X.length;i++){const m=(Y[i-1]+Y[i])/2*h;d+=` C${X[i-1]} ${m} ${X[i]} ${m} ${X[i]} ${Y[i]*h}`}pth.forEach(p=>p.setAttribute('d',d));plen=pth[1].getTotalLength();pth[1].style.strokeDasharray=plen;pq=-1};
const days=(r,dtm)=>{const y=cl((innerHeight*.6-r.top)/r.height);pk+=(y-pk)*(still?1:1-Math.exp(-dtm/120));if(Math.abs(pk-pq)<.0002&&pq>=0)return;const L=pk*plen,a=pth[1].getPointAtLength(L),b=pth[1].getPointAtLength(Math.min(plen,L+6));if(Math.abs(pk-pq)>.0004&&Math.abs(b.x-a.x)>.4)pd+=((b.x>=a.x?1:-1)-pd)*.18;pq=pk;pth[1].style.strokeDashoffset=plen-L;const w=tb.offsetWidth;tb.style.transform=`translate3d(${a.x-w/2}px,${a.y-w*.42}px,0) scaleX(${Math.abs(pd)<.15?.15:pd})`;MS.forEach(m=>m.classList.toggle('on',m.offsetTop<a.y+60))};
route();

// ================= one loop, eased, only transforms
const nav=$('.nv'),SE=$$('[data-t]');let p0=-1,lit=-1,mx=0,my=0,qx=0,qy=0,T0=0,S0=0,hp=0;
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}},{passive:true});
const vis=e=>{const r=e.getBoundingClientRect();return r.bottom>-100&&r.top<innerHeight+100?r:null};
const loop=t=>{requestAnimationFrame(loop);const H=innerHeight,dtm=Math.min(60,t-T0||16);T0=t;if(dlg.open)return;
 for(const s of SE){const r=s.getBoundingClientRect();if(r.top<=44&&r.bottom>44){let l=s.dataset.t==='l';if(s===sr)l=p0<.88;nav.classList.toggle('li',l)}}
 const a=vis(sy);if(a){const k=Math.round(mp(H*.82-a.top,0,a.height+H*.25)*SW.length);if(k!==lit){SW.forEach((e,i)=>e.classList.toggle('on',i<k));lit=k}}
 const r=vis(sr);if(r){const p=cl(-r.top/(r.height-H));if(p0<0||still)p0=p;const o=p0;p0+=(p-p0)*(1-Math.exp(-dtm/110));if(Math.abs(p-p0)<.0002)p0=p;if(o!==p0||!story.on){story(p0);story.on=1}mark(p0,r)}else p0=sr.getBoundingClientRect().top>0?0:1;
 const h=hero.getBoundingClientRect();S0||=t;if(h.bottom>0){qx+=(mx-qx)*.05;qy+=(my-qy)*.05;const p=still?0:cl(-h.top/(h.height-H));hp+=(p-hp)*(1-Math.exp(-dtm/90));scene(hp,still?0:qx,still?0:qy,t-S0)}
 const d=vis(tr);if(d)days(d,dtm)};
addEventListener('resize',()=>{fit();story.on=0;FL.forEach(f=>f.w=0);route()});story(0);requestAnimationFrame(loop);
