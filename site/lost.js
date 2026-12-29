// The not-found page. Nothing here protects any data: the database checks who is asking, every time.
import {Auth} from './sb.js?v=1';
const DB='https://uzslnyfrezqxnqtlwbpn.supabase.co',KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InV6c2xueWZyZXpxeG5xdGx3YnBuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjI2MjcsImV4cCI6MjA4NjM5ODYyN30.QQU-lbEvkmvMrSEzhnGp4vDRRrMuCTCxixrJMA6Ongs',SK='sb-uzslnyfrezqxnqtlwbpn-auth-token';
if(/^\/admin\/?$/.test(location.pathname))try{if(localStorage.getItem(SK)){
 const auth=new Auth({url:DB+'/auth/v1',headers:{apikey:KEY,Authorization:'Bearer '+KEY},storageKey:SK,flowType:'implicit',autoRefreshToken:false,persistSession:true,detectSessionInUrl:false}),{data}=await auth.getSession(),t=data.session?.access_token;
 if(t){const r=await fetch(DB+'/rest/v1/rpc/am_owner',{method:'POST',headers:{apikey:KEY,Authorization:'Bearer '+t,'Content-Type':'application/json'},body:'{}'});
  if(r.ok&&await r.json()===true){const page=await(await fetch('/app/index.html')).text();document.open();document.write(page);document.close()}}}}catch{}
