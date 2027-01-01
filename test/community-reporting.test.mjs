import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {validateCommunityReporting,communityReportingMarkup,communityPeriodMarkup,reportingPeriods} from '../dist/community-reporting.mjs';
const read=async name=>JSON.parse(await fs.readFile(new URL('../dist/data/'+name,import.meta.url),'utf8'));
const data=await read('community-reporting.json'),history=await read('ebird-history.json');
test('individual counts have no names or identifiers and match archive coverage',()=>{
 assert.deepEqual(data.archiveDateRange,history.dataDateRange);
 assert.equal(data.totalContributors,654);
 assert.equal(data.rankings.length,25);
 assert.doesNotThrow(()=>validateCommunityReporting(data));
 assert(data.rankings.every(b=>b.speciesReported<=history.species.length));
 assert(data.rankings.reduce((n,b)=>n+b.reports,0)<=history.recordCount);
 const html=communityReportingMarkup(data);
 assert.match(html,/Top 25 birders by borough reports/);
 assert.equal((html.match(/<th scope="row">/g)||[]).length,25);
 assert.match(html,/Species \/ hybrids/);
 assert.doesNotMatch(html,/OBSERVER ID|checklistId|userId|href=/);
});
test('publishing individual identifiers, invalid counts or unsorted rankings fails closed',()=>{
 for(const mutate of [d=>{d.rankings[0].observerId='private'},d=>{d.rankings[0].reports=0},d=>{d.rankings[0].speciesReported=0},d=>{d.rankings.reverse()},d=>{d.rankings.pop()}]){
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
 assert(data.periods.every(p=>p.rankings.length>=5));
});
