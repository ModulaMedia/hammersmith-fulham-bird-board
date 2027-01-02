import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createSpeciesLookup,validateImages} from '../dist/bird-cards-data.mjs';
import {validateRankings,selectRows} from '../dist/bird-rankings-data.mjs';
import {rankedCardsMarkup} from '../dist/ranking-cards.mjs';
const read=async name=>JSON.parse(await fs.readFile(new URL('../dist/data/'+name,import.meta.url),'utf8'));
const history=await read('ebird-history.json'),photos=validateImages(await read('bird-images.json'),createSpeciesLookup(history)), rankings=validateRankings(await read('bird-rankings.json'));
test('illustrated rankings show the supplied canonical ranks, counts and verified photos',()=>{
  for(const view of ['borough','seasonal']){
    const rows=selectRows(rankings,{view,month:1,top:10});
    const html=rankedCardsMarkup(rows,photos);
    assert.equal((html.match(/class="ranking-photo-card"/g)||[]).length,rows.length);
    for(const r of rows){assert(html.includes(`data-bird-species="${r.scientificName}"`));assert(html.includes(`${r.rank}</span>`));assert(html.includes(`${r.records.toLocaleString('en-GB')} ${r.records===1?'report':'reports'}`));if(photos.has(r.scientificName))assert(html.includes(photos.get(r.scientificName).smallImageUrl));}
    assert.match(html,/Photograph credits/);assert.match(html,/aria-haspopup="dialog"/);
  }
});
test('unavailable photos retain correct rank and count with an explicit placeholder; no-result message',()=>{
  const rows=selectRows(rankings,{top:10});const html=rankedCardsMarkup(rows,new Map());
  assert.equal((html.match(/No photo available/g)||[]).length,rows.length);assert.doesNotMatch(html,/Photograph credits/);assert.match(rankedCardsMarkup([],photos),/No birds match/);
});
