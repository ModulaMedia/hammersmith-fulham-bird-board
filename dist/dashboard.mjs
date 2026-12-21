import {formatReportDate} from './report-dates.mjs';
import {validateRankings,verifyRelease} from './bird-rankings-data.mjs';
import {monthlyEvidenceMarkup} from './seasonal-records.mjs';

document.querySelector('#dashboard-month').textContent=new Intl.DateTimeFormat('en-GB',{month:'long',year:'numeric',timeZone:'Europe/London'}).format(new Date());
const picker=document.querySelector('#seasonal-taxon'),chart=document.querySelector('#seasonal-chart'),coverage=document.querySelector('#seasonal-coverage');
let data;
const render=()=>{if(data)chart.innerHTML=monthlyEvidenceMarkup(data,picker.value);};
picker.addEventListener('change',render);
async function load(){
 try{
  const read=async file=>{const r=await fetch('./data/'+file,{cache:'no-store'});if(!r.ok)throw Error('Missing archive');return r.text();};
  const [raw,meta,calendar]=await Promise.all(['bird-rankings.json','seasonality_metadata.json','species_migration_calendar.csv'].map(read));
  data=validateRankings(JSON.parse(raw));await verifyRelease(data,meta,calendar);
  const rows=[...data.rankings.borough].sort((a,b)=>a.commonName.localeCompare(b.commonName));
  picker.replaceChildren(...rows.map(item=>new Option(item.commonName,item.scientificName)));
  const robin=rows.find(r=>r.scientificName==='Erithacus rubecula');if(robin)picker.value=robin.scientificName;
  coverage.textContent='eBird borough archive: '+formatReportDate(data.archiveRange.first,{alwaysYear:true})+' to '+formatReportDate(data.archiveRange.last,{alwaysYear:true})+' · '+data.coverage.taxonCount+' taxa (including hybrids). The archive is incomplete and recording effort varies.';
  picker.disabled=false;render();
 }catch{
  data=null;chart.innerHTML='';picker.disabled=true;coverage.textContent='The historical archive is unavailable. No seasonal values are estimated.';
 }
}
load();
