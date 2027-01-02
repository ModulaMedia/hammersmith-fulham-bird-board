import {loadHistoricalWardSightings} from './ward-sightings-data.mjs';
import {formatReportDate,formatReportTimestamp} from './report-dates.mjs';
import {publicSpeciesPlaces,workbookNicknames} from './bird-places.mjs';
import {createSpeciesLookup,validateImages,birdSearchText,escapeHTML as e} from './bird-cards-data.mjs';
import {validateFacts} from './bird-facts.mjs';
import {latestLocalReportsWithWardHistory,reconcileCardRankings} from './bird-card-context.mjs';
import {validateRankings,verifyRelease} from './bird-rankings-data.mjs';
import {completeSpeciesListing,listingCSV} from './species-listing-data.mjs';
const read=async name=>{const r=await fetch(`./data/${name}`,{cache:'no-store'});if(!r.ok)throw Error('Public data unavailable');return r.text();};
let rows=[],photos=new Map();
const search=document.querySelector('#listing-search'),sort=document.querySelector('#listing-sort'),status=document.querySelector('#listing-status');
function render(){
 const query=search.value.trim().toLowerCase();const selected=rows.filter(r=>(birdSearchText(r.commonName,r.scientificName)+' '+r.historicalNicknames.join(' ').toLowerCase()).includes(query));
 selected.sort(sort.value==='name'?(a,b)=>a.displayName.localeCompare(b.displayName):sort.value==='latest'?(a,b)=>(b.latestPublicReportDate||'').localeCompare(a.latestPublicReportDate||'')||a.boroughRank-b.boroughRank:(a,b)=>a.boroughRank-b.boroughRank);
 document.querySelector('#listing-rows').innerHTML=selected.map(r=>{const photo=photos.get(r.scientificName);return `<tr><td>${r.boroughRank}</td><td><button type="button" class="bird-species-trigger" data-bird-species="${e(r.scientificName)}" aria-haspopup="dialog">${photo?`<img class="listing-photo" src="${e(photo.smallImageUrl)}" width="80" height="64" alt="" loading="lazy" decoding="async">`:'<span class="listing-no-photo">No verified photo</span>'}${e(r.displayName)}</button>${photo?`<details class="listing-photo-credit"><summary>Photo credit</summary>${e(photo.creator)} · <a href="${e(photo.licenceUrl)}" target="_blank" rel="noreferrer">${e(photo.licence)}</a> · <a href="${e(photo.sourcePage)}" target="_blank" rel="noreferrer">Source</a></details>`:''}<small><i>${e(r.scientificName)}</i></small></td><td>${e(r.historicalNicknames.join(', ')||'Unavailable')}<small>${e(r.nicknameSource||'')}</small></td><td>${r.historicalRecords.toLocaleString('en-GB')}</td><td>${e(formatReportDate(r.lastRecordedInArchive,{alwaysYear:true}))}</td><td>${e(r.latestPublicReportDate?formatReportDate(r.latestPublicReportDate):'No dated local report')}${r.latestPublicLocations.length?`<small>${e(r.latestPublicLocations.join('; '))}</small>`:r.latestPublicReportDate?'<small>Historical archive · location unavailable</small>':''}</td><td>${r.publicPlaces.length?`<details><summary>${r.publicPlaces.length} public location${r.publicPlaces.length===1?'':'s'}</summary><ul>${r.publicPlaces.map(p=>`<li>${p.mapId?`<a href="./#${e(p.mapId)}">${e(p.name)}</a>`:e(p.name)} · ${e(formatReportDate(p.lastReported))}</li>`).join('')}</ul></details>`:'Unavailable'}${r.locationFeedUpdatedAt?`<small>Updated ${e(formatReportTimestamp(r.locationFeedUpdatedAt))}</small>`:''}</td><td>${r.recentRecords===null?'Unavailable':r.recentRank===null?'Unranked':r.recentRank}${r.recentWindowEnd?`<small>${e(formatReportDate(r.recentWindowStart,{alwaysYear:true}))}–${e(formatReportDate(r.recentWindowEnd,{alwaysYear:true}))}</small>`:''}</td><td>${e(r.ukConservation||'Awaiting verification')}</td></tr>`;}).join('')||'<tr><td colspan="9">No matching taxa.</td></tr>';
 status.textContent=`${selected.length} of ${rows.length} birds listed · ${rows.filter(r=>r.latestPublicReportDate).length} with a dated local report · ${rows.filter(r=>r.historicalNicknames.length).length} with historical nicknames (see source labels) · ${photos.size} verified photographs.`;
}
try{
 const lookup=createSpeciesLookup(JSON.parse(await read('ebird-history.json')));let facts=new Map(),ranks=new Map(),nicknames=new Map();try{photos=validateImages(JSON.parse(await read('bird-images.json')),lookup);}catch{}try{nicknames=workbookNicknames(JSON.parse(await read('bird-nicknames.json')),lookup);}catch{}
 const results=await Promise.allSettled(['bird-facts.json','observations.json'].map(read));
 if(results[0].status==='fulfilled')try{facts=validateFacts(JSON.parse(results[0].value),lookup);}catch{}
 const feeds=results.slice(1).filter(r=>r.status==='fulfilled').flatMap(r=>{try{return [JSON.parse(r.value)];}catch{return [];}});
 try{const [raw,meta,calendar]=await Promise.all(['bird-rankings.json','seasonality_metadata.json','species_migration_calendar.csv'].map(read));const data=validateRankings(JSON.parse(raw));await verifyRelease(data,meta,calendar);ranks=reconcileCardRankings(data,lookup);}catch{}
 let history=[];try{history=(await loadHistoricalWardSightings(lookup)).records;}catch{}
 rows=completeSpeciesListing(lookup,facts,latestLocalReportsWithWardHistory(feeds,lookup,history),ranks,publicSpeciesPlaces(feeds,lookup),nicknames);render();document.querySelector('#listing-export').disabled=false;
}catch{status.textContent='The species list is unavailable. Please try again later.';}
search.addEventListener('input',render);sort.addEventListener('change',render);
document.querySelector('#listing-export').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([listingCSV(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='hf-complete-species-listing.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
