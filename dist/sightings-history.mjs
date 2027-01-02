import {formatReportDate} from './report-dates.mjs';
import {validObservationDate,monthlyTotals} from './sightings-months.mjs';
import {rollingPeriod,periodRecords} from './sightings-periods.mjs';
import {sanitizeBoroughFeed} from './borough-hotspots.mjs';
export function setupSightingsHistory({feed,onSelect,available=true,now,initialPeriod='30days'}) {
  const buttons=[...document.querySelectorAll('[data-period]')],status=document.querySelector('#sightings-coverage'),label=document.querySelector('#sightings-month-label');
  let request=0;
  async function choose(id){
    const clock=now||new Date(),token=++request,period=rollingPeriod(id,clock);
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.period===id)));
    label.textContent=period.start===period.end?formatReportDate(period.end,{now:clock}):`${formatReportDate(period.start,{now:clock})} – ${formatReportDate(period.end,{now:clock})}`;
    status.textContent='Loading sightings…';
    onSelect({period,feed:{...feed,records:[]},loading:true});
    const missing=[],archives=await Promise.all(period.months.map(async month=>{
      try{
        const response=await fetch(`./data/sightings-archive/${month}.json`,{cache:'no-store'});
        if(!response.ok)throw Error('Archive unavailable');
        const archive=await response.json();
        if(archive.schemaVersion!==1||archive.source!=='eBird'||archive.month!==month||!Array.isArray(archive.records)||archive.records.some(r=>!validObservationDate(r.date)||r.date.slice(0,7)!==month||Number(r.year)!==Number(month.slice(0,4))||Number(r.month)!==Number(month.slice(5))))throw Error('Invalid archive');
        return sanitizeBoroughFeed(archive);
      }catch{missing.push(month);return {records:[]};}
    }));
    if(token!==request)return;
    const records=periodRecords(period,archives,sanitizeBoroughFeed(feed).records),totals=monthlyTotals(records);
    const unavailable=!available&&!records.length&&missing.length===period.months.length;
    const stamp=Date.parse(feed.updatedAt),reliable=Number.isFinite(stamp)&&stamp<=clock.getTime()+300000;
    const counts=`${totals.reports} report${totals.reports===1?'':'s'} · ${totals.species} species`;
    const updated=reliable?new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(stamp)).replace(', ', ' at '):null;
    const note=globalThis.navigator?.onLine===false?'Offline · saved sightings':!available?'Update unavailable':!reliable?'Update time unavailable':clock.getTime()-stamp>48*3600000?'Update overdue':'';
    status.textContent=[counts,updated?`Updated ${updated}`:null,note||null,missing.length?'Some reports may be missing':null].filter(Boolean).join(' · ');
    onSelect({period,feed:{...feed,records},totals,unavailable});
  }
  buttons.forEach(button=>button.addEventListener('click',()=>choose(button.dataset.period)));
  choose(['30days','week','today'].includes(initialPeriod)?initialPeriod:'30days');
}
