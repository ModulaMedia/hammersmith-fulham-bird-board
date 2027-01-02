import {displayName,escapeHTML as e} from './bird-cards-data.mjs';
const number = n => n.toLocaleString('en-GB');
export function rankedCardsMarkup(rows,photos){
  if(!rows.length)return '<p class="ranking-empty">No birds match that common or scientific name.</p>';
  const used=new Map();
  const cards=rows.map(r=>{
    const name=displayName(r.commonName,r.scientificName);
    const photo=photos.get(r.scientificName);
    if(photo)used.set(r.scientificName,photo);
    return `<li class="ranking-photo-card"><button type="button" class="ranking-card-button bird-species-trigger" data-bird-species="${e(r.scientificName)}" aria-haspopup="dialog"><span class="ranking-card-image"><span class="editorial-rank">${e(r.rank ?? '—')}</span>${photo?`<img src="${e(photo.smallImageUrl)}" alt="" loading="lazy" decoding="async">`:'<span class="ranking-no-photo" aria-hidden="true"><img src="./icons/bird.svg" alt=""> <span>No photo available</span></span>'}</span><span class="ranking-card-copy"><strong>${e(name)}</strong><span class="editorial-count">${number(r.records)} ${r.records===1?'report':'reports'}</span></span></button></li>`;
  }).join('');
  const credits=[...used.values()].map(p=>`<li>${e(displayName(p.commonName,p.scientificName))}: ${e(p.attribution)} · <a href="${e(p.sourcePage)}" target="_blank" rel="noreferrer">Original</a> · <a href="${e(p.licenceUrl)}" target="_blank" rel="noreferrer">${e(p.licence)}</a>. ${e(p.modifications||'')}</li>`).join('');
  return `<ol class="editorial-top-ten ranking-photo-grid" aria-label="Birds in this ranking">${cards}</ol>${credits?`<details class="editorial-credits ranking-photo-credits"><summary>Photograph credits</summary><ul>${credits}</ul></details>`:''}`;
}
