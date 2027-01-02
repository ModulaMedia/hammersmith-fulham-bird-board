import {formatReportDate,formatReportTimestamp} from './report-dates.mjs';
import {escapeHTML as e} from './bird-cards-data.mjs';
import {sanitisePersonalAreaRecord} from './borough-hotspots.mjs';
const date=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
// Extract only public display fields. Never pass observation objects to the card.
export function latestPublicReports(feeds,lookup){
 const byTaxon=new Map();
 for(const feed of feeds){
  if(feed?.source!=='eBird' || !Array.isArray(feed.records) || !Number.isFinite(Date.parse(feed.updatedAt)))continue;
  const directory=new Map((feed.hotspots||[]).map(h=>[h.locId,h.name]));
  if(feed.hotspotId && feed.hotspotName)directory.set(feed.hotspotId,feed.hotspotName);
  for(const record of feed.records){
   const item=lookup.resolve('',record.latin),location=directory.get(record.hotspotId);
   if(!item || !location || !date(record.date) || record.date>feed.updatedAt.slice(0,10) || (record.reportType && record.reportType!=='hotspot'))continue;
   const existing=byTaxon.get(item.scientificName);
   if(!existing || record.date>existing.date)byTaxon.set(item.scientificName,{date:record.date,locations:[location],feedUpdatedAt:feed.updatedAt});
   else if(record.date===existing.date){if(!existing.locations.includes(location))existing.locations.push(location);existing.locations.sort();existing.feedUpdatedAt=[existing.feedUpdatedAt,feed.updatedAt].sort()[0];}
  }
 }
 return byTaxon;
}
// Keep public places distinct from ward-level sightings. Only the already
// anonymised date, ward and maximum reported count can reach a species card.
export function latestLocalReports(feeds,lookup){
 const result=latestPublicReports(feeds,lookup);
 for(const feed of feeds){
  if(feed?.source!=='eBird'||!Array.isArray(feed.records)||!Number.isFinite(Date.parse(feed.updatedAt)))continue;
  for(const raw of feed.records){
   const record=sanitisePersonalAreaRecord(raw);
   if(!record||record.date>feed.updatedAt.slice(0,10))continue;
   const item=lookup.resolve('',record.latin);
   if(!item)continue;
   const key=item.scientificName,previous=result.get(key);
   if(previous&&previous.date>record.date)continue;
   const current=previous?.date===record.date?previous:{date:record.date,locations:[],feedUpdatedAt:feed.updatedAt};
   if(!current.locations.includes(record.hotspot))current.locations.push(record.hotspot);
   current.locations.sort();
   current.areaCounts ||= {};
   const prior=current.areaCounts[record.hotspot];
   current.areaCounts[record.hotspot]=Math.max(prior??-1,record.howMany??-1)<0?null:Math.max(prior??-1,record.howMany??-1);
   current.feedUpdatedAt=[current.feedUpdatedAt,feed.updatedAt].sort()[0];
   result.set(key,current);
  }
 }
 return result;
}
// Extend dated public/ward reports with mapped archive wards, while retaining
// the existing historical species aggregate as a separate source.
export function latestLocalReportsWithWardHistory(feeds,lookup,historicalRows=[]){
 const result=latestLocalReports(feeds,lookup);
 for(const row of historicalRows){
   if(!row.inArchive||!date(row.date))continue;
   const item=lookup.resolve('',row.latin);if(!item)continue;
   const name=row.ward+' ward',prior=result.get(item.scientificName);
   if(prior&&prior.date>row.date)continue;
   const entry=prior?.date===row.date?prior:{date:row.date,locations:[],areaCounts:{},archiveOnly:true,feedUpdatedAt:null};
   if(!entry.locations.includes(name))entry.locations.push(name);
   entry.locations.sort();
   entry.areaCounts ||= {};
   const old=entry.areaCounts[name];entry.areaCounts[name]=Math.max(old??-1,row.count??-1)<0?null:Math.max(old??-1,row.count??-1);
   result.set(item.scientificName,entry);
 }
 // The validated historical aggregate can have a later date whose location
 // is unavailable. Retain that date without attributing it to an older ward.
 for(const item of lookup.rows){
   const prior=result.get(item.scientificName),archiveDate=item.lastRecorded;
   if(date(archiveDate)&&(!prior||archiveDate>prior.date))
     result.set(item.scientificName,{date:archiveDate,locations:[],archiveOnly:true,archiveLocationUnknown:true,feedUpdatedAt:null});
 }
 return result;
}
function reportLocationsMarkup(latest,places=[]){
 const mapIds=new Map(places.filter(p=>p.mapId).map(p=>[p.name,p.mapId]));
 return (latest?.locations||[]).map(name=>{
  if(Object.hasOwn(latest?.areaCounts||{},name)){
   const count=latest.areaCounts[name];
   return e(name)+(Number.isInteger(count)?' ('+count+' reported)':'');
  }
  return mapIds.has(name)?`<a href="./#${e(mapIds.get(name))}" data-hotspot-link="${e(mapIds.get(name))}">${e(name)}</a>`:e(name);
 }).join('; ');
}
export function latestLocalReportMarkup(latest,places=[]){
 if(!latest)return '<section class="bird-latest-local"><h3>Latest local sighting</h3><p>No dated local report available.</p></section>';
 return `<section class="bird-latest-local" aria-labelledby="latest-local-report-title"><h3 id="latest-local-report-title">Latest local sighting</h3><p><strong><time datetime="${e(latest.date)}">${e(formatReportDate(latest.date))}</time></strong> · ${reportLocationsMarkup(latest,places)||'Location unavailable'}${latest.archiveOnly?(latest.archiveLocationUnknown?' <small>Historical archive</small>':' <small>Historical ward report</small>'):''}</p></section>`;
}
export function reconcileCardRankings(data,lookup){
 if(data.rankings.borough.length!==lookup.rows.length)throw Error('Archive/rank mismatch');
 const result=new Map();
 for(const row of data.rankings.borough){
  const item=lookup.resolve('',row.scientificName);
  if(!item || item.commonName!==row.commonName || item.records!==row.records || item.lastRecorded!==row.lastRecorded || item.rank!==row.rank)throw Error('Archive/rank mismatch');
  const recent=data.rankings.recent.find(r=>r.commonName===row.commonName);
  result.set(row.scientificName,{rank:recent.recentRank,records:recent.records,start:data.recentWindow.start,end:data.recentWindow.end,firstRecorded:row.firstRecorded});
 }
 return result;
}
export function contextMarkup(item,recent,latest,places=[]){
 if(!item)return '';
 const locationLinks=reportLocationsMarkup(latest,places);
 return `<details class="bird-reports"><summary>Borough reporting details</summary>${recent?`<p>First recorded in archive: <strong>${e(formatReportDate(recent.firstRecorded,{alwaysYear:true}))}</strong></p><p>Recent reporting rank: <strong>${recent.rank===null?'Unranked (no records)':recent.rank}</strong> · ${recent.records.toLocaleString('en-GB')} observation records</p><p>Archive window: ${e(formatReportDate(recent.start,{alwaysYear:true}))} – ${e(formatReportDate(recent.end,{alwaysYear:true}))} (365 days). Reporting position, not abundance or population trend.</p>`:'<p>Recent reporting rank unavailable: a matching validated archive release is required.</p>'}${latest?`<p>Latest available local report: <strong>${locationLinks||"Location unavailable"}</strong> · <time datetime="${e(latest.date)}">${e(formatReportDate(latest.date))}</time></p><p>${latest.archiveOnly?(latest.archiveLocationUnknown?'Historical eBird archive; location unavailable.':'Historical eBird ward record.'):'Feed snapshot updated '+e(formatReportTimestamp(latest.feedUpdatedAt))+'.'} Public hotspots and anonymised ward-level reports; the available location records are incomplete and this is not necessarily the latest borough sighting.</p>`:'<p>No matching local report is available in the loaded eBird feeds. This does not establish absence.</p>'}</details>`;
}
