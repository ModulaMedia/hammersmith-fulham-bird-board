import {formatReportDate} from './report-dates.mjs';
import {latestPublicReports} from './bird-card-context.mjs';
import {escapeHTML as e} from './bird-cards-data.mjs';
export function publicSpeciesPlaces(feeds,lookup){
 const output=new Map(),seen=new Set();
 for(const feed of feeds)for(const record of feed?.records||[]){
  const accepted=latestPublicReports([{...feed,records:[record]}],lookup);
  for(const [key,value] of accepted){
   const reportKey=JSON.stringify([key,record.hotspotId,value.date,record.checklistId||null]);
   if(seen.has(reportKey))continue;seen.add(reportKey);
   const places=output.get(key)||new Map();
   for(const name of value.locations){
    const hotspot=(feed.hotspots||[]).find(h=>h.locId===record.hotspotId&&h.name===name&&Number.isFinite(Number(h.lat))&&Number.isFinite(Number(h.lng))&&h.lat!==null&&h.lng!==null);
    const id=hotspot&&/^[a-zA-Z0-9_-]+$/.test(hotspot.locId)?'hotspot-'+hotspot.locId:null;
    const previous=places.get(name);
    if(previous){
     previous.reports++;
     if(value.date>previous.lastReported)previous.lastReported=value.date;
     if(previous.mapId!==id)delete previous.mapId;
    }else places.set(name,{name,lastReported:value.date,reports:1,...(id?{mapId:id}:{})});
   }
   output.set(key,places);
  }
 }
 return new Map([...output].map(([key,places])=>[key,[...places.values()].sort((a,b)=>b.reports-a.reports||b.lastReported.localeCompare(a.lastReported)||a.name.localeCompare(b.name))]));
}
export function workbookNicknames(data,lookup){
 if(data.schemaVersion!==1||data.status!=='workbook-supplied'||!Array.isArray(data.taxa))throw Error('Invalid nickname catalogue');
 const output=new Map();
 for(const row of data.taxa){const item=lookup.resolve('',row.scientificName);if(!item||item.commonName!==row.commonName||output.has(row.scientificName)||!Array.isArray(row.names)||row.names.some(n=>typeof n!=='string'||!n.trim()))throw Error('Invalid nickname identity');output.set(row.scientificName,row.names);}
 return output;
}
export function placesMarkup(places=[]){
 const li=p=>`<li><span>${p.mapId?`<a href="./#${e(p.mapId)}" data-hotspot-link="${e(p.mapId)}">${e(p.name)}</a>`:e(p.name)}</span><small><strong>${p.reports} report${p.reports===1?'':'s'}</strong> · Last seen in our records ${e(formatReportDate(p.lastReported))}</small></li>`;
 return `<section class="bird-places-section" aria-labelledby="where-to-find-title"><h3 id="where-to-find-title">Where to look</h3><p>Places with the most available local reports. A bird seen here before may not be here now.</p>${places.length?`<ul>${places.slice(0,3).map(li).join('')}</ul>${places.length>3?`<details class="bird-reports"><summary>More reported locations (${places.length-3})</summary><ul>${places.slice(3).map(li).join('')}</ul></details>`:''}`:'<p>No recent reports from a public birdwatching location are available.</p>'}</section>`;
}
export function namesMarkup(names=[]){return names.length?`<details class="bird-reports bird-workbook-names"><summary>Historical nicknames</summary><p>${e(names.join(', '))}<br><small>From the supplied workbook; not independently source-checked or confirmed as local usage.</small></p></details>`:'';}
