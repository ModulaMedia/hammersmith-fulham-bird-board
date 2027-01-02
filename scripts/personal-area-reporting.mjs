import fs from 'node:fs/promises';
import {personalWardNames, sanitisePersonalAreaRecord} from '../dist/borough-hotspots.mjs';

// Public administrative boundaries only. Never store a personal location,
// checklist link, observer identifier, coordinate or observation time.
const dataset = JSON.parse(await fs.readFile(new URL('./data/hf-wards.json',import.meta.url),'utf8'));
if(dataset.wards.length!==21 || new Set(dataset.wards.map(w=>w.name)).size!==21 ||
    dataset.wards.some(w=>!personalWardNames.has(w.name))) throw Error('Invalid borough ward dataset');
const polygons = g=>g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
function insideRing([x,y],ring){
 let inside=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [xi,yi]=ring[i],[xj,yj]=ring[j];
  if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
 }
 return inside;
}
export function wardForPoint(lon,lat){
 if(!Number.isFinite(lon)||!Number.isFinite(lat))return null;
 const matches=dataset.wards.filter(w=>polygons(w.geometry).some(p=>insideRing([lon,lat],p[0])&&!p.slice(1).some(r=>insideRing([lon,lat],r))));
 return matches.length===1?matches[0].name:null;
}
// Query broad neighbourhood centres, not individual observation coordinates.
export const wardSearchCentres=dataset.wards.map(w=>{
 const points=polygons(w.geometry).flatMap(p=>p[0]);
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
 return {lng:String((Math.min(...xs)+Math.max(...xs))/2),lat:String((Math.min(...ys)+Math.max(...ys))/2),dist:'1'};
});
export function personalAreaReport(observation,normaliseName,inBorough){
 const lon=Number(observation.lng),lat=Number(observation.lat);
 if(observation.obsValid!==true||observation.lng==null||observation.lat==null||!Number.isFinite(lon)||!Number.isFinite(lat)||!inBorough(lon,lat))return null;
 const ward=wardForPoint(lon,lat);
 if(!ward)return null; // Boundary uncertainty: withhold rather than guess.
 const date=String(observation.obsDt||'').slice(0,10);
 const [year,month]=date.split('-').map(Number);
 return sanitisePersonalAreaRecord({species:normaliseName(observation.comName,observation.sciName),latin:observation.sciName,speciesCode:observation.speciesCode,year,month,date,notable:false,reportType:'personal-area',hotspot:ward+' ward',hotspotId:null,checklistId:null,howMany:observation.howMany});
}
export function mergePersonalAreaRecords(previous,next){
 if(!previous)return next;
 // One species per ward/day. Use the highest reported count, not a sum of
 // potentially repeated observations and not a claim about abundance.
 return {...previous,howMany:Math.max(previous.howMany??-1,next.howMany??-1)<0?null:Math.max(previous.howMany??-1,next.howMany??-1)};
}
