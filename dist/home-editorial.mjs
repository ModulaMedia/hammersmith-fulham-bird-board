import {createSpeciesLookup, validateImages, displayName, escapeHTML as e} from './bird-cards-data.mjs';
import {validateFacts} from './bird-facts.mjs';
import {sanitizeBoroughFeed} from './borough-hotspots.mjs';

// All cards are drawn from the validated public archive, verified photographs
// and sourced profiles; the weekly choice is editorial, not a forecast.
export const featuredPlaces = [
  {id:'L1973820',label:'Open grassland',description:'Explore the Scrubs.'},
  {id:'L12106898',label:'By the Thames',description:'Discover riverside birdwatching.'},
  {id:'L939893',label:'Local park',description:'Take a closer look at familiar park birds.'}
];
const mondayEpoch = Date.UTC(1970,0,5);
export function chooseWeeklyBird(lookup, photos, facts, now = new Date()) {
  const localDate = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const date = type => Number(localDate.find(p=>p.type===type).value);
  const week = Math.floor((Date.UTC(date('year'),date('month')-1,date('day'))-mondayEpoch)/604800000);
  const candidates = lookup.rows.filter(row => row.records>0 && row.scientificName!=='Hirundo rustica' && photos.has(row.scientificName) && facts.get(row.scientificName)?.fields.identification)
    .sort((a,b)=>a.scientificName.localeCompare(b.scientificName,'en-GB'));
  return candidates.length ? candidates[((week%candidates.length)+candidates.length)%candidates.length] : null;
}
export function chooseFeaturedPlaces(feed) {
  const {hotspots} = sanitizeBoroughFeed(feed);
  return featuredPlaces.flatMap(place=>{
    const hotspot=hotspots.find(h=>h.locId===place.id);
    return hotspot ? [{...place,name:hotspot.name}] : [];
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
export function weeklyMarkup(row, photo, profile) {
  const tip=profile.fields.identification;
  return `<article class="weekly-feature"><figure class="weekly-photo"><img src="${e(photo.imageUrl)}" alt="${e(name(row))}" width="${photo.width}" height="${photo.height}" decoding="async"><figcaption>Species photograph</figcaption></figure><div class="weekly-copy"><p class="editorial-kicker">Bird of the week</p><h2>${e(name(row))}</h2><p class="weekly-latin">${e(row.scientificName)}</p><p>${e(tip.value)}</p>${profile.fields.habitat ? `<p class="weekly-habitat">${e(profile.fields.habitat.value)}</p>`:''}<p class="weekly-profile">${button(row,'Discover this bird →')}</p><details class="editorial-credits"><summary>Photo and fact sources</summary><ul>${credit(photo)}<li><a href="${e(tip.sourceUrl)}" target="_blank" rel="noreferrer">${e(tip.sourceTitle)}</a>${profile.fields.habitat ? ` · <a href="${e(profile.fields.habitat.sourceUrl)}" target="_blank" rel="noreferrer">Habitat source</a>`:''}</li></ul></details></div></article>`;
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
    top.innerHTML=topTenMarkup(lookup,photos,history.dataDateRange);top.hidden=false;
    try {facts=validateFacts(await read('bird-facts.json'),lookup);} catch {}
    const featured=chooseWeeklyBird(lookup,photos,facts);
    if(featured){weekly.innerHTML=weeklyMarkup(featured,photos.get(featured.scientificName),facts.get(featured.scientificName));weekly.hidden=false;}
  } catch { top.hidden=true; weekly.hidden=true; }
}
if(typeof document!=='undefined')renderHomeEditorial();
