import {test} from 'node:test';import assert from 'node:assert/strict';import {createBetaServer,validateReport} from './server.mjs';
const report={version:1,commit:'a'.repeat(40),failureCode:'NONE',routeStatus:'idle',ready:true,receivingGps:true,hasDestination:false,gpsFresh:false,guidanceAvailable:false,fixAgeMs:null,sampleAgeMs:100,sequence:0,availableBytes:1000};
test('strict schema rejects sensitive or unbounded fields',()=>{for(const extra of [{latitude:1},{credentials:'secret'},{failureCode:'RAW_SECRET'},{sequence:NaN}])assert.throws(()=>validateReport({...report,...extra}));assert.deepEqual(validateReport(report),report);});
test('private tokens, expiry, revocation and input validation',async()=>{
 let clock=1000;const s=createBetaServer({now:()=>clock,ttl:1000});await new Promise(r=>s.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${s.address().port}`;
 try{
 const post=body=>fetch(base+'/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await fetch(base+'/report')).status,401);
 assert.equal((await post({...report,longitude:4})).status,400);
 const created=await post(report);assert.equal(created.status,201);const {token}=await created.json();const headers={Authorization:`Bearer ${token}`};
 assert.equal((await fetch(base+'/report',{headers})).status,200);
 assert.equal((await fetch(base+'/report',{headers:{Authorization:'Bearer '+'b'.repeat(64)}})).status,404);
 assert.equal((await fetch(base+'/report',{method:'DELETE',headers})).status,200);assert.equal((await fetch(base+'/report',{headers})).status,404);
 const second=await (await post(report)).json();clock+=1001;assert.equal((await fetch(base+'/report',{headers:{Authorization:`Bearer ${second.token}`}})).status,404);
 }finally{await new Promise(r=>s.close(r));}
});
