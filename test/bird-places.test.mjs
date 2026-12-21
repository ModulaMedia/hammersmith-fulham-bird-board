import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createSpeciesLookup} from '../dist/bird-cards-data.mjs';import {publicSpeciesPlaces,workbookNicknames,namesMarkup} from '../dist/bird-places.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../dist/data/'+n,import.meta.url)));const lookup=createSpeciesLookup(read('ebird-history.json'));
test('workbook names preserve supplied provenance and exact identity across 60 taxa',()=>{const names=workbookNicknames(read('bird-nicknames.json'),lookup);assert.equal(names.size,60);assert.match(namesMarkup(names.get('Erithacus rubecula')),/not independently source-checked/);assert.match(namesMarkup(['<script>']),/&lt;script&gt;/);});
test('all public places deduplicate by place and retain latest report per place while withholding private records',()=>{const feed={source:'eBird',updatedAt:'2026-10-28T12:00:00Z',hotspots:[{locId:'A',name:'Park A'},{locId:'B',name:'Park B'}],records:[{latin:'Erithacus rubecula',hotspotId:'A',date:'2026-10-01'},{latin:'Erithacus rubecula',hotspotId:'A',date:'2026-10-02'},{latin:'Erithacus rubecula',hotspotId:'B',date:'2026-10-03'},{latin:'Erithacus rubecula',hotspotId:'SECRET',date:'2026-10-04'}]};assert.deepEqual(publicSpeciesPlaces([feed],lookup).get('Erithacus rubecula'),[{name:'Park A',lastReported:'2026-10-02',reports:2},{name:'Park B',lastReported:'2026-10-03',reports:1}]);});
test('species places with verified public hotspot coordinates link to the matching map marker',async()=>{
 const {placesMarkup}=await import('../dist/bird-places.mjs');
 const feed={source:'eBird',updatedAt:'2026-12-21T12:00:00Z',hotspots:[{locId:'L123',name:'Park A',lat:51.49,lng:-0.23}],records:[{latin:'Erithacus rubecula',hotspotId:'L123',date:'2026-12-10'}]};
 const rows=publicSpeciesPlaces([feed],lookup).get('Erithacus rubecula');
 assert.match(placesMarkup(rows),/href="\.\/#hotspot-L123" data-hotspot-link="hotspot-L123"/);
});
