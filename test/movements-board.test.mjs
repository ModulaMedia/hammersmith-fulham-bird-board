import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const html=await fs.readFile(new URL('../dist/index.html',import.meta.url),'utf8');
test('home leads with latest sightings and historical monthly records replace prediction panels',()=>{
 assert.match(html,/id="sightings-overview-title">Latest sightings/);
 assert.match(html,/id="panel-seasonal"><summary>Seasonal records/);
 assert.doesNotMatch(html,/id="(?:panel-movements|arrivals-board|departures-board|arrivals-rows|departures-rows)"|data-open-panel="panel-movements"/);
 assert.doesNotMatch(html,/>Arrivals &amp; Departures<|>Bird Arrivals<|>Bird Departures<|>Movements</);
 assert.ok(html.indexOf('id="sightings-overview"')<html.indexOf('id="explore-boards"'));
 assert.match(html,/Zero records do not mean a species was absent/);
});
test('TV view only displays reported sightings and acoustic detections',()=>{
 const groupLine=html.split('\n').find(l=>l.includes('const groups=[{screen:'));
 assert.match(groupLine,/screen:'sightings'/);assert.match(groupLine,/screen:'birdweather'/);
 assert.doesNotMatch(groupLine,/screen:'arrivals'|screen:'departures'|screen:'here'/);
});
