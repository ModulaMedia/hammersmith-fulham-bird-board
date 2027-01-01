// Fixed, broad historical bands avoid publishing per-person ranks or counts.
const thresholds=[1000,400,200,100,50,20,10];
const exactKeys=(value,expected)=>value && Object.keys(value).sort().join('|')===expected.sort().join('|');
const validRange=value=>exactKeys(value,['first','last'])&&/^\d{4}-\d{2}-\d{2}$/.test(value.first)&&/^\d{4}-\d{2}-\d{2}$/.test(value.last)&&value.first<=value.last;
function validateBands(data,minGroup=5){
  if(!Number.isInteger(data.totalContributors)||data.totalContributors<minGroup||!Array.isArray(data.bands))throw Error('Invalid grouped counts');
  let previousFloor=Infinity,total=0;
  for(const band of data.bands){
    const low=band.minimumReports,high=band.maximumReports;
    if(!exactKeys(band,['minimumReports','maximumReports','contributors','minimumSpecies','maximumSpecies'])||!thresholds.includes(low)||low>=previousFloor
      ||(high===null?previousFloor!==Infinity:(!thresholds.includes(high+1)||high<low||high>=previousFloor))
      ||!Number.isInteger(band.contributors)||band.contributors<minGroup
      ||!Number.isInteger(band.minimumSpecies)||band.minimumSpecies<1||(band.minimumSpecies!==1&&band.minimumSpecies%10!==0)
      ||!Number.isInteger(band.maximumSpecies)||band.maximumSpecies<band.minimumSpecies||band.maximumSpecies%10!==9)throw Error('Invalid reporting band');
    previousFloor=low;total+=band.contributors;
  }
  if(total>data.totalContributors)throw Error('Reporting bands exceed total contributors');
}
function validPeriodDates(period){
  if(period.periodKey.includes('_')){
    const [start,end]=period.periodKey.split('_');
    return Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z')===29*86400000&&period.archiveDateRange.first>=start&&period.archiveDateRange.last<=end;
  }
  return period.archiveDateRange.first.startsWith(period.periodKey)&&period.archiveDateRange.last.startsWith(period.periodKey);
}
export function validateCommunityReporting(data) {
  if(!exactKeys(data,['schemaVersion','source','archiveDateRange','totalContributors','minimumGroupSize','bands','periods'])
    ||data.schemaVersion!==4||data.source!=='eBird Basic Dataset, Hammersmith & Fulham historical archive'
    ||!validRange(data.archiveDateRange)||data.minimumGroupSize!==5||!Array.isArray(data.periods))throw Error('Invalid grouped reporting summary');
  validateBands(data);
  const keys=new Set();
  for(const period of data.periods){
    if(!exactKeys(period,['periodKey','archiveDateRange','totalContributors','bands'])||!(/^[0-9]{4}$/.test(period.periodKey)||/^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/.test(period.periodKey))
       ||keys.has(period.periodKey)||!validRange(period.archiveDateRange)
       ||!validPeriodDates(period)
       ||period.archiveDateRange.first<data.archiveDateRange.first||period.archiveDateRange.last>data.archiveDateRange.last
       ||period.totalContributors>data.totalContributors)throw Error('Invalid reporting period');
    keys.add(period.periodKey);validateBands(period);
  }
  return data;
}
const number=value=>value.toLocaleString('en-GB');
const date=value=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
export function reportingPeriods(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/London'}).formatToParts(now);
  const val=type=>Number(parts.find(p=>p.type===type).value);
  const year=val('year'),month=val('month'),day=val('day'),end=Date.UTC(year,month-1,day);
  const last=new Date(end).toISOString().slice(0,10),first=new Date(end-29*86400000).toISOString().slice(0,10);
  return [
    {id:'30days',key:first+'_'+last,label:'Last 30 days',first,last},
    {id:'this-year',key:String(year),label:'This year',first:year+'-01-01',last}
  ];
}
const bandsMarkup=bands=>{
  const range=band=>number(band.minimumReports)+(band.maximumReports===null?'+':'–'+number(band.maximumReports));
  let index=0;
  const rows=bands.flatMap(band=>Array.from({length:band.contributors},()=>{
    const label='Birder '+String(++index).padStart(2,'0');
    return `<tr><th scope="row">${label}</th><td>${range(band)}</td><td>${number(band.minimumSpecies)}–${number(band.maximumSpecies)}</td></tr>`;
  }));
  return rows.length?`<div class="community-individuals"><table><caption>Most active birders · anonymised ranges</caption><thead><tr><th scope="col">Birder</th><th scope="col">Reports</th><th scope="col">Species / hybrids</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<p>No reporting groups large enough to share anonymously.</p>';
};
export function communityPeriodMarkup(data,periodId='30days',now=new Date()){
  validateCommunityReporting(data);
  if(periodId==='all')return historicalMarkup(data);
  const period=reportingPeriods(now).find(item=>item.id===periodId);
  if(!period)throw Error('Unknown reporting period');
  const entry=data.periods.find(item=>item.periodKey===period.key);
  if(!entry)return `<p class="community-archive-note">Individual birder rankings are not available for this period. The recent eBird feed does not provide stable observer identifiers.</p>`;
  const partial=entry.archiveDateRange.first>period.first||entry.archiveDateRange.last<period.last;
  return `<p class="community-archive-meta">Contributor records · ${date(entry.archiveDateRange.first)} to ${date(entry.archiveDateRange.last)}</p>
  ${partial?`<p class="community-partial"><strong>Incomplete period.</strong> Only historic records in the dates above are included.</p>`:''}
  <p><strong>${number(entry.totalContributors)} birders</strong> contributed reports represented in these records.</p>
  ${bandsMarkup(entry.bands)}<p class="community-archive-note">One species report per checklist and contributor. Each row represents one birder. Counts are shown as shared ranges; labels do not identify people or establish exact ranks.</p>`;
}
function historicalMarkup(data){
  return `<p class="community-archive-meta">Historical archive · ${date(data.archiveDateRange.first)} to ${date(data.archiveDateRange.last)}</p>
  <p><strong>${number(data.totalContributors)} birders</strong> contributed reports represented in these records.</p>
  ${bandsMarkup(data.bands)}
  <p class="community-archive-note">One species report per checklist and contributor. Each row represents one birder. Counts are shown as shared ranges; labels do not identify people or establish exact ranks. These are historic reports, not a live leaderboard.</p>`;
}
export function communityReportingMarkup(data){validateCommunityReporting(data);return historicalMarkup(data);}
async function renderCommunityReporting(){
  const root=document.querySelector('#community-reporting-content'),recent=document.querySelector('#community-recent-contributors');
  const controls=document.querySelector('#community-period-controls'),choices=reportingPeriods();
  let active='30days',data=null;
  function select(id){
    const period=choices.find(choice=>choice.id===id);
    if(!period)return;
    active=id;
    for(const button of controls.querySelectorAll('[data-community-period]'))button.setAttribute('aria-pressed',String(button.dataset.communityPeriod===id));
    document.dispatchEvent(new CustomEvent('community-period-changed',{detail:period}));
    if(data)recent.innerHTML=communityPeriodMarkup(data,id);
  }
  controls.querySelectorAll('[data-community-period]').forEach(button=>button.addEventListener('click',()=>select(button.dataset.communityPeriod)));
  select(active);
  try{
    const response=await fetch('./data/community-reporting.json',{cache:'no-store'});
    if(!response.ok)throw Error('Unavailable');
    data=validateCommunityReporting(await response.json());
    root.innerHTML=communityReportingMarkup(data);
    recent.innerHTML=communityPeriodMarkup(data,active);
  }catch{root.textContent='Historical contribution summary is temporarily unavailable.';recent.textContent='Individual contributor rankings are unavailable.';}
}
if(typeof document!=='undefined')renderCommunityReporting();
