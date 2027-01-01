import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {validateCommunityReporting,communityReportingMarkup,communityPeriodMarkup,reportingPeriods} from '../dist/community-reporting.mjs';
const read=async name=>JSON.parse(await fs.readFile(new URL('../dist/data/'+name,import.meta.url),'utf8'));
const data=await read('community-reporting.json'),history=await read('ebird-history.json');
test('ranked reporting bands are grouped, accurate to the historical archive and non-identifying',()=>{
 assert.deepEqual(data.archiveDateRange,history.dataDateRange);
 assert.equal(data.totalContributors,654);
 assert.deepEqual(data.bands.map(b=>[b.minimumReports,b.maximumReports,b.contributors]),[[1000,null,5],[400,999,5],[200,399,6],[100,199,9]]);
 assert.doesNotThrow(()=>validateCommunityReporting(data));
 const html=communityReportingMarkup(data);
 assert.match(html,/1,000\+/);assert.match(html,/Birder 01/);assert.equal((html.match(/<th scope="row">Birder /g)||[]).length,25);assert.match(html,/not a live leaderboard/);assert.match(html,/Reports/);assert.match(html,/Species \/ hybrids/);
 assert(data.bands.every(b=>b.minimumSpecies<=history.species.length));
 assert.doesNotMatch(html,/8842|8,842|2457|2,457|OBSERVER ID|checklistId|userId/);
});
test('publishing small bands, individual identifiers or overcounts fails closed',()=>{
 for(const mutate of [d=>{d.bands[0].contributors=1},d=>{d.bands[0].observerId='private'},d=>{d.bands[0].contributors=700},d=>{d.individualCounts=[8842]},d=>{d.bands.reverse()},d=>{d.bands[0].exactReports=1234},d=>{d.bands[0].minimumSpecies=23}]){
  const copy=structuredClone(data);mutate(copy);assert.throws(()=>validateCommunityReporting(copy));
 }
});

test('last 30 days and this year use London calendar dates and do not invent rankings',()=>{
 const now=new Date('2027-01-01T12:00:00Z');
 const periods=reportingPeriods(now);
 assert.deepEqual(periods.map(p=>p.id),['30days','this-year']);
 assert.equal(periods[0].first,'2026-12-03');assert.equal(periods[0].last,'2027-01-01');
 assert.equal(periods[1].first,'2027-01-01');assert.equal(periods[1].last,'2027-01-01');
 assert.match(communityPeriodMarkup(data,'30days',now),/Individual birder rankings are not available/);
 assert.match(communityPeriodMarkup(data,'this-year',now),/Individual birder rankings are not available/);
 assert.match(communityPeriodMarkup(data,'all',now),/654 birders/);
 assert(data.periods.every(p=>p.bands.every(b=>b.contributors>=5)));
});
