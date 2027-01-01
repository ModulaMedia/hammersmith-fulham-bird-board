// Only fixed reporting bands of at least five contributors are publishable.
const thresholds=[[1000,null],[400,999],[200,399],[100,199]];
const exactKeys=(value,expected)=>value && Object.keys(value).sort().join('|')===expected.sort().join('|');
export function validateCommunityReporting(data) {
  if(!exactKeys(data,['schemaVersion','source','archiveDateRange','totalContributors','minimumGroupSize','bands'])
    ||data.schemaVersion!==1||data.source!=='eBird Basic Dataset, Hammersmith & Fulham historical archive'
    ||!exactKeys(data.archiveDateRange,['first','last'])||!/^\d{4}-\d{2}-\d{2}$/.test(data.archiveDateRange.first)
    ||!/^\d{4}-\d{2}-\d{2}$/.test(data.archiveDateRange.last)||data.archiveDateRange.first>data.archiveDateRange.last
    ||!Number.isInteger(data.totalContributors)||data.totalContributors<5
    ||data.minimumGroupSize!==5||!Array.isArray(data.bands))throw Error('Invalid grouped reporting summary');
  let prior=-1,total=0;
  for(const band of data.bands){
    const index=thresholds.findIndex(([low,high])=>band.minimumReports===low&&band.maximumReports===high);
    if(!exactKeys(band,['minimumReports','maximumReports','contributors'])||index<=prior||!Number.isInteger(band.contributors)||band.contributors<5)throw Error('Invalid reporting band');
    prior=index;total+=band.contributors;
  }
  if(total>data.totalContributors)throw Error('Reporting bands exceed total contributors');
  return data;
}
const number=value=>value.toLocaleString('en-GB');
const date=value=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
export function communityReportingMarkup(data){
  validateCommunityReporting(data);
  const range=band=>number(band.minimumReports)+(band.maximumReports===null?'+':'–'+number(band.maximumReports));
  return `<p class="community-archive-meta">Historical archive · ${date(data.archiveDateRange.first)} to ${date(data.archiveDateRange.last)}</p>
  <p><strong>${number(data.totalContributors)} birders</strong> contributed reports represented in the archive.</p>
  <ol class="community-bands" aria-label="Most active reporting groups">${data.bands.map(band=>`<li><div><strong>${range(band)}</strong><span>species reports each</span></div><b>${number(band.contributors)} birders</b></li>`).join('')}</ol>
  <p class="community-archive-note">One species report per checklist and contributor. To protect identities, totals are grouped into bands rather than individual rankings. These are historical records, not a live leaderboard.</p>`;
}
async function renderCommunityReporting(){
  const root=document.querySelector('#community-reporting-content');
  try{
    const response=await fetch('./data/community-reporting.json',{cache:'no-store'});
    if(!response.ok)throw Error('Unavailable');
    root.innerHTML=communityReportingMarkup(await response.json());
  }catch{root.textContent='Historical contribution summary is temporarily unavailable.';}
}
if(typeof document!=='undefined')renderCommunityReporting();
