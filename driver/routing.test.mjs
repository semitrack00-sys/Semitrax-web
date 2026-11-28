import test from 'node:test';import assert from 'node:assert/strict';import {routeRequest,validateRoute,routePoints} from './routing.mjs';
const truck={id:'test',isDefault:true,revision:2,verifiedRevision:2,verificationState:'VERIFIED',heightFt:13.5,widthFt:8.5,lengthFt:53,weightLbs:80000,currentWeightLbs:null,weightPerAxleLbs:null,axleCount:5,trailerCount:1,trailerType:'Dry Van',tractorType:'Sleeper',hazmatEnabled:false,hazardousGoods:[],avoidFerries:false,avoidTolls:true,avoidResidential:false,avoidHighways:false,avoidDirtRoads:false};
const coords={originLat:'39',originLng:'-119',destinationLat:'40',destinationLng:'-120'};
test('preserves saved values and requires explicit consent for missing axle preset',()=>{const omitted=routeRequest(truck,coords,true,false);assert.equal(omitted.truck.weightPerAxleLbs,null);assert.equal(omitted.acceptedRoutingPreset,undefined);const r=routeRequest(truck,coords,true,true);assert.equal(r.truck.weightPerAxleLbs,null);assert.equal(r.truck.weightLbs,80000);assert.equal(r.acceptedRoutingPreset,'STANDARD_SINGLE_53_AXLE_34000');assert.equal(r.truck.avoidTolls,true);assert.equal(truck.weightPerAxleLbs,null);assert.throws(()=>routeRequest(truck,coords,false,true),/Confirm/);});
test('never relaxes restriction, verification, or preset eligibility',()=>{for(const preference of ['avoidHighways','avoidResidential','avoidDirtRoads'])assert.throws(()=>routeRequest({...truck,[preference]:true},coords,true,true),/cannot be enforced/);assert.throws(()=>routeRequest({...truck,verifiedRevision:1},coords,true,true),/verified default/);assert.throws(()=>routeRequest({...truck,isDefault:false},coords,true,true),/verified default/);assert.throws(()=>routeRequest({...truck,trailerCount:2},coords,true,true),/not eligible/);});
test('rejects missing and malformed coordinates and does not infer origin',()=>{for(const value of ['', ' ', 'NaN','Infinity','91'])assert.throws(()=>routeRequest(truck,{...coords,originLat:value},true,true));assert.throws(()=>routeRequest(truck,{...coords,destinationLat:'39',destinationLng:'-119'},true,true),/different/);});
const route={provider:'Trimble',truckSafe:true,navigationAllowed:true,distanceMiles:30,durationSeconds:3600,routeGeometry:[[-119,39],[-120,40]]};
test('rejects passenger, unverified, malformed and unsupported preference routes',()=>{assert.equal(validateRoute(route),route);for(const bad of [{provider:'Mapbox'},{truckSafe:false},{navigationAllowed:false},{routeGeometry:[[500,39],[2,3]]},{durationSeconds:NaN},{preferenceWarnings:[{supported:false,requested:true}]}])assert.throws(()=>validateRoute({...route,...bad}));});
test('schematic geometry remains bounded, including large and degenerate geometry',()=>{for(const geometry of [route.routeGeometry,[[1,1],[1,1]],Array.from({length:100000},(_,i)=>[i/10000,35+i/100000])]){const points=routePoints(geometry);assert.equal(points.length,geometry.length);assert.ok(points.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=19.99&&x<=580.01&&y>=19.99&&y<=300.01));}});

test('only explicitly acknowledged preferences are allowed for planning without changing saved values',()=>{
 const configured={...truck,avoidResidential:true,avoidDirtRoads:true};
 assert.throws(()=>routeRequest(configured,coords,true,false,['avoidResidential']),/Avoid dirt/);
 const r=routeRequest(configured,coords,true,false,['avoidResidential','avoidDirtRoads']);
 assert.equal(r.truck.avoidResidential,true);assert.equal(r.truck.avoidDirtRoads,true);assert.equal(configured.avoidResidential,true);
 assert.throws(()=>routeRequest(configured,coords,true,true,['avoidResidential','avoidDirtRoads']),/not eligible/);
 const warned={...route,preferenceWarnings:[{preference:'avoidResidential',supported:false,requested:true}]};
 assert.equal(validateRoute(warned,['avoidResidential']),warned);
 assert.throws(()=>validateRoute(warned),/cannot honor/);
 assert.throws(()=>validateRoute({...warned,preferenceWarnings:[{preference:'height',supported:false,requested:true}]},['height']),/cannot honor/);
 assert.throws(()=>validateRoute({...warned,truckSafe:false},['avoidResidential']),/validated/);
});
test('never replaces an actual axle-group weight with a preset',()=>{const measured={...truck,weightPerAxleLbs:32000};assert.equal(routeRequest(measured,coords,true,false).truck.weightPerAxleLbs,32000);assert.throws(()=>routeRequest(measured,coords,true,true),/already supplied/);});
