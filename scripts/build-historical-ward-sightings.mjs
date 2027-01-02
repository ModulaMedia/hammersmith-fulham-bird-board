// Build only anonymised ward/day/species records from the user's authorised
// private EBD export. Raw personal locations, names, IDs, and coordinates
// are never written to the repository, public JSON, or logs.
import fs from 'node:fs/promises';
import {parseCsvRows} from '../dist/dashboard-csv.mjs';
import {wardForPoint} from './personal-area-reporting.mjs';
const input=process.argv[2], output=process.argv[3];
if(!input||!output)throw Error('Usage: build-historical-ward-sightings.mjs PRIVATE_EBD.csv PUBLIC_OUTPUT.json');
if(input===output)throw Error('Input and output must differ.');
const history=JSON.parse(await fs.readFile(new URL('../dist/data/ebird-history.json',import.meta.url),'utf8'));
const expected=new Map(history.species.map(x=>[x.commonName+'|'+x.scientificName,x.records]));
const archive=parseCsvRows((await fs.readFile(input,'utf8')).replace(/^\uFEFF/,''));
const header=archive.shift(),idx=Object.fromEntries(header.map((x,i)=>[x,i]));
for(const k of ['COMMON NAME','SCIENTIFIC NAME','LOCALITY TYPE','LATITUDE','LONGITUDE','OBSERVATION DATE','OBSERVATION COUNT','APPROVED'])
 if(!(k in idx))throw Error('Required archive column unavailable.');
const get=(row,key)=>String(row[idx[key]]??'').trim();
const result=await fetch('https://www.planning.data.gov.uk/entity/8600296.geojson',{signal:AbortSignal.timeout(60000)});
if(!result.ok)throw Error('Borough boundary unavailable.');
const raw=await result.json(),g=raw.type==='Feature'?raw.geometry:raw.type==='FeatureCollection'?raw.features[0]?.geometry:raw;
if(!g||!['Polygon','MultiPolygon'].includes(g.type))throw Error('Borough boundary invalid.');
const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;
function inRing(x,y,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const [xi,yi]=ring[i],[xj,yj]=ring[j];
 if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
}return inside;}
const counts=new Map(),grouped=new Map();
let rawPersonal=0,accepted=0,unmapped=0,heldSpecies=0;
for(const row of archive){
 const latin=get(row,'SCIENTIFIC NAME'),name=get(row,'COMMON NAME'),pair=name+'|'+latin,personal=get(row,'LOCALITY TYPE')==='P';
 if(personal)rawPersonal++;
 if(!expected.has(pair)){if(personal)heldSpecies++;continue;}
 if(get(row,'APPROVED')!=='1')throw Error('Unapproved row in validated archive scope.');
 counts.set(pair,(counts.get(pair)||0)+1);
 if(!personal)continue;
 const day=get(row,'OBSERVATION DATE');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day||day<history.dataDateRange.first||day>history.dataDateRange.last)throw Error('Invalid archived observation date.');
 const lngText=get(row,'LONGITUDE'),latText=get(row,'LATITUDE'),lng=Number(lngText),lat=Number(latText);
 if(!lngText||!latText||!Number.isFinite(lng)||!Number.isFinite(lat)||!polygons.some(p=>inRing(lng,lat,p[0])&&!p.slice(1).some(r=>inRing(lng,lat,r)))){unmapped++;continue;}
 const ward=wardForPoint(lng,lat);
 if(!ward){unmapped++;continue;}
 accepted++;
 const countText=get(row,'OBSERVATION COUNT'),n=countText===''?NaN:Number(countText),count=Number.isInteger(n)&&n>=0?n:null;
 const key=[latin,day,ward].join('|'),old=grouped.get(key);
 if(!old||(count??-1)>(old[3]??-1))grouped.set(key,[latin,day,ward,count]);
}
if(counts.size!==expected.size||[...expected].some(([key,n])=>counts.get(key)!==n))throw Error('Source does not match the validated historical species archive.');
const records=[...grouped.values()].sort((a,b)=>b[1].localeCompare(a[1])||a[0].localeCompare(b[0])||a[2].localeCompare(b[2]));
if(!records.length)throw Error('No validated personal-location reports available.');
const data={schemaVersion:1,source:'eBird borough archive, personal locations',archiveDateRange:history.dataDateRange,sourcePersonalReports:rawPersonal,acceptedSourceReports:accepted,unmappedSourceReports:unmapped,excludedIdentityReports:heldSpecies,recordCount:records.length,records};
await fs.writeFile(output,JSON.stringify(data)+'\n');
console.log(JSON.stringify({rawPersonal,accepted,unmapped,heldSpecies,grouped:records.length,species:new Set(records.map(r=>r[0])).size,wards:new Set(records.map(r=>r[2])).size,first:records.at(-1)[1],last:records[0][1]}));
