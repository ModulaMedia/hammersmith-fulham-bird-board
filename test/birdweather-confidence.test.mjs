import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {BIRDWEATHER_MIN_CONFIDENCE,meetsBirdWeatherConfidence,filterBirdWeatherConfidence,passesBirdWeatherScreen,selectBirdWeatherPeriod,passesLocalBirdWeatherScreen,localAudioReviewReason} from '../dist/birdweather-confidence.mjs';
test('85 percent confidence inclusive, rejecting lower and invalid scores',()=>{
  assert.equal(BIRDWEATHER_MIN_CONFIDENCE,0.85);
  for(const confidence of [0.85,0.9,1,'0.85'])assert(meetsBirdWeatherConfidence({confidence}));
  for(const confidence of [0.7,0.849,0.84999,null,undefined,NaN,Infinity,1.01,'garbage'])assert(!meetsBirdWeatherConfidence({confidence}));
  const feed={updatedAt:'2027-01-01T00:00:00Z',confidenceThreshold:0.7,stations:[{id:'1'}],records:[{latin:'Erithacus rubecula',confidence:.84,timestamp:'2026-12-31T10:00Z'},{latin:'Erithacus rubecula',confidence:.85,timestamp:'2026-12-31T10:00Z'},{latin:'Grus grus',confidence:.98,timestamp:'2026-12-31T10:00Z'}]};
  const filtered=filterBirdWeatherConfidence(feed);
  assert.equal(filtered.updatedAt,feed.updatedAt);assert.equal(filtered.confidenceThreshold,.85);
  assert.equal(filtered.recordCount,1);assert.equal(feed.records.length,3);assert.deepEqual(filtered.stations,feed.stations);
});
test('published BirdWeather snapshot and API updater use same threshold',async()=>{
  const feed=JSON.parse(await fs.readFile(new URL('../dist/data/birdweather.json',import.meta.url),'utf8'));
  assert.equal(feed.confidenceThreshold,.85);assert.equal(feed.recordCount,feed.records.length);
  assert(feed.records.every(passesLocalBirdWeatherScreen));
  const script=await fs.readFile(new URL('../scripts/update-birdweather.mjs',import.meta.url),'utf8');
  assert.match(script,/confidenceGte: confidenceThreshold/);assert.match(script,/const confidenceThreshold = BIRDWEATHER_MIN_CONFIDENCE/);
  assert.match(script,/passesBirdWeatherScreen\(record\)/);
});

test('Black Woodpecker is excluded even at high confidence; London-listed rarities still pass the initial checklist screen',()=>{
  assert(!passesBirdWeatherScreen({latin:'Dryocopus martius',confidence:0.99}));
  assert(!passesBirdWeatherScreen({ebirdCode:'blawoo1',confidence:0.95}));
  assert(!passesBirdWeatherScreen({species:'Black Woodpecker',confidence:0.95}));
  assert(passesBirdWeatherScreen({latin:'Grus grus',confidence:0.99}));
  assert(passesBirdWeatherScreen({latin:'Dendrocopos major',confidence:0.85}));
});

test('rolling audio periods use actual snapshot date, filter future and low-confidence rows',()=>{
 const feed={updatedAt:'2027-01-02T12:00:00Z',periodHours:720,records:[
  {timestamp:'2027-01-02T11:00:00Z',confidence:.9,latin:'Erithacus rubecula'},
  {timestamp:'2026-12-28T12:00:00Z',confidence:.9,latin:'Erithacus rubecula'},
  {timestamp:'2026-12-15T12:00:00Z',confidence:.9,latin:'Erithacus rubecula'},
  {timestamp:'2026-12-01T12:00:00Z',confidence:.9,latin:'Erithacus rubecula'},
  {timestamp:'2027-01-02T12:01:00Z',confidence:.9,latin:'Erithacus rubecula'},
  {timestamp:'2027-01-02T11:00:00Z',confidence:.84,latin:'Erithacus rubecula'}
 ]};
 assert.deepEqual([24,168,720].map(h=>selectBirdWeatherPeriod(feed,h).records.length),[1,2,3]);
 assert.equal(selectBirdWeatherPeriod(feed,720).partial,false);
 assert.equal(selectBirdWeatherPeriod({...feed,periodHours:24},720).partial,true);
 assert.equal(selectBirdWeatherPeriod({...feed,truncated:true},720).partial,true);
});

test('local evidence rejects high-confidence but implausible identifications, including out of season birds',()=>{
 const record={timestamp:'2027-01-02T11:00Z',confidence:.99};
 for(const latin of ['Corvus cornix','Grus grus','Nycticorax nycticorax','Botaurus stellaris','Hirundo rustica','Linaria flavirostris','Dryobates minor']){
   assert(!passesLocalBirdWeatherScreen({...record,latin}),latin);
   assert(localAudioReviewReason({...record,latin}),latin);
 }
 for(const latin of ['Erithacus rubecula','Turdus iliacus','Parus major','Psittacula krameri','Carduelis carduelis']){
   assert(passesLocalBirdWeatherScreen({...record,latin}),latin);
 }
 assert(passesLocalBirdWeatherScreen({...record,latin:'Hirundo rustica',timestamp:'2026-06-01T11:00Z'}));
 assert(!passesLocalBirdWeatherScreen({...record,latin:'Erithacus rubecula',confidence:.84}));
 assert(!passesLocalBirdWeatherScreen({...record,latin:'Erithacus rubecula',timestamp:'invalid'}));
});
