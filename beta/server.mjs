import http from 'node:http';
import {randomBytes, createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const html=readFileSync(new URL('./index.html',import.meta.url));
const script=readFileSync(new URL('./viewer.js',import.meta.url));
const bools=['ready','receivingGps','hasDestination','gpsFresh','guidanceAvailable'];
const nums=['fixAgeMs','sampleAgeMs','sequence','availableBytes'];
const statuses=['unknown','idle','calculating','ready','failed','arrived'];
export function validateReport(input){
 if(!input || typeof input!=='object' || Array.isArray(input)) throw Error('invalid');
 const keys=['version','commit','failureCode','routeStatus',...bools,...nums];
 if(Object.keys(input).some(k=>!keys.includes(k)) || input.version!==1) throw Error('invalid');
 const out={version:1};
 for(const k of bools) {if(typeof input[k]!=='boolean')throw Error('invalid');out[k]=input[k];}
 for(const k of nums){if(input[k]!==null&&(!Number.isSafeInteger(input[k])||input[k]<0||input[k]>1e15))throw Error('invalid');out[k]=input[k];}
 if(!/^[a-f0-9]{40}$/.test(input.commit))throw Error('invalid');out.commit=input.commit;
 const codes=['NONE','UNKNOWN','TRUCK_DIMENSIONS_MISMATCH','STANDARD_TRUCK_SCOPE','FLEET_PROFILE_REQUIRED','TRUCK_NOT_SELECTED','COPILOT_NOT_READY','PROFILE_APPLY_UNCONFIRMED','PROFILE_APPLY_REJECTED','ENGINE_TRIP_TIMEOUT','ENGINE_ROUTE_UNCONFIRMED'];
 if(!codes.includes(input.failureCode)||!statuses.includes(input.routeStatus))throw Error('invalid');
 out.failureCode=input.failureCode;out.routeStatus=input.routeStatus;return out;
}
export function createBetaServer({now=Date.now,ttl=30*60*1000}={}){
 const reports=new Map();let windowAt=now(),count=0;
 const hash=s=>createHash('sha256').update(s).digest('hex');
 const clean=()=>{for(const [key,row] of reports)if(row.expiresAt<=now())reports.delete(key);};
 const timer=setInterval(clean,60000);timer.unref();
 const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
  const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
  clean();
  if(req.url==='/health'&&req.method==='GET')return send(200,{status:'ok',mode:'beta-diagnostics',productionNavigationVerified:false});
  if(req.url==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(html);}
  if(req.url==='/viewer.js'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'application/javascript'});return res.end(script);}
  if(req.url==='/reports'&&req.method==='POST'){
   if(now()-windowAt>=60000){windowAt=now();count=0;}
   if(++count>30||reports.size>=200)return send(429,{error:'capacity'});
   if(req.headers['content-type']!=='application/json')return send(415,{error:'json_required'});
   try{
    let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>4096){send(413,{error:'too_large'});return;}}
    const report=validateReport(JSON.parse(body));const token=randomBytes(32).toString('hex');const expiresAt=now()+ttl;
    reports.set(hash(token),{report,expiresAt,receivedAt:now()});return send(201,{token,expiresAt});
   }catch{return send(400,{error:'invalid_report'});}
  }
  if(req.url==='/report'&&['GET','DELETE'].includes(req.method)){
   const auth=req.headers.authorization??'';
   if(!/^Bearer [a-f0-9]{64}$/.test(auth))return send(401,{error:'private_report_token_required'});
   const key=hash(auth.slice(7));const row=reports.get(key);if(!row)return send(404,{error:'expired_or_missing'});
   if(req.method==='DELETE'){reports.delete(key);return send(200,{deleted:true});}
   return send(200,row);
  }
  send(404,{error:'not_found'});
 });
 server.requestTimeout=10000;server.headersTimeout=10000;server.on('close',()=>clearInterval(timer));return server;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const server=createBetaServer();server.listen(Number(process.env.PORT||3000),'0.0.0.0');
 process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
}
