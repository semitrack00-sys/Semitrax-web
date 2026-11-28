const fields=['heightFt','currentWeightLbs','weightLbs','weightPerAxleLbs','widthFt','lengthFt','hazmatEnabled','hazardousGoods','axleCount','trailerCount','trailerType','avoidTolls','avoidFerries','avoidHighways','avoidResidential','avoidDirtRoads'];
export const unsupportedPreferences={avoidHighways:'Avoid highways',avoidResidential:'Avoid residential roads',avoidDirtRoads:'Avoid dirt roads'};
export function preferenceWarnings(truck){return Object.entries(unsupportedPreferences).filter(([key])=>truck?.[key]===true).map(([preference,label])=>({preference,message:label+' cannot be enforced for this planning estimate.'}));}
export function routeRequest(truck,values,confirmed,preset,acknowledged=[]){
 if(!truck||truck.isDefault!==true||truck.verificationState!=='VERIFIED'||!Number.isInteger(truck.revision)||truck.revision<1||truck.verifiedRevision!==truck.revision)throw Error('Load your verified default truck first.');
 if(!confirmed)throw Error('Confirm the truck profile and consent to send these route coordinates to SemiTraX and Trimble.');
 const pending=preferenceWarnings(truck).filter(w=>!acknowledged.includes(w.preference));if(pending.length)throw Error(pending.map(w=>w.message).join(' ')+' Keep required restrictions, or explicitly accept a planning estimate with these warnings.');
 const point=(lat,lng)=>{if(String(lat).trim()===''||String(lng).trim()==='')throw Error('Enter both latitude and longitude.');lat=Number(lat);lng=Number(lng);if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)throw Error('Coordinates are outside the valid latitude/longitude range.');return {lat,lng};};
 const origin=point(values.originLat,values.originLng),destination=point(values.destinationLat,values.destinationLng);
 if(origin.lat===destination.lat&&origin.lng===destination.lng)throw Error('Origin and destination must be different.');
 const routing={};for(const key of fields){if(truck[key]!==undefined)routing[key]=truck[key];}
 const body={origin,destination,truck:routing,truckProfileId:truck.id,truckRevision:truck.revision,routeMode:'fastest',alternatives:0};
 if(preset){
  if(truck.weightPerAxleLbs!=null)throw Error('A saved axle-group weight is already supplied; do not replace it with a preset.');
  if(truck.lengthFt!==53||truck.trailerCount!==1||truck.axleCount!==5||!['dry van','reefer'].includes((truck.trailerType||'').toLowerCase())||!['sleeper','sleeper cab','day cab'].includes((truck.tractorType||'').toLowerCase())||truck.heightFt<5||truck.heightFt>13.5||truck.widthFt<5||truck.widthFt>8.5||truck.weightLbs<1500||truck.weightLbs>80000||truck.hazmatEnabled||truck.hazardousGoods?.length||truck.avoidFerries||truck.avoidHighways||truck.avoidResidential||truck.avoidDirtRoads)throw Error('This truck is not eligible for the standard axle-group routing preset.');
  body.acceptedRoutingPreset='STANDARD_SINGLE_53_AXLE_34000';
 }
 return body;
}
export function validateRoute(route,acknowledged=[]){
 if(route?.provider!=='Trimble'||route.truckSafe!==true||route.navigationAllowed!==true||!Number.isFinite(route.distanceMiles)||route.distanceMiles<0||!Number.isFinite(route.durationSeconds)||route.durationSeconds<0||!Array.isArray(route.routeGeometry)||route.routeGeometry.length<2||route.routeGeometry.length>100000||route.routeGeometry.some(p=>!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90))throw Error('The provider did not return a validated truck route.');
 if(route.preferenceWarnings?.some(w=>w.supported===false&&w.requested===true&&(!Object.hasOwn(unsupportedPreferences,w.preference)||!acknowledged.includes(w.preference))))throw Error('The returned route cannot honor all requested preferences. It has not been displayed.');
 return route;
}
export function routePoints(geometry){
 // A schematic overview only, not a basemap or a navigation camera.
 const lats=geometry.map(p=>p[1]);const center=(lats.reduce((a,b)=>Math.min(a,b),Infinity)+lats.reduce((a,b)=>Math.max(a,b),-Infinity))/2;
 const scale=Math.cos(center*Math.PI/180);const projected=geometry.map(([x,y])=>[x*scale,-y]);
 const xs=projected.map(p=>p[0]),ys=projected.map(p=>p[1]);const minX=xs.reduce((a,b)=>Math.min(a,b),Infinity),minY=ys.reduce((a,b)=>Math.min(a,b),Infinity),dx=xs.reduce((a,b)=>Math.max(a,b),-Infinity)-minX,dy=ys.reduce((a,b)=>Math.max(a,b),-Infinity)-minY;
 const factor=Math.min(560/(dx||1e-9),280/(dy||1e-9));return projected.map(([x,y])=>[20+(560-dx*factor)/2+(x-minX)*factor,20+(280-dy*factor)/2+(y-minY)*factor]);
}
