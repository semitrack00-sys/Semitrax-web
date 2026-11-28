import http from 'node:http';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const assets=new Map([['/',['index.html','text/html']],['/app.js',['app.js','text/javascript']],['/style.css',['style.css','text/css']],['/routing.mjs',['routing.mjs','text/javascript']]].map(([url,[file,type]])=>[url,{body:readFileSync(new URL(file,import.meta.url)),type}]));
const routes=new Map([['POST /api/auth/login','/auth/login'],['POST /api/auth/logout','/auth/logout'],['GET /api/me','/me'],['GET /api/trucks','/trucks'],['GET /api/status','/health'],['GET /api/capabilities','/capabilities'],['POST /api/routing/truck-route','/routing/truck-route']]);
async function responseJson(response,limit=2000000){
 const reader=response.body?.getReader();if(!reader)throw Error('empty');const chunks=[];let bytes=0;
 while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>limit){await reader.cancel();throw Error('oversized');}chunks.push(Buffer.from(value));}
 return JSON.parse(Buffer.concat(chunks).toString());
}
const routingErrors={
 TRUCK_PROFILE_CHANGED:'Your truck profile changed. Reload the default truck and review it again.',
 STANDARD_ROUTING_PRESET_UNSUPPORTED:'This truck cannot use the optional 34,000 lb preset. Leave it unchecked or review actual axle-group weight in Android.',
 TRIMBLE_ROUTE_PATH_DISABLED:'The server has not enabled licensed Trimble route geometry. Support must verify the routing configuration.',
 TRIMBLE_AUTHORIZATION_FAILED:'Trimble rejected the server routing authorization. Support must check the routing license and API configuration.',
 TRIMBLE_API_KEY_MISSING:'Trimble routing is not configured on the server.',
 TRIMBLE_CONFIGURATION_INVALID:'The server routing configuration needs correction.',
 TRIMBLE_TRUCK_PROFILE_OUT_OF_RANGE:'The vehicle exceeds this routing service’s supported range. Keep actual measurements and use a supported vehicle mode.',
 TRIMBLE_REQUEST_INVALID:'The truck configuration is incomplete or inconsistent. Review trailer type, count, dimensions and weights.',
 TRIMBLE_QUOTA_EXCEEDED:'The Trimble routing quota has been reached. Support must review the routing account.',
 TRIMBLE_REQUEST_TIMEOUT:'Trimble did not respond in time. Retry when connected.',
 TRIMBLE_NETWORK_ERROR:'The server could not reach Trimble. Retry when connected.',
 TRIMBLE_RESTRICTION_WARNING:'Trimble reported a restriction warning. This route cannot be used until the restriction is resolved.',
 TRIMBLE_STOP_COVERAGE_UNPROVEN:'Trimble could not confirm all requested stops. Check the route points and truck access.',
 TRIMBLE_ROUTE_PATH_REQUIRED:'Trimble did not return the licensed route path. Support must verify route-path access.',
 TRIMBLE_ROUTE_GEOMETRY_UNAVAILABLE:'Trimble returned no usable route path.',
 TRIMBLE_ROUTE_GEOMETRY_INVALID:'Trimble returned invalid route geometry. This route was not displayed.',
 TRIMBLE_MANEUVER_COORDINATE_REQUIRED:'Trimble did not return complete maneuver coordinates. This route was not displayed.',
 TRIMBLE_MANEUVER_DATA_REQUIRED:'Trimble did not return complete maneuver data. This route was not displayed.',
 TRUCK_SAFE_ROUTE_UNAVAILABLE:'A validated truck route is unavailable for this request.',
 TRIMBLE_PROFILE_UNSUPPORTED:'This truck profile is not supported by the active routing service.'
};
export function createServer({upstream=fetch,origin=process.env.RENDER_EXTERNAL_URL||'http://localhost:3000',now=Date.now}={}){
 let count=0,windowAt=now();
 return http.createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
  const headers={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Permissions-Policy':'geolocation=(self), camera=(), microphone=()','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
  const send=(status,body)=>{res.writeHead(status,{...headers,'Content-Type':'application/json'});res.end(body===null?'':JSON.stringify(body));};
  if(req.url==='/health'&&req.method==='GET')return send(200,{status:'ok',mode:'driver-web-beta',nativeNavigation:false});
  const asset=assets.get(req.url);if(asset&&req.method==='GET'){res.writeHead(200,{...headers,'Content-Type':asset.type});return res.end(asset.body);}
  const path=routes.get(`${req.method} ${req.url}`);if(!path)return send(404,{error:'Not available in this web beta.'});
  if(req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&req.headers.origin!==origin))return send(403,{error:'Open the web app directly.'});
  if(now()-windowAt>=60000){count=0;windowAt=now();}if(++count>120)return send(429,{error:'Please wait a minute and retry.'});
  const outHeaders={Accept:'application/json'};let body;
  if(path==='/me'||path==='/trucks'||path==='/capabilities'||path==='/routing/truck-route'){
   const auth=req.headers.authorization||'';if(!/^Bearer [A-Za-z0-9_.-]{20,8192}$/.test(auth))return send(401,{error:'Sign in to continue.'});outHeaders.Authorization=auth;
  }
  try{
   if(req.method==='POST'){
    if(req.headers.origin!==origin)return send(403,{error:'Open the web app directly.'});
    if(req.headers['content-type']!=='application/json')return send(415,{error:'JSON required.'});
    let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>4096)return send(413,{error:'Request too large.'});}
    let value;try{value=JSON.parse(raw);}catch{return send(400,{error:'Invalid request.'});}
    if(!value||typeof value!=='object'||Array.isArray(value))return send(400,{error:'Invalid request.'});
    if(path==='/auth/login'){
     if(Object.keys(value).some(k=>!['email','password'].includes(k))||typeof value.email!=='string'||value.email.length>254||!/^\S+@\S+\.\S+$/.test(value.email)||typeof value.password!=='string'||value.password.length<1||value.password.length>128)return send(400,{error:'Enter your email and password.'});
    }else if(path==='/routing/truck-route'){
     if(Object.keys(value).some(k=>!['origin','destination','truck','truckProfileId','truckRevision','routeMode','alternatives','acceptedRoutingPreset'].includes(k))||typeof value.truckProfileId!=='string'||!Number.isInteger(value.truckRevision)||!value.truck||typeof value.truck!=='object')return send(400,{error:'Invalid route request.'});
    }else if(Object.keys(value).length!==1||typeof value.refreshToken!=='string'||value.refreshToken.length<40||value.refreshToken.length>256)return send(400,{error:'Invalid session.'});
    body=JSON.stringify(value);outHeaders['Content-Type']='application/json';
   }
   const response=await upstream('https://semitrax-api.onrender.com'+path,{method:req.method,headers:outHeaders,body,redirect:'error',signal:AbortSignal.timeout(65000)});
   if(!response.ok){const status=[400,401,403,404,409,422,429].includes(response.status)?response.status:502;let code='';try{const c=(await responseJson(response,4096))?.error?.code;if(typeof c==='string'&&Object.hasOwn(routingErrors,c))code=c;}catch{}return send(status,{code,error:routingErrors[code]||(status===401?'Sign-in expired or email/password incorrect.':status===429?'Too many attempts. Please wait and retry.':'SemiTraX could not complete the request. Please retry.')});}
   if(response.status===204)return send(204,null);
   const data=await responseJson(response);return send(200,data);
  }catch{return send(502,{error:'Connection unavailable or timed out. Please try again.'});}
 });
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const server=createServer();server.listen(Number(process.env.PORT||3000),'0.0.0.0');process.on('SIGTERM',()=>server.close(()=>process.exit(0)));}
