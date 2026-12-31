import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSpeciesLookup,displayName,birdSearchText} from '../dist/bird-cards-data.mjs';
import {validateFacts,factsMarkup} from '../dist/bird-facts.mjs';
import {selectRows} from '../dist/bird-rankings-data.mjs';
const read=n=>JSON.parse(fs.readFileSync(new URL('../dist/data/'+n,import.meta.url)));
const history=read('ebird-history.json'),lookup=createSpeciesLookup(history),rankings=read('bird-rankings.json');
test('British display names retain exact source species, and both naming conventions remain searchable',()=>{
 for(const [latin,name,raw] of [
  ['Columba palumbus','Woodpigeon','Common Wood-Pigeon'],
  ['Anas crecca','Teal','Green-winged Teal'],
  ['Riparia riparia','Sand Martin','Bank Swallow'],
  ['Psittacula krameri','Ring-necked Parakeet','Rose-ringed Parakeet'],
  ['Columba livia','Rock Dove / Feral Pigeon','Rock Pigeon'],
  ['Motacilla alba','Pied/White Wagtail','White Wagtail']
 ]){
  assert.equal(displayName(raw,latin),name);
  assert.equal(lookup.resolve(name).scientificName,latin);
  assert.equal(lookup.resolve(raw).scientificName,latin);
  assert.equal(lookup.resolve(name).commonName,raw);
  assert(birdSearchText(raw,latin).includes(raw.toLowerCase()));
  assert(selectRows(rankings,{search:name}).some(row=>row.scientificName===latin));
 }
 assert.equal(lookup.rows.length,133);
 assert.equal(lookup.resolve('Pied Wagtail').scientificName,'Motacilla alba');
});
test('new common-bird profiles have visible identification, habitat, calls and attributed sources',()=>{
 const facts=validateFacts(read('bird-facts.json'),lookup);
 for(const latin of ['Columba livia','Corvus corone','Columba palumbus','Pica pica','Psittacula krameri','Turdus merula','Larus argentatus','Cyanistes caeruleus','Chroicocephalus ridibundus','Troglodytes troglodytes']){
  const profile=facts.get(latin);
  assert(profile?.fields.identification?.value&&profile.fields.habitat?.value&&profile.fields.call?.value);
  const markup=factsMarkup(profile);
  assert.match(markup,/Identification tips/);assert.match(markup,/Habitat: where to look/);assert.match(markup,/Listen for/);assert.match(markup,/<details><summary>Fact sources/);
 }
});
