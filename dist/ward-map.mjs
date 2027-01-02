import {personalWardNames} from './borough-hotspots.mjs';
import {createSpeciesLookup,escapeHTML as e} from './bird-cards-data.mjs';
import {formatReportDate} from './report-dates.mjs';
import {loadHistoricalWardSightings,mergeWardSightings} from './ward-sightings-data.mjs';
const londonDay=now=>new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).reduce((o,p)=>(o[p.type]=p.value,o),{});
export function wardActivity(rows,period='all',now=new Date()){
 const d=londonDay(now),end=d.year+'-'+d.month+'-'+d.day;
 const start=period==='30days'?new Date(Date.parse(end+'T00:00:00Z')-29*86400000).toISOString().slice(0,10):period==='year'?d.year+'-01-01':null;
 const counts=new Map([...personalWardNames].map(name=>[name,{reports:0,species:new Set(),latest:null}]));
 for(const r of rows){
  if(!counts.has(r.ward)||r.date>end||(start&&r.date<start))continue;
  const c=counts.get(r.ward);c.reports++;c.species.add(r.latin);if(!c.latest||r.date>c.latest)c.latest=r.date;
 }
 return counts;
}
export function wardFeatures(boundary,counts){
 if(!Array.isArray(boundary?.wards)||boundary.wards.length!==personalWardNames.size||new Set(boundary.wards.map(w=>w.name)).size!==personalWardNames.size||boundary.wards.some(w=>!personalWardNames.has(w.name)||!['Polygon','MultiPolygon'].includes(w.geometry?.type)))throw Error('Ward boundaries unavailable.');
 return {type:'FeatureCollection',features:boundary.wards.map(w=>{
  const c=counts.get(w.name);
  return {type:'Feature',geometry:w.geometry,properties:{name:w.name,reports:c?.reports||0,species:c?.species.size||0,latest:c?.latest||null}};
 })};
}
let sources;
const read=async name=>{const r=await fetch('./data/'+name,{cache:'no-store'});if(!r.ok)throw Error('Ward layer unavailable');return r.json()};
export async function buildWardLayer(feed,period='all'){
 try{
  sources ||= (async()=>{const [history,boundary]=await Promise.all([read('ebird-history.json'),read('hf-wards.json')]);const lookup=createSpeciesLookup(history),archive=await loadHistoricalWardSightings(lookup);return {lookup,boundary,archive:archive.records};})();
  const {lookup,boundary,archive}=await sources;
  const rows=mergeWardSightings(archive,feed,lookup),counts=wardActivity(rows,period),features=wardFeatures(boundary,counts);
  return {features,maximum:Math.max(1,...features.features.map(f=>f.properties.reports)),total:features.features.reduce((sum,f)=>sum+f.properties.reports,0)};
 }catch(err){sources=null;throw err;}
}
export function wardPopup(properties){
 const {name,reports,species,latest}=properties;
 return '<strong>'+e(name)+' ward</strong><br>'+reports.toLocaleString('en-GB')+' ward sighting'+(reports===1?'':'s')+' · '+species+' species or named forms'+(latest?'<br>Latest: '+e(formatReportDate(latest)):'')+'<br><a href="#ward-history" data-route="ward-history" data-ward-name="'+e(name)+'">Browse all sightings in this ward →</a><br><small>Broad area only; no personal location or public access is implied.</small>';
}
