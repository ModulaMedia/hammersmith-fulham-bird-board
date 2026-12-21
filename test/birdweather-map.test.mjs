import test from 'node:test';
import assert from 'node:assert/strict';
import {publicRecorder} from '../scripts/birdweather-public-station.mjs';

const station={id:'123',name:'Test station',locationPrivacy:false,portableDetections:false,coords:{lat:51.491234,lon:-0.231234}};

test('fixed public recorder publishes coarse coordinates and boundary status only',()=>{
 assert.deepEqual(publicRecorder(station,()=>true),{id:'123',name:'Test station',lat:51.49,lng:-0.23,inBorough:true});
 assert.equal(publicRecorder(station,()=>false),null);
});
test('privacy, unknown privacy, portable, and missing/invalid coordinates fail closed',()=>{
 for(const fields of [{locationPrivacy:true},{locationPrivacy:undefined},{portableDetections:true},{portableDetections:undefined},{coords:null},{coords:{lat:null,lon:0}},{coords:{lat:100,lon:0}},{coords:{lat:51.49,lon:-190}}])
  assert.equal(publicRecorder({...station,...fields},()=>true),null);
});
