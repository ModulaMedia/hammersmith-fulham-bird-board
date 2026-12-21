import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const read=async p=>fs.readFile(new URL('../'+p,import.meta.url),'utf8');
const html=await read('dist/index.html');
const css=await read('dist/field-guide.css');
test('field guide uses only the approved image manifest with exact scientific identity and visible credits',()=>{
 assert.match(html,/latestPhotos=validateImages\(await res.json\(\),createSpeciesLookup\(history\)\)/);
 assert.match(html,/latestPhotos.get\(g.latin\)/);
 assert.match(html,/Species photographs are illustrative, not photographs of these individual sightings/);
 assert.match(html,/id="latest-photo-credits"/);
 assert.match(html,/photo.attribution/);
 assert.match(html,/photo.licenceUrl/);
 assert.match(html,/Displayed as a fitted thumbnail/);
 assert.match(html,/href=".\/field-guide.css"/);
 assert.match(css,/\.sighting-photo img\{[^}]*object-fit:contain/);
 assert.match(css,/\.stat-tile\{[^}]*border:1px solid/);
});
test('human-readable report dates preserve the observed day and display older years',()=>{
 const code=html.slice(html.indexOf('  function reportDate('),html.indexOf('  function renderLatestSightings('));
 const ctx=vm.createContext({Intl,Date});vm.runInContext(code,ctx);
 assert.match(vm.runInContext("reportDate('2026-12-13')",ctx),/^13 December(?: 2026)?$/);
 assert.equal(vm.runInContext("reportDate('2023-02-09')",ctx),'9 February 2023');
 assert.equal(vm.runInContext("reportDate('not a date')",ctx),'not a date');
});
test('field guide styles preserve mobile bottom navigation and avoid external font requests',()=>{
 assert.match(css,/\.app-nav\{[^}]*position:fixed/);
 assert.match(css,/\.app-nav a\[aria-current=page\]/);
 assert.doesNotMatch(css,/@import|https?:\/\//);
});
