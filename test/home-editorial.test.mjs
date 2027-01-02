import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createSpeciesLookup,validateImages} from '../dist/bird-cards-data.mjs';
import {validateFacts} from '../dist/bird-facts.mjs';
import {chooseMonthlyBird,chooseFeaturedPlaces,monthlyMarkup,topTenMarkup} from '../dist/home-editorial.mjs';
const read=async name=>JSON.parse(await fs.readFile(new URL('../dist/data/'+name,import.meta.url),'utf8'));
const history=await read('ebird-history.json'), lookup=createSpeciesLookup(history);
const rankings=await read('bird-rankings.json');
const photos=validateImages(await read('bird-images.json'),lookup), facts=validateFacts(await read('bird-facts.json'),lookup);
test('monthly feature is stable in a London calendar month and uses a verified image and profile',()=>{
  const first=chooseMonthlyBird(lookup,photos,facts,rankings,new Date('2027-01-01T00:00:00Z'));
  const last=chooseMonthlyBird(lookup,photos,facts,rankings,new Date('2027-01-31T23:59:59Z'));
  const next=chooseMonthlyBird(lookup,photos,facts,rankings,new Date('2027-02-01T00:00:00Z'));
  assert.equal(first.scientificName,last.scientificName);
  assert.equal(first.scientificName,'Bucephala clangula');
  assert.equal(first.month,1);assert.equal(first.monthRecords,2);assert.equal(first.yearsWithRecords,2);assert.equal(first.reportedMonths,1);
  assert.notEqual(first.scientificName,next.scientificName);
  assert(photos.has(first.scientificName));assert(facts.get(first.scientificName).fields.identification);
  const html=monthlyMarkup(first,photos.get(first.scientificName),facts.get(first.scientificName));
  assert.match(html,/Bird of the month/);assert(html.indexOf("Bird of the month")<html.indexOf("<img"));assert(html.indexOf("<h2>")<html.indexOf("<img"));assert.match(html,/Photo and fact sources/);
  assert.match(html,/data-bird-species/);assert.doesNotMatch(html,/Species photograph|<figcaption>/);assert.match(html,/Photo and fact sources/);
  assert.equal(chooseMonthlyBird(lookup,new Map(),facts,rankings,new Date()),null);
});
test('every featured month in 2027 uses repeated reports for that calendar month and a less-reported or seasonal bird',()=>{
  let previous=null;
  for(let day=new Date('2027-01-01T12:00:00Z');day.getUTCFullYear()===2027;day.setUTCMonth(day.getUTCMonth()+1)){
    const featured=chooseMonthlyBird(lookup,photos,facts,rankings,day);
    assert(featured,day.toISOString());
    assert.notEqual(featured.scientificName,previous);previous=featured.scientificName;
    assert(featured.monthRecords>=2 && featured.yearsWithRecords>=2);
    assert(featured.records<=100 || (featured.records<=350 && featured.share>=.2));
    assert.equal(featured.month,day.getUTCMonth()+1);
    const midMonth=new Date(Date.UTC(2027,day.getUTCMonth(),16,12));
    assert.equal(chooseMonthlyBird(lookup,photos,facts,rankings,midMonth).scientificName,featured.scientificName);
    assert(photos.has(featured.scientificName) && facts.get(featured.scientificName).fields.identification);
  }
});
test('homepage top ten exactly matches existing historical borough rankings',async()=>{
  const ranking=await read('bird-rankings.json');
  assert.deepEqual(lookup.rows.slice(0,10).map(r=>[r.scientificName,r.records,r.rank]),ranking.rankings.borough.slice(0,10).map(r=>[r.scientificName,r.records,r.rank]));
  const html=topTenMarkup(lookup,photos,history.dataDateRange);
  assert.equal((html.match(/class="editorial-rank"/g)||[]).length,10);
  assert.match(html,/not individual birds/);assert.match(html,/href="#rankings"/);
});
test('only three verified borough places are selected, no private or outside sites',async()=>{
  const feed=await read('observations.json'), places=chooseFeaturedPlaces(feed);
  assert.deepEqual(places.map(p=>p.id),['L1973820','L12106898','L939893']);
  assert(places.every(p=>feed.hotspots.some(h=>h.locId===p.id)));
  assert.equal(places[0].name,'Wormwood Scrubs');
  assert.equal(places[0].label,'Local Nature Reserve');
  assert.match(places[0].description,/76 bird species across the Scrubs in 2024\/25/);
  assert.deepEqual(chooseFeaturedPlaces({hotspots:[{locId:'L939896',name:'London Wetland Centre'}]}).map(p=>p.id),['L939893']);
});

test('monthly bird changes at London midnight even during British Summer Time',()=>{
 const before=chooseMonthlyBird(lookup,photos,facts,rankings,new Date('2027-07-31T22:59:59Z'));
 const after=chooseMonthlyBird(lookup,photos,facts,rankings,new Date('2027-07-31T23:00:00Z'));
 assert.equal(before.month,7);assert.equal(after.month,8);
});
