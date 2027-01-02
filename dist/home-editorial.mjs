import {createSpeciesLookup, validateImages, displayName, escapeHTML as e} from './bird-cards-data.mjs';
import {validateFacts} from './bird-facts.mjs';
import {validateRankings} from './bird-rankings-data.mjs';
import {sanitizeBoroughFeed} from './borough-hotspots.mjs';

// All cards are drawn from the validated public archive, verified photographs
// and sourced profiles; the monthly choice is editorial, not a forecast.
export const featuredPlaces = [
  {id:'L1973820',title:'Wormwood Scrubs',label:'Local Nature Reserve',description:'Protected meadow, rough grassland, scrub and woodland. Surveys recorded 76 bird species across the Scrubs in 2024/25.'},
  {id:'L12106898',label:'By the Thames',description:'Discover riverside birdwatching.'},
  {id:'L939893',label:'Local park',description:'Take a closer look at familiar park birds.'}
];
export function chooseMonthlyBird(lookup, photos, facts, rankings, now = new Date()) {
  const month = Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',month:'numeric'}).format(now));
  const pools=new Map(), rankedByName=new Map(rankings.rankings.borough.map(row=>[row.commonName,row]));
  const candidatesForMonth=month=>{
    if(pools.has(month))return pools.get(month);
    const byName=new Map(rankings.rankings.seasonal[String(month)].map(row=>[row.commonName,row]));
    const candidates=lookup.rows.flatMap(row=>{
      const local=byName.get(row.commonName), ranked=rankedByName.get(row.commonName);
      if(!local || !ranked || ranked.scientificName!==row.scientificName || ranked.records!==row.records ||
         !photos.has(row.scientificName) || !facts.get(row.scientificName)?.fields.identification ||
         local.records<2 || local.yearsWithRecords<2)return [];
      const share=local.records/row.records;
      // Low historical reporting frequency or a pronounced monthly pattern.
      // This is not an estimate of abundance or a claim of seasonal absence.
      if(row.records>100 && !(row.records<=350&&share>=0.2))return [];
      const reportedMonths=Object.values(rankings.rankings.seasonal).filter(rows=>rows.some(r=>r.commonName===row.commonName&&r.records>0)).length;
      return [{...row,month,monthRecords:local.records,yearsWithRecords:local.yearsWithRecords,reportedMonths,share}];
    }).sort((a,b)=>b.share-a.share||a.records-b.records||a.scientificName.localeCompare(b.scientificName,'en-GB'));
    pools.set(month,candidates);
    return candidates;
  };
  // Choose the strongest local seasonal candidate for each London calendar
  // month. Avoid an adjacent repeat when another supported candidate exists.
  let selected=null;
  for(let current=1;current<=month;current++){
    const candidates=candidatesForMonth(current);
    if(!candidates.length){selected=null;continue;}
    selected=candidates.find(row=>row.scientificName!==selected?.scientificName)||candidates[0];
  }
  return selected;
}
export function chooseFeaturedPlaces(feed) {
  const {hotspots} = sanitizeBoroughFeed(feed);
  return featuredPlaces.flatMap(place=>{
    const hotspot=hotspots.find(h=>h.locId===place.id);
    return hotspot ? [{...place,name:place.title||hotspot.name}] : [];
  });
}

const name = row => displayName(row.commonName,row.scientificName);
const button = (row, text=name(row)) => `<button type="button" class="bird-species-trigger" data-bird-species="${e(row.scientificName)}" aria-haspopup="dialog">${e(text)}</button>`;
const credit = photo => `<li>${e(displayName(photo.commonName,photo.scientificName))}: ${e(photo.attribution)} · <a href="${e(photo.sourcePage)}" target="_blank" rel="noreferrer">Original</a> · <a href="${e(photo.licenceUrl)}" target="_blank" rel="noreferrer">${e(photo.licence)}</a>. ${e(photo.modifications||'')}</li>`;
const credits = photos => photos.length ? `<details class="editorial-credits"><summary>Photograph credits</summary><ul>${photos.map(credit).join('')}</ul></details>` : '';
const read = async name => {
  const response = await fetch('./data/'+name,{cache:'no-store'});
  if(!response.ok)throw Error('Data unavailable');
  return response.json();
};
export function monthlyMarkup(row, photo, profile) {
  const tip=profile.fields.identification, extra=profile.fields.memorableFact || profile.fields.habitat;
  const monthName=new Intl.DateTimeFormat('en-GB',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2020,row.month-1,1)));
  const evidence=row.reportedMonths===1
    ? `${row.monthRecords} reports across ${row.yearsWithRecords} years, all in ${monthName} in our local archive.`
    : `${row.monthRecords} of ${row.records} historical borough reports were in ${monthName}, across ${row.yearsWithRecords} years.`;
  return `<article class="weekly-feature"><header class="weekly-heading"><p class="editorial-kicker">Bird of the month · ${e(monthName)}</p><h2>${e(name(row))}</h2><p class="weekly-latin">${e(row.scientificName)}</p></header><figure class="weekly-photo"><img src="${e(photo.imageUrl)}" alt="${e(name(row))}" width="${photo.width}" height="${photo.height}" decoding="async"></figure><div class="weekly-copy"><p>${e(tip.value)}</p>${extra ? `<p class="weekly-habitat">${e(extra.value)}</p>`:''}<div class="weekly-evidence"><strong>Why this bird?</strong><p>${e(evidence)}</p><small>Historical reports, not a guarantee of a sighting.</small></div><p class="weekly-profile">${button(row,'Discover this bird →')}</p><details class="editorial-credits"><summary>Photo and fact sources</summary><ul>${credit(photo)}<li><a href="${e(tip.sourceUrl)}" target="_blank" rel="noreferrer">${e(tip.sourceTitle)}</a>${extra&&extra.sourceUrl!==tip.sourceUrl ? ` · <a href="${e(extra.sourceUrl)}" target="_blank" rel="noreferrer">${e(extra.sourceTitle)}</a>`:''}</li><li>Local monthly evidence: eBird historical borough archive. <a href="#seasonal" data-route="seasonal">Birds by month</a></li></ul></details></div></article>`;
}
export function topTenMarkup(lookup, photos, archiveDateRange) {
  const rows=lookup.rows.slice(0,10), shownPhotos=rows.map(row=>photos.get(row.scientificName)).filter(Boolean);
  const date = value => new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
  return `<div class="editorial-section-heading"><div><p class="editorial-kicker">From the local archive</p><h2>Most reported birds</h2></div><a href="#rankings" data-route="rankings">View rankings →</a></div><p class="editorial-deck">The borough’s Top 10 by historical eBird reports, not individual birds.</p><ol class="editorial-top-ten">${rows.map(row=>{const photo=photos.get(row.scientificName);return `<li><figure class="editorial-thumb"><span class="editorial-rank">${row.rank}</span><img src="${e(photo?.smallImageUrl||'./icons/bird.svg')}" alt="" loading="lazy" decoding="async"></figure><div>${button(row)}<span class="editorial-count">${row.records.toLocaleString('en-GB')} reports</span></div></li>`;}).join('')}</ol><p class="editorial-footnote">Archive to ${e(date(archiveDateRange.last))}. Photos illustrate the species.</p>${credits(shownPhotos)}`;
}
export async function renderHomeEditorial() {
  const weekly=document.querySelector('#weekly-bird'), top=document.querySelector('#home-top-ten'), places=document.querySelector('#home-places-list');
  try {
    const feed = await read('observations.json');
    const selections=chooseFeaturedPlaces(feed);
    places.innerHTML=selections.map(place=>`<li><a href="#hotspot-${e(place.id)}" data-hotspot-link="hotspot-${e(place.id)}"><span class="editorial-place-label">${e(place.label)}</span><strong>${e(place.name)}</strong><small>${e(place.description)}</small><span class="editorial-place-arrow" aria-hidden="true">→</span></a></li>`).join('');
  } catch { places.innerHTML=''; }
  try {
    const history=await read('ebird-history.json'), lookup=createSpeciesLookup(history);
    let photos=new Map(),facts=new Map();
    try {photos=validateImages(await read('bird-images.json'),lookup);} catch {}
    if(top){top.innerHTML=topTenMarkup(lookup,photos,history.dataDateRange);top.hidden=false;}
    const leading=lookup.rows[0],rankPrimary=document.querySelector('#tile-ranks-primary');
    if(leading&&rankPrimary)rankPrimary.textContent=name(leading)+' leads the archive';
    try {facts=validateFacts(await read('bird-facts.json'),lookup);} catch {}
    try {
      const rankings=validateRankings(await read('bird-rankings.json'));
      if(rankings.archiveRange.last!==history.dataDateRange.last||rankings.coverage.recordCount!==history.recordCount)throw Error('Archive dates or counts differ');
      const featured=chooseMonthlyBird(lookup,photos,facts,rankings);
      if(featured){
        const photo=photos.get(featured.scientificName);
        weekly.innerHTML=monthlyMarkup(featured,photo,facts.get(featured.scientificName));weekly.hidden=false;
        const monthName=new Intl.DateTimeFormat('en-GB',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2020,featured.month-1,1)));
        const tileName=document.querySelector('#tile-monthly-name'),tileDetail=document.querySelector('#tile-monthly-detail'),tileImage=document.querySelector('#tile-monthly-image'),unavailable=document.querySelector('#monthly-feature-unavailable');
        if(tileName)tileName.textContent=name(featured);
        if(tileDetail)tileDetail.textContent=monthName+' · Discover this seasonal bird';
        if(tileImage)tileImage.src=photo.smallImageUrl||photo.imageUrl;
        if(unavailable)unavailable.hidden=true;
      }else document.querySelector('#monthly-feature-unavailable').textContent='No monthly feature is available.';

    } catch {weekly.hidden=true;const msg=document.querySelector('#monthly-feature-unavailable');if(msg)msg.textContent='Monthly feature unavailable.';}
  } catch { if(top)top.hidden=true; weekly.hidden=true; }
}
if(typeof document!=='undefined')renderHomeEditorial();
