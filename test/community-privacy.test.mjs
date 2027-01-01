import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {sanitizeBoroughFeed} from '../dist/borough-hotspots.mjs';
const html=await fs.readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const old={species:'Robin',date:'2026-12-01',hotspot:'Public park',hotspotId:'L1',checklistId:'S1',observer:'TEST NAME',userDisplayName:'OTHER TEST NAME',observerId:'TEST-ID',howMany:2};
test('current public snapshots contain no named observer fields and retained observations remain intact',async()=>{
 const data=JSON.parse(await fs.readFile(new URL('../dist/data/observations.json',import.meta.url),'utf8'));
 assert(data.records.length>0);
 for(const r of data.records)for(const k of ['observer','observerName','userDisplayName','observerId','userId'])assert(!Object.hasOwn(r,k));
 const clean=sanitizeBoroughFeed({records:[old]});
 assert.equal(clean.records.length,1);
 assert.equal(clean.records[0].species,'Robin');assert.equal(clean.records[0].checklistId,'S1');assert.equal(clean.records[0].howMany,2);
 assert(!JSON.stringify(clean).includes('TEST NAME'));assert(!JSON.stringify(clean).includes('TEST-ID'));
});
test('community activity renders only aggregate reports, checklists, places and taxa',()=>{
 const source=html.slice(html.indexOf('  function renderObservers('),html.indexOf('  function render(){'));
 const root={innerHTML:''};
 const ctx=vm.createContext({originalReports:[{...old,year:2026,month:12},{...old,year:2026,month:12,species:'Wren'},{...old,date:'2026-11-30',species:'Excluded'}],reportDate:v=>v,document:{querySelector:()=>root,addEventListener(){}}});
 vm.runInContext(source,ctx);vm.runInContext("communityRange={label:'Last 30 days',first:'2026-12-01',last:'2026-12-30'};renderObservers()",ctx);
 assert.match(root.innerHTML,/2<\/strong><span>Species reports/);assert.match(root.innerHTML,/1<\/strong><span>Checklists included/);
 assert.doesNotMatch(root.innerHTML,/TEST NAME|TEST-ID/);assert.match(html,/contributor identities remain private/);
});
test('updater never persists observer identity fields',async()=>{
 const code=await fs.readFile(new URL('../scripts/update-ebird.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(code,/observer\s*:\s*observation|userDisplayName/);
});
