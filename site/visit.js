// Counts a page view without cookies. The server turns the visit into a code that changes every day.
(function(){
var DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs';
var N=[[/(^|\.)(t\.co|x\.com|twitter\.com|com\.twitter\.android)$/,'x'],[/(^|\.)(linkedin\.com|lnkd\.in|com\.linkedin\.android)$/,'linkedin'],[/(^|\.)reddit\.com$|com\.reddit/,'reddit'],[/ycombinator\.com$/,'hacker news'],[/producthunt\.com$/,'product hunt'],[/indiehackers\.com$/,'indie hackers'],[/(^|\.)google\./,'google'],[/(^|\.)bing\.com$/,'bing'],[/duckduckgo\.com$/,'duckduckgo'],[/(youtube\.com|youtu\.be)$/,'youtube'],[/(whatsapp\.com|wa\.me|com\.whatsapp)$/,'whatsapp'],[/instagram\.com$/,'instagram'],[/(facebook\.com|fb\.com)$/,'facebook'],[/(chatgpt\.com|openai\.com)$/,'chatgpt'],[/claude\.ai$/,'claude'],[/perplexity\.ai$/,'perplexity'],[/(t\.me|telegram\.org)$/,'telegram'],[/discord/,'discord']];
var ALIAS={twitter:'x','t.co':'x',ig:'instagram',yt:'youtube',ph:'product hunt',hn:'hacker news',ih:'indie hackers',li:'linkedin',wa:'whatsapp',fb:'facebook'};
function find(){var q=new URLSearchParams(location.search),tag=(q.get('ref')||q.get('utm_source')||q.get('source')||'').toLowerCase().trim(),host='';try{host=new URL(document.referrer).hostname.replace(/^www\./,'')}catch(e){}
 if(host===location.hostname)host='';var s=ALIAS[tag]||tag;if(!s&&host){s=host;for(var i=0;i<N.length;i++)if(N[i][0].test(host)){s=N[i][1];break}}
 return{source:s||'direct',referrer:host,landing:location.pathname,known:!!(s||host)}}
var c;try{c=JSON.parse(sessionStorage.getItem('bm-from'))}catch(e){}
var now=find();if(!c||(now.known&&!c.known))c=now;try{sessionStorage.setItem('bm-from',JSON.stringify(c))}catch(e){}
window.bmSource=function(){return c};
// not on your own computer, and not when the owner is looking around
var own=false;try{own=localStorage.getItem('bm-owner')==='1'}catch(e){}
if(location.hostname!=='bentomint.dev'||own||navigator.webdriver)return;
fetch(DB+'/rest/v1/rpc/track_visit',{method:'POST',keepalive:true,headers:{apikey:KEY,Authorization:'Bearer '+KEY,'Content-Type':'application/json'},body:JSON.stringify({p_path:location.pathname,p_source:c.source,p_referrer:c.referrer})}).catch(function(){});
})();
