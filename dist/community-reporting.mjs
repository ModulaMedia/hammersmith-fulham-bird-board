// Only report and species counts, no person identifiers or profile links.
const exactKeys=(value,expected)=>value && Object.keys(value).sort().join('|')===expected.sort().join('|');
const validRange=value=>exactKeys(value,['first','last'])&&/^\d{4}-\d{2}-\d{2}$/.test(value.first)&&/^\d{4}-\d{2}-\d{2}$/.test(value.last)&&value.first<=value.last;
function validateRankings(data,minGroup=5){
  if(!Number.isInteger(data.totalContributors)||data.totalContributors<minGroup||!Array.isArray(data.rankings)||data.rankings.length!==Math.min(25,data.totalContributors))throw Error('Invalid name-free rankings');
  let previous=null;
  for(const row of data.rankings){
    if(!exactKeys(row,['reports','speciesReported'])||!Number.isInteger(row.reports)||row.reports<1
      ||!Number.isInteger(row.speciesReported)||row.speciesReported<1||row.speciesReported>row.reports
      ||(previous&&(previous.reports<row.reports||(previous.reports===row.reports&&previous.speciesReported<row.speciesReported))))throw Error('Invalid name-free row');
    previous=row;
  }
}
function validPeriodDates(period){
  if(period.periodKey.includes('_')){
    const [start,end]=period.periodKey.split('_');
    return Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z')===29*86400000&&period.archiveDateRange.first>=start&&period.archiveDateRange.last<=end;
  }
  return period.archiveDateRange.first.startsWith(period.periodKey)&&period.archiveDateRange.last.startsWith(period.periodKey);
}
export function validateCommunityReporting(data) {
  if(!exactKeys(data,['schemaVersion','source','archiveDateRange','totalContributors','minimumGroupSize','rankings','periods'])
    ||data.schemaVersion!==5||data.source!=='eBird Basic Dataset, Hammersmith & Fulham historical archive'
    ||!validRange(data.archiveDateRange)||data.minimumGroupSize!==5||!Array.isArray(data.periods))throw Error('Invalid name-free reporting summary');
  validateRankings(data);
  const keys=new Set();
  for(const period of data.periods){
    if(!exactKeys(period,['periodKey','archiveDateRange','totalContributors','rankings'])||!(/^[0-9]{4}$/.test(period.periodKey)||/^\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}$/.test(period.periodKey))
       ||keys.has(period.periodKey)||!validRange(period.archiveDateRange)
       ||!validPeriodDates(period)
       ||period.archiveDateRange.first<data.archiveDateRange.first||period.archiveDateRange.last>data.archiveDateRange.last
       ||period.totalContributors>data.totalContributors)throw Error('Invalid reporting period');
    keys.add(period.periodKey);validateRankings(period);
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
const rankingsMarkup=rankings=>{
  const rows=rankings.map((row,index)=>`<tr><th scope="row">${index+1}</th><td>${number(row.reports)}</td><td>${number(row.speciesReported)}</td></tr>`);
  return rows.length?`<div class="community-individuals"><table><caption>Top ${rankings.length} birders by borough reports</caption><thead><tr><th scope="col">Rank</th><th scope="col">Reports</th><th scope="col">Species / hybrids</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'<p>Not enough contributor records to show rankings.</p>';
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
  ${rankingsMarkup(entry.rankings)}<p class="community-archive-note">One species report per checklist and contributor. Names and account IDs are not shown. Species and hybrids are counted once per birder.</p>`;
}
function historicalMarkup(data){
  return `<p class="community-archive-meta">Borough records · ${date(data.archiveDateRange.first)} to ${date(data.archiveDateRange.last)}</p>
  <p><strong>${number(data.totalContributors)} birders</strong> contributed reports represented in these records.</p>
  ${rankingsMarkup(data.rankings)}
  <p class="community-archive-note">One species report per checklist and contributor. Names and account IDs are not shown. Species and hybrids are counted once per birder. These are historic reports, not a live leaderboard.</p>`;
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
