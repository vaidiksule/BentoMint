const $=i=>document.getElementById(i),usd=n=>'$'+(n<10?n.toFixed(2):Math.round(n).toLocaleString('en-US')),num=n=>n.toLocaleString('en-US',{maximumFractionDigits:n<10?1:0});
// "15,000 3,900" and "3200, 4100" both work: a comma followed by exactly three digits stays inside the number
const read=t=>(t.replace(/(\d),(?=\d{3}(?!\d))/g,'$1').match(/\d+(\.\d+)?\s*[km]?/gi)||[]).map(s=>parseFloat(s)*(/k$/i.test(s)?1e3:/m$/i.test(s)?1e6:1)).filter(n=>n>=0&&isFinite(n));
const val=i=>{const n=parseFloat($(i).value);return isFinite(n)&&n>=0?n:null};
function go(){const v=read($('cv').value).sort((a,b)=>a-b),out=$('out');out.textContent='';const add=(t,c)=>{const p=document.createElement('p');p.textContent=t;if(c)p.className=c;out.append(p)};
 if(!v.length)return add('Enter the views on at least one video.');
 const m=v.length%2?v[(v.length-1)/2]:(v[v.length/2-1]+v[v.length/2])/2,lo=m/1000*10,hi=m/1000*50,earn=val('cp'),c=val('cc'),s=val('cs'),q=val('cq');
 add(usd(lo)+' to '+usd(hi),'big');add('A fair price for '+num(m)+' views, the middle of '+v.length+(v.length===1?' video.':' videos.'));
 if(c!==null&&s!==null){const sales=m*Math.min(c,100)/100*Math.min(s,100)/100;add('Expected sales: '+(sales<1?'less than 1':'about '+num(sales))+'.');
  if(earn>0){add('At '+usd(earn)+' a sale, that earns about '+usd(sales*earn)+'. So paying more than that would lose money on the first wave of viewers.');
   if(q>0)add('Their price of '+usd(q)+' needs '+Math.ceil(q/earn)+' sales to break even. '+(q>hi?'It is above the usual range.':q<lo?'It is below the usual range.':'It is inside the usual range.'))}}
}
$('calc').addEventListener('input',go);$('calc').addEventListener('submit',e=>e.preventDefault());go();
