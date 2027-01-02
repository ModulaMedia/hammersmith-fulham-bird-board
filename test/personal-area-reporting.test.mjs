import test from 'node:test';
import assert from 'node:assert/strict';
import {wardForPoint,personalAreaReport,mergePersonalAreaRecords,wardSearchCentres} from '../scripts/personal-area-reporting.mjs';
import {sanitizeBoroughFeed} from '../dist/borough-hotspots.mjs';
const synthetic={lng:-.2383518,lat:51.4966678,obsValid:true,comName:'Coal Tit',sciName:'Periparus ater',speciesCode:'coatit2',obsDt:'2027-01-02 11:52',howMany:1,locId:'SECRET-LOCATION',subId:'SECRET-CHECKLIST',locName:'SECRET-NAME',userDisplayName:'SECRET-OBSERVER',locationPrivate:true};
const make=(r,inside=true)=>personalAreaReport(r,(name)=>name,()=>inside);
test('borough ward coverage uses official named wards and rejects unclassified or outside locations',()=>{
 assert.equal(wardSearchCentres.length,21);
 assert.equal(wardForPoint(synthetic.lng,synthetic.lat),'Ravenscourt');
 assert.equal(wardForPoint(0,0),null);
 assert.equal(make(synthetic,false),null);
 assert.equal(make({...synthetic,obsValid:false}),null);
 assert.equal(make({...synthetic,obsDt:'2027-02-30 10:00'}),null);
});
test('only ward, species, date and count survive; repeated records merge at maximum count',()=>{
 const r=make(synthetic);
 assert.equal(r.hotspot,'Ravenscourt ward');assert.equal(r.date,'2027-01-02');assert.equal(r.hotspotId,null);assert.equal(r.checklistId,null);
 assert.equal(r.howMany,1);
 assert(!JSON.stringify(r).includes('SECRET'));assert(!JSON.stringify(r).includes('11:52'));assert(!JSON.stringify(r).includes('51.496'));
 const next=make({...synthetic,subId:'different',howMany:3});
 assert.equal(mergePersonalAreaRecords(r,next).howMany,3);
 const clean=sanitizeBoroughFeed({records:[{...r,locId:'SECRET',lat:51.4967,observer:'SECRET',checklistId:'SECRET'},next]});
 assert.deepEqual(clean.records,[next]);
});
