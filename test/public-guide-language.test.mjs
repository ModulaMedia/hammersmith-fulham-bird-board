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

test('audio page leads with compact period filters, results and optional explanations',()=>{
 const page=read('index.html'),css=read('field-guide.css');
 const section=page.slice(page.indexOf('id="panel-birdweather"'),page.indexOf('id="panel-birdweather"')+9000);
 assert(section.indexOf('id="audio-period-controls"')<section.indexOf('id="birdweather-meta"'));
 assert(section.indexOf('id="birdweather-rows"')<section.indexOf('About these detections'));
 assert.match(section,/Automated identifications; not confirmed sightings/);
 assert.match(section,/85% confidence threshold/);
 assert.deepEqual([...section.matchAll(/data-audio-hours="(\d+)"/g)].slice(0,3).map(m=>Number(m[1])),[24,168,720]);
 assert.match(css,/#audio-period-controls \.sightings-periods\{display:grid;grid-template-columns:repeat\(3/);
 assert.match(css,/\.audio-bird-photo img\{width:100%;height:100%;object-fit:contain/);
});
