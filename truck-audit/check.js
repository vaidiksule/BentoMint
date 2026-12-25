(()=>{
const box=document.getElementById('check'),rep=document.getElementById('report');if(!box)return;
const L=s=>`https://www.ecfr.gov/current/title-49/section-${s}`;
// public key: it can only add rows to truck_signups, never read them
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
const yn=[['y','Yes'],['n','No'],['u','Not sure']];
// scope questions decide what applies; item questions produce a ready / missing / check result
const Q=[
{id:'inter',q:'Do you haul freight across state lines?',h:'Freight that is part of a trip between states can count too, even if you stay in one state.',o:yn},
{id:'special',q:'Do you carry any of these?',o:[['none','None of these, just regular freight'],['haz','Hazardous materials that need placards'],['pax','Passengers'],['hhg','Household moves']]},
{id:'heavy',q:'Is any truck, or truck and trailer together, rated 10,001 lb or more?',h:'Check the GVWR sticker on the door frame.',o:yn},
{id:'trucks',q:'How many trucks do you run?',o:[['1','1'],['2','2 or 3'],['4','4 or more']]},
{id:'drivers',q:'How many people drive for you, including yourself?',o:[['1','Just 1'],['2','2 or more']]},
{id:'cdl',q:'Does anyone drive a truck that needs a CDL?',h:'Usually a truck rated 26,001 lb or more, or a combination rated 26,001 lb or more with a trailer over 10,000 lb.',o:yn},
{id:'hire',q:'Are you paid to haul other people\u2019s freight?',o:[['y','Yes'],['n','No, only our own goods']]},
{id:'ins',item:1,fail:1,if:a=>a.hire=='y',q:'Is your liability insurance at least $750,000, active, and can you show proof?',h:'For-hire, non-hazardous freight, trucks rated 10,001 lb or more.',o:yn,t:'Proof of insurance',r:['387.7','387.9'],fix:'Ask your insurance agent for the MCS-90 endorsement and check that the policy is active and at least $750,000.',k:'Keep the MCS-90 endorsement in your file.'},
{id:'prog',item:1,fail:1,if:a=>a.cdl!='n',q:'Do you have a DOT drug and alcohol testing program with pre-employment test results?',o:yn,t:'Drug and alcohol testing program',r:['382.115','382.301'],fix:'Set up a DOT program before anyone drives a CDL truck. A consortium (C/TPA) can run it for you. Keep the enrollment papers and test results.',k:'Keep enrollment papers and pre-employment results ready.'},
{id:'rand',item:1,fail:1,if:a=>a.cdl!='n',q:a=>a.drivers=='1'?'Are you enrolled in a consortium\u2019s random testing pool?':'Are all CDL drivers in a random testing pool?',o:yn,t:'Random drug and alcohol testing',r:['382.305'],fix:a=>a.drivers=='1'?'With one CDL driver you cannot run your own random pool. Join a consortium (C/TPA) and keep the enrollment certificate.':'Put every CDL driver in a random pool, either your own or a consortium\u2019s, and keep the list of names.',k:'Keep the certificate or the list of drivers in the pool.'},
{id:'ch',item:1,if:a=>a.cdl!='n',q:'Have you registered in the FMCSA Clearinghouse and checked every CDL driver?',h:'Owner-operators must also name their C/TPA there.',o:yn,t:'Drug and Alcohol Clearinghouse',r:['382.701','382.711'],fix:'Register at clearinghouse.fmcsa.dot.gov and run a check on each CDL driver when hiring and once a year. If you drive for yourself, name your C/TPA. Anyone with an unresolved violation must not drive.',k:'Save proof of each check.'},
{id:'lic',item:1,fail:1,q:'Have you confirmed that every driver\u2019s license is valid now and right for the truck?',h:'Not expired, suspended, revoked or the wrong class.',o:yn,t:'Valid driver licenses',r:['383.23','383.37','391.15'],fix:'Get a current motor vehicle record from the state for each driver. Nobody with a suspended, revoked or wrong-class license may drive.',k:'Keep a copy of each license.'},
{id:'med',item:1,fail:1,q:'Does every driver have a current medical certificate?',o:yn,t:'Medical certificates',r:['391.11','391.41'],fix:'Book a DOT physical with an examiner on FMCSA\u2019s National Registry. Do not let a driver without valid certification drive.',k:'Note each expiry date. Some certificates last less than two years.'},
{id:'dq',item:1,q:'Do you have a driver qualification file for every driver, even yourself?',h:'Application, driving record, road test or accepted license, and annual review.',o:yn,t:'Driver qualification files',r:['391.51'],fix:'Make one folder per driver with the application, state driving record, road test certificate or accepted equivalent, medical proof and annual review note.',k:'Check that nothing in the file has expired.'},
{id:'hos',item:1,fail:1,q:'Could you show 30 days of driver hours today?',h:'ELD records or logs, plus fuel, toll or load papers. Some short-haul drivers may use time cards.',o:yn,t:'Hours-of-service records',r:['395.8','395.1'],fix:'Make sure every driver records duty status, and collect fuel, toll and load papers that match. Automatic failure applies when 51% or more of the records checked have this violation.',k:'Keep supporting papers with the logs.'},
{id:'insp',item:1,fail:1,q:'Has every truck and trailer passed an annual inspection in the last 12 months?',o:yn,t:'Annual vehicle inspections',r:['396.17'],fix:'Get each truck and trailer inspected by a qualified inspector and keep the report. Automatic failure applies when 51% or more of the records checked have this violation.',k:'Keep a copy of each report and carry proof on the vehicle.'},
{id:'maint',item:1,q:'Do you have a maintenance file for each vehicle?',h:'Vehicle details, what service is due, and repairs with dates.',o:yn,t:'Maintenance records',r:['396.3'],fix:'For each vehicle, record its make, serial number and year, when service is due, and every inspection and repair with the date.',k:'Add new repair receipts as they come in.'},
{id:'dvir',item:1,if:a=>a.trucks!='1',q:'Do drivers report defects in writing at the end of the day, and do you keep the reports?',h:'A report is only needed when a defect is found or reported.',o:yn,t:'Driver vehicle inspection reports',r:['396.11'],fix:'Give drivers a report form, fix safety defects before the vehicle is used again, sign off the repair and keep reports for three months.',k:'Keep reports and repair sign-offs for three months.'},
{id:'oos',item:1,fail:1,q:'Has a truck ever been put out of service at the roadside?',o:[['ok0','Never'],['y','Yes, repaired before it moved again, and I have proof'],['n','Yes, but it was driven first or I have no proof'],['u','Not sure']],t:'Out-of-service repairs',r:['396.9'],fix:'Find the inspection report and the repair record. Driving a vehicle before out-of-service defects are fixed is an automatic failure, so get advice before your audit if this happened. Never backdate a record.',k:'Keep any repair proof with the inspection report.'},
{id:'acc',item:1,q:'Any crash in the last 3 years with a tow-away, an injury or a death?',o:[['ok0','No'],['y','Yes, and it is in our accident register'],['n','Yes, but we have no register'],['u','Not sure']],t:'Accident register',r:['390.15'],fix:'Start a register with the date, place, driver, number of injuries and deaths, and whether hazardous materials were released.',k:'Keep crash records for three years.'},
{id:'lists',item:1,q:'Do you have a written list of all drivers and all vehicles?',o:yn,t:'Driver and vehicle lists',r:[],src:['https://www.flhsmv.gov/pdf/cve/safetyauditguidebook.pdf','FMCSA audit resource guide'],fix:'Drivers: name, birth date, hire date, license number and state. Vehicles: unit number, VIN, plate and state.',k:'Update both lists when anything changes.'}
];
let a={},path=[];
const live=()=>Q.filter(q=>!q.if||q.if(a)),val=x=>typeof x=='function'?x(a):x;
const stop=()=>{
 if(a.inter=='n')return['This audit may not apply to you','FMCSA\u2019s new entrant audit is for interstate carriers. Your state may have its own program, so call your state DOT or FMCSA at 1-800-832-5660.'];
 if(a.special&&a.special!='none')return['This check is not for your company yet','Hazardous materials, passenger and household goods carriers have extra rules that we do not cover. Call FMCSA at 1-800-832-5660 or speak to a qualified compliance professional.'];
 if(a.heavy=='n')return['This audit may not apply to you','Trucks and combinations rated 10,000 lb or less usually fall outside these rules when they carry regular freight. Confirm with FMCSA at 1-800-832-5660.'];
 if(a.trucks=='4')return['This check is built for 1 to 3 trucks','The same federal rules apply to you, but larger fleets need a fuller review than this. Our checklist guide is still a useful start.'];
};
function show(focus){
 const s=stop();
 if(s){box.innerHTML=`<div aria-live="polite"><h2 tabindex="-1">${s[0]}</h2><p class="hint">${s[1]}</p></div><div class="acts"><a class="btn" href="checklist/">Read the checklist</a></div><button class="back" type="button">Go back</button>`}
 else{
  const l=live(),q=l.find(x=>!(x.id in a));
  if(!q)return done();
  const n=l.indexOf(q)+1;
  box.innerHTML=`<div class="count"><span>Question ${n} of ${l.length}</span><span>Free, no sign-up</span></div><div class="bar"><i style="width:${(n-1)/l.length*100}%"></i></div><h2 tabindex="-1">${val(q.q)}</h2>${q.h?`<p class="hint">${q.h}</p>`:''}<div class="opts">${q.o.map(o=>`<button type="button" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>${path.length?'<button class="back" type="button">Go back</button>':''}`;
  box.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{a[q.id]=b.dataset.v;path.push(q.id);show(1)});
 }
 const b=box.querySelector('.back');if(b)b.onclick=()=>{delete a[path.pop()];rep.hidden=true;show(1)};
 if(focus)box.querySelector('h2').focus({preventScroll:true});
}
function done(){
 const it=live().filter(q=>q.item).map(q=>({...q,s:/^(y|ok0)$/.test(a[q.id])?'k':a[q.id]=='n'?'n':'u'}));
 const ok=it.filter(x=>x.s=='k'),gap=it.filter(x=>x.s!='k').sort((x,y)=>(y.fail||0)-(x.fail||0)||(x.s=='n'?-1:1)),f=gap.filter(x=>x.fail).length;
 const src=x=>(x.r.map(r=>`<a href="${L(r)}" rel="noopener">49 CFR ${r}</a>`).concat(x.src?[`<a href="${x.src[0]}" rel="noopener">${x.src[1]}</a>`]:[])).join(', ');
 const unsure=[a.inter=='u'&&'whether you count as interstate',a.heavy=='u'&&'your truck\u2019s weight rating',a.cdl=='u'&&'whether you need a CDL'].filter(Boolean);
 const row=x=>`<div class="item"><span class="tag ${x.s=='k'?'k':x.fail?'f':'g'}">${x.s=='k'?'You said this is ready':(x.s=='n'?'Missing':'Not confirmed')+(x.fail?', linked to an automatic-failure rule':'')}</span><h3>${x.t}</h3><p>${val(x.s=='k'?x.k:x.fix)}</p><p class="soft">Rule: ${src(x)}</p></div>`;
 rep.innerHTML=`<div class="in"><h2 tabindex="-1">Your audit to-do list</h2><div class="score"><b>${ok.length} of ${it.length}</b><p>items ready, based on your answers. ${gap.length?`${gap.length} still ${gap.length==1?'needs':'need'} work${f?`. ${f==gap.length?(f==1?'It is':'All are'):f+(f==1?' is':' are')} linked to a rule that can fail an audit automatically`:''}.`:'Now check that each paper is current and easy to find.'}</p></div>${unsure.length?`<div class="item"><span class="tag g">Check first</span><p>You were not sure about ${unsure.join(' and ')}. Call FMCSA at 1-800-832-5660, because the answer changes which rules apply.</p></div>`:''}${gap.map(row).join('')}${ok.map(row).join('')}<form class="item" id="su"><h3>Want the full audit binder when it is ready?</h3><p>We are making a one-time-purchase binder with ready-made forms for each item. Leave your email and we will tell you when it is out. No other emails.</p><div class="sign"><label for="em">Email</label><input id="em" name="email" type="email" required maxlength="254" autocomplete="email"><button class="btn" type="submit">Tell me</button></div><p class="soft" id="sm" role="status">Only your email is saved, not your answers. <a href="privacy/">Privacy policy</a></p></form><div class="acts"><button class="btn" type="button" id="pr">Print or save as PDF</button><button class="btn alt" type="button" id="re">Start again</button></div><p class="soft" style="margin-top:22px;max-width:70ch">This list repeats your own answers against published rules. It is not legal advice, does not mean you are compliant and does not predict your audit result. It does not cover every rule.</p></div>`;
 rep.hidden=false;
 document.getElementById('su').onsubmit=async e=>{
  e.preventDefault();const f=e.target,b=f.querySelector('button'),m=document.getElementById('sm');b.disabled=true;
  try{
   const r=await fetch(DB+'/rest/v1/truck_signups',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({email:f.email.value.trim(),source:'audit-check'})});
   if(!r.ok)throw 0;
   f.querySelector('.sign').remove();m.textContent='Thanks. We will email you once, when the binder is ready.';
  }catch{b.disabled=false;m.textContent='That did not save. Check your email address and connection, then try again.'}
 };
 box.innerHTML=`<h2>${ok.length} of ${it.length} items ready</h2><p class="hint">${gap.length?`You have ${gap.length} ${gap.length==1?'thing':'things'} to work on.`:'Nice work. Double-check the dates on every paper.'}</p><div class="acts"><a class="btn" href="#report">See my to-do list</a></div><button class="back" type="button">Change my last answer</button>`;
 box.querySelector('.back').onclick=()=>{delete a[path.pop()];rep.hidden=true;show(1)};
 document.getElementById('pr').onclick=()=>print();
 document.getElementById('re').onclick=()=>{a={};path=[];rep.hidden=true;show();box.scrollIntoView({block:'center'})};
 rep.scrollIntoView();rep.querySelector('h2').focus({preventScroll:true});
}
show();
})();
