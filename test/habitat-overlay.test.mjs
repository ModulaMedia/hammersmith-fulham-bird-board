import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const read = name => fs.readFile(new URL('../dist/'+name, import.meta.url),'utf8');
const metadata=JSON.parse(await read('data/habitat-overlay.json'));
const svg=await read('data/habitat-overlay.svg');
const html=await read('index.html');
test('mapped habitats have a real published source and explicit reliability limits',()=>{
  assert.match(metadata.dataset,/Natural England Living England 2022–23/);
  assert.equal(metadata.license,'Open Government Licence v3.0');
  assert.deepEqual(metadata.classes.map(x=>x.id),['woodland','grassland','scrub','water']);
  assert.ok(metadata.classes.every(x=>x.high>0));
  assert.match(metadata.description,/not field-confirmed habitat, public access or bird occurrences/);
  assert.match(svg,/id="borough-boundary"/);
  assert.doesNotMatch(svg,/id="[^"]*-(?:low|very-low)"/);
  for(const c of metadata.classes){assert.match(svg,new RegExp('id="'+c.id+'-high"'));if(c.medium)assert.match(svg,new RegExp('id="'+c.id+'-medium"'));}
});
test('overlay is an opt-in local layer, below markers and not a replacement map',()=>{
  assert.match(html,/data-show-habitats/);
  assert.match(html,/id="habitat-toggle"[^>]*aria-pressed="false"/);
  assert.match(html,/imageOverlay\('\.\/data\/habitat-overlay\.svg'/);
  assert.match(html,/pane\.style\.zIndex='350'/);
  assert.match(html,/interactive:false/);
  assert.match(html,/habitatLayer\.remove\(\)/);
  assert.match(html,/Low and very low confidence classes/);
});
