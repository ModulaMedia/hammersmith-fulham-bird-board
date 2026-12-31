import {displayName,escapeHTML as e} from './bird-cards-data.mjs';

export const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// Counts and distinct years come from the validated historical ranking release;
// never infer continuous presence, arrival, departure, or population size.
export function historicalMonths(data, scientificName) {
  const item=data.rankings.borough.find(r=>r.scientificName===scientificName);
  if(!item)return null;
  const months=MONTHS.map((month,i)=>{
    const row=data.rankings.seasonal[String(i+1)].find(r=>r.commonName===item.commonName);
    if(!row)throw Error('Missing monthly archive row');
    return {month,records:row.records,years:row.yearsWithRecords};
  });
  return {item,months};
}
export function monthlyEvidenceMarkup(data,scientificName) {
  const result=historicalMonths(data,scientificName);
  if(!result)return '<p>No matching historical archive evidence.</p>';
  const {item,months}=result;
  const largest=Math.max(1,...months.map(m=>m.records));
  return '<div class="seasonal-title"><strong>'+e(displayName(item.commonName,item.scientificName))+'</strong><span class="latin">'+e(item.scientificName)+'</span><p>'+item.records.toLocaleString('en-GB')+' observation records in the available archive.</p></div><table class="seasonal-table"><caption>Monthly observation records and years with records</caption><thead><tr><th scope="col">Month</th><th scope="col">Reports</th><th scope="col">Years with records</th></tr></thead><tbody>'+months.map(m=>'<tr><th scope="row">'+m.month+'</th><td><div class="seasonal-bar" aria-hidden="true"><span style="width:'+Math.round(m.records/largest*100)+'%"></span></div><span>'+m.records+'</span></td><td>'+m.years+'</td></tr>').join('')+'</tbody></table><p class="seasonal-caveat">Historical reports only. Coverage varies across months and years; zero records do not prove absence.</p>';
}
