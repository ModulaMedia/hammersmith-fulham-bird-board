import test from 'node:test';
import assert from 'node:assert/strict';
import {londonBirdChecklist,isLondonChecklistSpecies} from '../dist/london-bird-list.mjs';
import {passesBirdWeatherScreen} from '../dist/birdweather-confidence.mjs';
test('the 373 London checklist entries are accounted for, with unresolved groups held',()=>{
  const {scientificNames,scientificAliases,unresolvedGroups,checklistEntries,sourceSha256}=londonBirdChecklist;
  assert.equal(checklistEntries,373);assert.equal(scientificNames.length,371);
  assert.equal(new Set(scientificNames).size,371);assert.equal(unresolvedGroups.length,2);
  assert.equal(scientificNames.length+unresolvedGroups.length,checklistEntries);
  assert.match(sourceSha256,/^[a-f0-9]{64}$/);
  assert(Object.values(scientificAliases).every(name=>scientificNames.includes(name)));
  assert(!isLondonChecklistSpecies('Lanius isabellinus'));
  assert(!isLondonChecklistSpecies('Curruca cantillans'));
});
test('London-only rule rejects high-score unlisted British or overseas birds',()=>{
  assert(!passesBirdWeatherScreen({latin:'Dryocopus martius',confidence:.99}));
  assert(!passesBirdWeatherScreen({latin:'Lagopus muta',confidence:.99}));
  assert(!passesBirdWeatherScreen({latin:'Cygnus atratus',confidence:.99}));
  assert(!passesBirdWeatherScreen({latin:'Anser anser x Branta canadensis',confidence:.99}));
  assert(passesBirdWeatherScreen({latin:'Grus grus',confidence:.99}));
  assert(passesBirdWeatherScreen({latin:'Corvus cornix',confidence:.85}));
  assert(passesBirdWeatherScreen({latin:'Psittacula krameri',confidence:.85}));
  assert(!passesBirdWeatherScreen({latin:'Erithacus rubecula',confidence:.84}));
});
test('scientific-name updates reconcile to existing London species, not extra species',()=>{
 for(const name of ['Sylvia communis','Curruca communis','Sylvia curruca','Curruca curruca','Troglodytes troglodytes','Nannus troglodytes','Emberiza schoeniclus','Schoeniclus schoeniclus'])assert(isLondonChecklistSpecies(name),name);
 assert(!isLondonChecklistSpecies('Unknown bird'));
});
