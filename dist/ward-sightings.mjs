import {createSpeciesLookup,escapeHTML as e} from './bird-cards-data.mjs';
import {formatReportDate} from './report-dates.mjs';
import {loadHistoricalWardSightings,mergeWardSightings,filterWardSightings} from './ward-sightings-data.mjs';
const panel=document.querySelector('#panel-ward-history');
if(panel){
 const search=panel.querySelector('#ward-search'),ward=panel.querySelector('#ward-filter'),year=panel.querySelector('#ward-year'),status=panel.querySelector('#ward-status'),list=panel.querySelector('#ward-rows'),prev=panel.querySelector('#ward-prev'),next=panel.querySelector('#ward-next'),pageInfo=panel.querySelector('#ward-page');
 let rows=[],lookup,page=0,loading,loaded=false;const size=25;
 const read=async name=>{const r=await fetch('./data/'+name,{cache:'no-store'});if(!r.ok)throw Error('Ward feed unavailable');return r.json()};
 function applyPrefill(){
  if(!loaded||!panel.dataset.prefillWard)return;
  const chosen=panel.dataset.prefillWard;delete panel.dataset.prefillWard;
  if([...ward.options].some(option=>option.value===chosen)){ward.value=chosen;year.value='';search.value='';page=0;render();}
 }
 function render(){
  const filtered=filterWardSightings(rows,{search:search.value,ward:ward.value,year:year.value});
  const pages=Math.max(1,Math.ceil(filtered.length/size));page=Math.min(page,pages-1);
  status.textContent=filtered.length.toLocaleString('en-GB')+' ward sighting'+(filtered.length===1?'':'s')+' · '+new Set(filtered.map(r=>r.latin)).size+' species or named forms';
  list.innerHTML=filtered.slice(page*size,(page+1)*size).map(r=>{
   const bird=lookup.resolve('',r.latin)?'<button type="button" class="bird-species-trigger" data-bird-species="'+e(r.latin)+'" aria-haspopup="dialog">'+e(r.name)+'</button>':'<strong>'+e(r.name)+'</strong>';
   return '<li class="ward-sighting"><div>'+bird+'<span>'+e(r.ward)+' ward</span></div><div><time datetime="'+e(r.date)+'">'+e(formatReportDate(r.date,{alwaysYear:true}))+'</time><span>'+(r.count===null?'Count not recorded':r.count.toLocaleString('en-GB')+' reported')+'</span></div></li>';
  }).join('')||'<li class="empty">No matching ward sightings.</li>';
  prev.disabled=page===0;next.disabled=page+1===pages;pageInfo.textContent='Page '+(page+1)+' of '+pages;
 }
 async function load(){
  if(loaded||loading)return;loading=true;
  try{
   lookup=createSpeciesLookup(await read('ebird-history.json'));
   const [history,live]=await Promise.all([loadHistoricalWardSightings(lookup),read('observations.json').catch(()=>null)]);
   rows=mergeWardSightings(history.records,live,lookup);
   const wardNames=[...new Set(rows.map(r=>r.ward))].sort(),years=[...new Set(rows.map(r=>r.date.slice(0,4)))].sort().reverse();
   ward.innerHTML='<option value="">All wards</option>'+wardNames.map(x=>'<option value="'+e(x)+'">'+e(x)+' ward</option>').join('');
   year.innerHTML='<option value="">All years</option>'+years.map(x=>'<option value="'+x+'">'+x+'</option>').join('');
   const description=panel.querySelector('#ward-archive-method');
   description.textContent='Earlier records come from the validated eBird Basic Dataset archive to '+formatReportDate(history.data.archiveDateRange.last,{alwaysYear:true})+'. The live feed adds available personal-location reports. '+history.data.acceptedSourceReports.toLocaleString('en-GB')+' earlier observations were assigned to borough wards, then grouped by species, ward and date. Records outside the borough, with uncertain location or non-matching identities were withheld. The original archive counts already include its earlier observations; they have not been added twice. The feed is not a complete census and historical gaps may remain. Counts shown are the highest report for each group, not numbers of unique birds.';
   if(!live)description.textContent+=' Current feed unavailable.';
   loaded=true;for(const el of [search,ward,year])el.disabled=false;render();applyPrefill();
  }catch{status.textContent='Ward sightings are unavailable. Refresh the guide to try again.';}
  finally{loading=false;}
 }
 for(const el of [search,ward,year])el.addEventListener(el===search?'input':'change',()=>{page=0;render()});
 prev.addEventListener('click',()=>{if(page>0){page--;render();list.scrollIntoView({block:'start'})}});
 next.addEventListener('click',()=>{page++;render();list.scrollIntoView({block:'start'})});
 new MutationObserver(()=>{if(!panel.hidden){if(loaded)applyPrefill();else void load();}}).observe(panel,{attributes:true,attributeFilter:['hidden']});
 if(!panel.hidden)void load();
}
