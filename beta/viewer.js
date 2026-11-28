'use strict';
const token=location.hash.slice(1);history.replaceState(null,'',location.pathname);
const status=document.querySelector('#status'),report=document.querySelector('#report'),remove=document.querySelector('#delete');
if(/^[a-f0-9]{64}$/.test(token)){
 const headers={Authorization:`Bearer ${token}`};
 fetch('/report',{headers,cache:'no-store'}).then(async r=>{
  if(!r.ok)throw Error();const data=await r.json();status.textContent=`Report expires ${new Date(data.expiresAt).toLocaleString()}. These are device-reported observations, not proof of a successful navigation test.`;
  report.textContent=JSON.stringify(data.report,null,2);report.hidden=false;remove.hidden=false;
 }).catch(()=>{status.textContent='Report unavailable, expired, or deleted. Request a fresh report from the app.';});
 remove.onclick=async()=>{remove.disabled=true;try{const r=await fetch('/report',{method:'DELETE',headers});if(!r.ok)throw Error();report.textContent='';report.hidden=true;remove.hidden=true;status.textContent='Report deleted.';}catch{status.textContent='Deletion could not be confirmed. The report will still expire automatically.';remove.disabled=false;}};
}
