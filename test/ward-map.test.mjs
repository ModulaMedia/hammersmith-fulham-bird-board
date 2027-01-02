import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSpeciesLookup} from '../dist/bird-cards-data.mjs';
import {wardActivity,wardFeatures,wardPopup} from '../dist/ward-map.mjs';
import {validateHistoricalWardSightings,mergeWardSightings} from '../dist/ward-sightings-data.mjs';
import {latestLocalReportsWithWardHistory,latestLocalReportMarkup} from '../dist/bird-card-context.mjs';
const read=name=>JSON.parse(fs.readFileSync(new URL('../dist/data/'+name,import.meta.url)));
const lookup=createSpeciesLookup(read('ebird-history.json')),archive=validateHistoricalWardSightings(read('historical-ward-sightings.json'),lookup),live=read('observations.json'),rows=mergeWardSightings(archive,live,lookup);
test('ward aggregation reconciles to grouped entries; only public polygons reach Leaflet',()=>{
 const now=new Date('2027-01-02T12:00Z'),all=wardActivity(rows,'all',now),year=wardActivity(rows,'year',now),month=wardActivity(rows,'30days',now);
 assert.equal([...all.values()].reduce((n,x)=>n+x.reports,0),rows.length);
 assert.equal(year.get('Grove').reports,2);
 assert.equal([...month.values()].reduce((n,x)=>n+x.reports,0),13);
 const features=wardFeatures(read('hf-wards.json'),all);
 assert.equal(features.features.length,21);
 for(const f of features.features){
   assert(['Polygon','MultiPolygon'].includes(f.geometry.type));
   assert.deepEqual(Object.keys(f.properties).sort(),['latest','name','reports','species']);
 }
 const grove=features.features.find(f=>f.properties.name==='Grove');
 assert.match(wardPopup(grove.properties),/data-ward-name="Grove"/);
 assert.doesNotMatch(wardPopup(grove.properties),/latitude|longitude|checklistId|observer/);
});
test('mapped historical wards are a fallback for latest report, never supersede newer recent records',()=>{
 const historical=latestLocalReportsWithWardHistory([],lookup,archive);
 const example=historical.get('Phoenicurus ochruros');assert(example.archiveOnly);assert(example.locations.some(x=>x.endsWith(' ward')));
 assert.match(latestLocalReportMarkup(example),/Historical ward report/);
 assert.doesNotMatch(latestLocalReportMarkup(example),/href=|data-hotspot-link/);
 const laterArchive=historical.get('Spatula clypeata');assert.equal(laterArchive.date,'2026-01-24');assert(laterArchive.archiveLocationUnknown);assert.deepEqual(laterArchive.locations,[]);
 const withRecent=latestLocalReportsWithWardHistory([live],lookup,archive).get('Periparus ater');
 assert.equal(withRecent.date,'2027-01-02');assert(!withRecent.archiveOnly);assert(withRecent.locations.includes('Grove ward'));
});
