import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {BIRDWEATHER_MIN_CONFIDENCE,meetsBirdWeatherConfidence,filterBirdWeatherConfidence} from '../dist/birdweather-confidence.mjs';
test('85 percent confidence inclusive, rejecting lower and invalid scores',()=>{
  assert.equal(BIRDWEATHER_MIN_CONFIDENCE,0.85);
  for(const confidence of [0.85,0.9,1,'0.85'])assert(meetsBirdWeatherConfidence({confidence}));
  for(const confidence of [0.7,0.849,0.84999,null,undefined,NaN,Infinity,1.01,'garbage'])assert(!meetsBirdWeatherConfidence({confidence}));
  const feed={updatedAt:'2027-01-01T00:00:00Z',confidenceThreshold:0.7,stations:[{id:'1'}],records:[{confidence:.84},{confidence:.85},{confidence:.98}]};
  const filtered=filterBirdWeatherConfidence(feed);
  assert.equal(filtered.updatedAt,feed.updatedAt);assert.equal(filtered.confidenceThreshold,.85);
  assert.equal(filtered.recordCount,2);assert.equal(feed.records.length,3);assert.deepEqual(filtered.stations,feed.stations);
});
test('published BirdWeather snapshot and API updater use same threshold',async()=>{
  const feed=JSON.parse(await fs.readFile(new URL('../dist/data/birdweather.json',import.meta.url),'utf8'));
  assert.equal(feed.confidenceThreshold,.85);assert.equal(feed.recordCount,feed.records.length);
  assert(feed.records.every(meetsBirdWeatherConfidence));
  const script=await fs.readFile(new URL('../scripts/update-birdweather.mjs',import.meta.url),'utf8');
  assert.match(script,/confidenceGte: confidenceThreshold/);assert.match(script,/const confidenceThreshold = BIRDWEATHER_MIN_CONFIDENCE/);
  assert.match(script,/meetsBirdWeatherConfidence\(record\)/);
});
