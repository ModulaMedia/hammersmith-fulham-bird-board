// Ward/day groupings contain no personal-location IDs, coordinates, names or times.
import {personalWardNames,sanitisePersonalAreaRecord} from './borough-hotspots.mjs';
import {displayName,escapeHTML as e} from './bird-cards-data.mjs';
import {formatReportDate} from './report-dates.mjs';
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const validCount=n=>n===null||(Number.isInteger(n)&&n>=0);
const key=r=>[r.latin,r.date,r.ward].join('|');
export function validateHistoricalWardSightings(data,lookup){
 const fields=['schemaVersion','source','archiveDateRange','sourcePersonalReports','acceptedSourceReports','unmappedSourceReports','excludedIdentityReports','recordCount','records'];
 if(!data||Object.keys(data).length!==fields.length||Object.keys(data).some(k=>!fields.includes(k))||Object.keys(data.archiveDateRange||{}).sort().join(',')!=='first,last')throw Error('Unexpected ward archive fields.');
 if(data?.schemaVersion!==1||data.source!=='eBird borough archive, personal locations'||!Array.isArray(data.records)||
    !validDay(data.archiveDateRange?.first)||!validDay(data.archiveDateRange?.last)||data.recordCount!==data.records.length||
    !['sourcePersonalReports','acceptedSourceReports','unmappedSourceReports','excludedIdentityReports'].every(k=>Number.isInteger(data[k])&&data[k]>=0)||
    data.sourcePersonalReports!==data.acceptedSourceReports+data.unmappedSourceReports+data.excludedIdentityReports||data.recordCount>data.acceptedSourceReports)
   throw Error('Invalid historical ward archive.');
 const seen=new Set();
 return data.records.map(tuple=>{
   if(!Array.isArray(tuple)||tuple.length!==4)throw Error('Unexpected personal ward fields.');
   const [latin,date,ward,count]=tuple,item=lookup.resolve('',latin);
   if(!item||item.scientificName!==latin||!validDay(date)||date<data.archiveDateRange.first||date>data.archiveDateRange.last||!personalWardNames.has(ward)||!validCount(count))throw Error('Invalid historical ward record.');
   const r={latin,name:displayName(item.commonName,latin),date,ward,count,inArchive:true};
   if(seen.has(key(r)))throw Error('Duplicate ward record.');
   seen.add(key(r));return r;
 });
}
export function mergeWardSightings(historical,feed,lookup){
 const rows=new Map(historical.map(r=>[key(r),{...r}]));
 for(const raw of feed?.records||[]){
  const safe=sanitisePersonalAreaRecord(raw);
  if(!safe||!validDay(safe.date)||safe.date>String(feed.updatedAt||'').slice(0,10))continue;
  const item=lookup.resolve('',safe.latin),latin=item?.scientificName||safe.latin;
  const r={latin,name:displayName(item?.commonName||safe.species,latin),date:safe.date,ward:safe.hotspot.slice(0,-5),count:safe.howMany,inArchive:false};
  const old=rows.get(key(r));
  if(!old)rows.set(key(r),r);
  else if((r.count??-1)>(old.count??-1))rows.set(key(r),{...old,count:r.count});
 }
 return [...rows.values()].sort((a,b)=>b.date.localeCompare(a.date)||a.name.localeCompare(b.name)||a.ward.localeCompare(b.ward));
}
let archivePromise;
export async function loadHistoricalWardSightings(lookup){
 try{
  archivePromise ||= fetch('./data/historical-ward-sightings.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Ward archive unavailable');return r.json()});
  const data=await archivePromise;return {data,records:validateHistoricalWardSightings(data,lookup)};
 }catch(error){archivePromise=null;throw error;}
}
export function filterWardSightings(rows,{search='',ward='',year=''}={}){
 const q=String(search).trim().toLowerCase();
 return rows.filter(r=>(!ward||r.ward===ward)&&(!year||r.date.startsWith(year+'-'))&&(!q||(r.name+' '+r.latin).toLowerCase().includes(q)));
}
export function wardSummaryMarkup(rows,latin){
 const species=rows.filter(r=>r.latin===latin);
 if(!species.length)return '';
 const wards=new Map();
 for(const r of species){const v=wards.get(r.ward)||{count:0,last:r.date};v.count++;if(r.date>v.last)v.last=r.date;wards.set(r.ward,v);}
 const sorted=[...wards].sort((a,b)=>b[1].last.localeCompare(a[1].last)||a[0].localeCompare(b[0]));
 return '<details class="bird-reports"><summary>Ward sightings ('+species.length.toLocaleString('en-GB')+')</summary><p>Earlier and recent personal-location reports, grouped by ward, species and day. These are not public places to visit.</p><ul class="ward-summary-list">'+sorted.map(([ward,v])=>'<li><strong>'+e(ward)+' ward</strong> · '+v.count+' '+(v.count===1?'entry':'entries')+' · latest '+e(formatReportDate(v.last,{alwaysYear:true}))+'</li>').join('')+'</ul></details>';
}
