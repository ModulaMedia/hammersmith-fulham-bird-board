import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = path => fs.readFileSync(new URL('../dist/'+path,import.meta.url),'utf8');
test('public wording uses species for recent reports, while archive lists acknowledge hybrids',()=>{
 const home=read('index.html'),rankings=read('bird-rankings.mjs'),seasonal=read('dashboard.mjs'),listing=read('species.html');
 assert.match(home,/stat-label">Species<\/span>/);
 assert.match(home,/Species reported<\/span>/);
 assert.match(home,/Species detected<\/span>/);
 assert.match(home,/data-label="Species detected"/);
 assert.match(home,/How confident is the identification\?/);
 assert.match(home,/species and hybrids, with reports from/);
 assert.match(seasonal,/species and hybrids/);
 assert.match(rankings,/Species and hybrids recorded/);
 assert.match(rankings,/Species or hybrid/);
 assert.match(listing,/species and hybrids in our historical eBird archive/);
 assert.doesNotMatch([home,rankings,seasonal,listing,read('species-listing.mjs'),read('bird-cards-data.mjs'),read('wetland-centre.html')].join('\n'),/Bird types|Detected taxon|detected taxa|named taxa|Hybrid taxon|No taxa match|Recorded taxa|Most recorded taxon/);
});
