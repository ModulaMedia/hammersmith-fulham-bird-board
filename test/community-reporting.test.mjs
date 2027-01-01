import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {validateCommunityReporting,communityReportingMarkup} from '../dist/community-reporting.mjs';
const read=async name=>JSON.parse(await fs.readFile(new URL('../dist/data/'+name,import.meta.url),'utf8'));
const data=await read('community-reporting.json'),history=await read('ebird-history.json');
test('ranked reporting bands are grouped, accurate to the historical archive and non-identifying',()=>{
 assert.deepEqual(data.archiveDateRange,history.dataDateRange);
 assert.equal(data.totalContributors,654);
 assert.deepEqual(data.bands.map(b=>[b.minimumReports,b.maximumReports,b.contributors]),[[1000,null,5],[400,999,5],[200,399,6],[100,199,9]]);
 assert.doesNotThrow(()=>validateCommunityReporting(data));
 const html=communityReportingMarkup(data);
 assert.match(html,/1,000\+/);assert.match(html,/5 birders/);assert.match(html,/not a live leaderboard/);
 assert.doesNotMatch(html,/8842|8,842|2457|2,457|OBSERVER ID|checklistId|userId/);
});
test('publishing small bands, individual identifiers or overcounts fails closed',()=>{
 for(const mutate of [d=>{d.bands[0].contributors=1},d=>{d.bands[0].observerId='private'},d=>{d.bands[0].contributors=700},d=>{d.individualCounts=[8842]},d=>{d.bands.reverse()}]){
  const copy=structuredClone(data);mutate(copy);assert.throws(()=>validateCommunityReporting(copy));
 }
});
