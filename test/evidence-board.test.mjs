import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {historicalMonths,monthlyEvidenceMarkup} from '../dist/seasonal-records.mjs';
const d=JSON.parse(await fs.readFile(new URL('../dist/data/bird-rankings.json',import.meta.url),'utf8'));
const html=await fs.readFile(new URL('../dist/index.html',import.meta.url),'utf8');
test('all historical taxa have twelve observed month counts that sum to archive total',()=>{
 for(const item of d.rankings.borough){
   const chart=historicalMonths(d,item.scientificName);
   assert.equal(chart.months.length,12);assert.equal(chart.months.reduce((n,m)=>n+m.records,0),item.records);
   assert(chart.months.every(m=>m.years>=0&&m.years<=m.records));
 }
 const markup=monthlyEvidenceMarkup(d,'Erithacus rubecula');
 assert.match(markup,/Years with records/);assert.match(markup,/zero records do not prove absence/i);
 assert.doesNotMatch(markup,/expected arrival|expected departure/i);
});
test('grouped latest sightings never attach an old location to the latest date or infer seasonal status',()=>{
 const source=html.slice(html.indexOf('  function groupSightings('),html.indexOf('  function renderLatestSightings('));
 const ctx=vm.createContext({normalizeCommonName:v=>v});vm.runInContext(source,ctx);
 const data=[{species:'Robin',latin:'Erithacus rubecula',date:'2026-12-07',hotspot:'Old park'},{species:'Wren',latin:'Troglodytes troglodytes',date:'2026-12-08',hotspot:'Another park'},{species:'Robin',latin:'Erithacus rubecula',date:'2026-12-13',hotspot:'New park'}];
 ctx.data=data;const result=vm.runInContext('groupSightings(data)',ctx);
 assert.equal(result[0].name,'Robin');assert.equal(result[0].latest,'2026-12-13');assert.deepEqual([...result[0].locations],['New park']);assert.equal(result[0].count,2);
});
test('acoustic groups retain repeated detection counts, latest timestamp and low historical evidence',()=>{
 const source=html.slice(html.indexOf('  function groupAcoustic('),html.indexOf('  function renderBirdWeather('));
 const ctx=vm.createContext({normalizeCommonName:v=>v,Date});vm.runInContext(source,ctx);
 ctx.records=[{species:'Robin',latin:'Erithacus rubecula',timestamp:'2026-12-21T08:00:00Z',station:'A',confidence:.7},{species:'Robin',latin:'Erithacus rubecula',timestamp:'2026-12-21T09:00:00Z',station:'A',confidence:.9},{species:'Crossbill',latin:'Loxia curvirostra',timestamp:'2026-12-21T07:00:00Z',station:'A',confidence:.8}];
 ctx.history={species:[{scientificName:'Erithacus rubecula',records:50}]};
 const result=vm.runInContext('groupAcoustic(records,history)',ctx);
 assert.equal(result.length,2);assert.equal(result[0].count,2);assert.equal(result[0].low,.7);assert.equal(result[0].high,.9);assert.equal(result[1].archiveCount,null);assert.equal(result[1].archiveReady,true);
});

test('latest location names link only to verified public hotspot identities',()=>{
 const source=html.slice(html.indexOf('  function groupSightings('),html.indexOf('  async function loadLatestPhotos('));
 const ctx=vm.createContext({normalizeCommonName:v=>v,esc:v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),hotspotBoardId:l=>'hotspot-'+l.locId,localReports:{hotspots:[{locId:'L1',name:'Public Park'}]}});
 vm.runInContext(source,ctx);
 ctx.rows=[{species:'Robin',latin:'Erithacus rubecula',date:'2026-12-10',hotspot:'Old location',hotspotId:'L1'},{species:'Robin',latin:'Erithacus rubecula',date:'2026-12-13',hotspot:'Public Park',hotspotId:'L1',reportType:'hotspot'},{species:'Robin',latin:'Erithacus rubecula',date:'2026-12-13',hotspot:'Other mapped place',hotspotId:'L2',reportType:'other-location'}];
 const markup=vm.runInContext('locationLinksMarkup(groupSightings(rows)[0])',ctx);
 assert.match(markup,/href="#hotspot-L1" data-hotspot-link="hotspot-L1"/);
 assert.doesNotMatch(markup,/hotspot-L2|Old location/);assert.match(markup,/Other mapped place/);
});
test('most reported orders counts before date, and notable rows keep their own date/location',()=>{
 const source=html.slice(html.indexOf('  function groupSightings('),html.indexOf('  async function loadLatestPhotos('));
 const ctx=vm.createContext({Map,Set,normalizeCommonName:x=>x,esc:x=>String(x),birdNameMarkup:x=>x,reportDate:x=>x,localReports:{hotspots:[]},hotspotBoardId:()=>''});
 vm.runInContext(source,ctx);
 ctx.rows=[{species:'Robin',date:'2026-12-01',hotspot:'Park A',notable:true},{species:'Robin',date:'2026-12-02',hotspot:'Park B'},{species:'Wren',date:'2026-12-03',hotspot:'Park C'}];
 assert.equal(vm.runInContext('groupSightings(rows,"reports")[0].name',ctx),'Robin');
 assert.equal(vm.runInContext('groupSightings(rows,"latest")[0].name',ctx),'Wren');
 const markup=vm.runInContext('notableSightingsMarkup(rows,"title","Last 30 Days")',ctx);
 assert.match(markup,/Robin/);assert.match(markup,/Park A/);assert.doesNotMatch(markup,/Park B|Wren/);
});
