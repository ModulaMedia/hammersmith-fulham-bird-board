import {displayName, createSpeciesLookup, validateImages} from './bird-cards-data.mjs';
import {rankedCardsMarkup} from './ranking-cards.mjs';
import {validateRankings, verifyRelease, selectRows, views} from './bird-rankings-data.mjs';

const root = document.querySelector('#panel-rankings');
const control = id => root.querySelector(`#rankings-${id}`);
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const publicViews=['borough','seasonal'];
const labels = {borough:'All time', recent:'Recent Rankings', rising:'Rising Species', seasonal:'Monthly'};
const number = n => n.toLocaleString('en-GB');
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
let data, photos = new Map(), page = 0, activeView = 'borough';
const formatDate = value => new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'UTC'}).format(new Date(`${value}T00:00:00Z`));

function render() {
  const view = activeView;
  const month = Number(control('month').value);
  control('month-label').hidden = view !== 'seasonal';
  const top = ['borough','seasonal'].includes(view) && control('limit').value !== 'all' ? Number(control('limit').value) : null;
  const pageSize = Math.min(top ?? 25,25);
  const rows = selectRows(data, {view, month, top, search:control('search').value, sort:control('sort').value}).filter(r=>view!=='seasonal'||r.records>0);
  if(control('sort').value==='name')rows.sort((a,b)=>displayName(a.commonName,a.scientificName).localeCompare(displayName(b.commonName,b.scientificName),'en-GB'));
  page = Math.min(page, Math.max(0, Math.ceil(rows.length / pageSize) - 1));
  const window = `${formatDate(data.recentWindow.start)}–${formatDate(data.recentWindow.end)} (365 days, inclusive)`;
  const explanations = {
    borough:'Birds with the most historical reports within Hammersmith & Fulham appear first. Birds with equal counts are listed alphabetically. This is not a measure of how many birds live locally.',
    recent:`Archive-relative recent records: ${window}. This is not a live last-year borough census. Birds with no reports have no recent rank.`,
    rising:`Reporting position within ${window}, compared with all-time archive rank. Positive means positions gained; negative means lost. Small samples can move positions considerably. This is not population growth.`,
    seasonal:`${months[month - 1]} reports within Hammersmith & Fulham across all years in our historical archive. These rankings show how often birds were reported, not how many are present today.`
  };
  const sort = control('sort').value;
  const displayOrder = sort === 'records' ? ' Sorted by most reports.' : sort === 'name' ? ' Sorted by common name A–Z.' : '';
  control('explanation').textContent = explanations[view] + displayOrder;
  const headers = view === 'borough' ? ['Borough rank', 'Species or hybrid', 'Historical records', 'First recorded', 'Last recorded']
    : view === 'seasonal' ? ['Month rank', 'Species or hybrid', `${months[month - 1]} records`, 'Years with records']
    : ['Recent rank', 'Species or hybrid', '365-day records', 'All-time rank', 'Positions gained / lost', 'Last recorded'];
  control('head').innerHTML = `<tr>${headers.map(h => `<th scope="col">${escape(h)}</th>`).join('')}</tr>`;
  const taxonLabel = rows.length === 1 ? 'entry' : 'entries';
  control('caption').textContent = `${top === null ? labels[view] : `Top ${top} most reported`} · ${number(rows.length)} matching ${taxonLabel}. Counts are reports, not individual birds.`;
  const visibleRows=rows.slice(page * pageSize,(page + 1) * pageSize);
  if(control('cards'))control('cards').innerHTML=rankedCardsMarkup(visibleRows,photos);
  control('rows').innerHTML = visibleRows.map(r => {
    const taxon = `<span class="rankings-name">${escape(displayName(r.commonName,r.scientificName))}</span><span class="latin">${escape(r.scientificName)}</span>`;
    const time = value => `<time datetime="${escape(value)}">${escape(formatDate(value))}</time>`;
    const delta = r.rankChange === null ? 'No recent records' : r.rankChange > 0 ? `+${r.rankChange}` : String(r.rankChange);
    const cells = view === 'borough' ? [r.rank, taxon, number(r.records), time(r.firstRecorded), time(r.lastRecorded)]
      : view === 'seasonal' ? [r.rank ?? '—', taxon, number(r.records), number(r.yearsWithRecords)]
      : [r.recentRank ?? '—', taxon, number(r.records), r.allTimeRank, delta, time(r.lastRecorded)];
    return `<tr>${cells.map((cell, i) => `<td${i === 0 || i === 2 ? ' class="rankings-number"' : ''}>${cell}</td>`).join('')}</tr>`;
  }).join('') || `<tr><td colspan="${headers.length}">No birds match that common or scientific name.</td></tr>`;
  control('page-status').textContent = rows.length ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, rows.length)} of ${number(rows.length)} ${taxonLabel}` : 'No matching entries';
  control('previous').hidden = control('next').hidden = rows.length <= pageSize;
  control('previous').disabled = page === 0;
  control('next').disabled = (page + 1) * pageSize >= rows.length;
}

async function load() {
  try {
    const read = async name => {
      const response = await fetch(`./data/${name}`, {cache:'no-store'});
      if (!response.ok) throw Error('Missing ranking source');
      return response.text();
    };
    const [json, metadata, calendar] = await Promise.all(['bird-rankings.json', 'seasonality_metadata.json', 'species_migration_calendar.csv'].map(read));
    data = validateRankings(JSON.parse(json));
    await verifyRelease(data, metadata, calendar);
    try {
      const [history,images]=await Promise.all([read('ebird-history.json'),read('bird-images.json')]);
      photos=validateImages(JSON.parse(images),createSpeciesLookup(JSON.parse(history)));
    } catch { photos=new Map(); }
    const taxa = data.rankings.borough;
    const overview = [
      ['Species and hybrids recorded', number(data.coverage.taxonCount)],
      ['Historical reports', number(data.coverage.recordCount)],
      ['Most reported bird', `${displayName(taxa[0].commonName,taxa[0].scientificName)} · ${number(taxa[0].records)}`],
      ['Latest archive date', formatDate(data.archiveRange.last)]
    ];
    control('overview').innerHTML = overview.map(([term, value]) => `<div><dt>${escape(term)}</dt><dd>${escape(value)}</dd></div>`).join('');
    control('coverage').textContent = `${data.source}: ${formatDate(data.archiveRange.first)}–${formatDate(data.archiveRange.last)}. Counts are observation records, not individual birds. Historical coverage and recording effort vary. `;
    control('views').innerHTML = publicViews.map(key => `<details class="rankings-view" name="bird-ranking-views" data-ranking-view="${key}"><summary>${labels[key]}</summary><div class="rankings-view-body"></div></details>`).join('');
    const sections = [...control('views').querySelectorAll('details')];
    function openRanking(section){
      if (!section.open||!publicViews.includes(section.dataset.rankingView)) return;
      // Native details/summary provides keyboard support; also close siblings
      // explicitly for browsers without exclusive details-name support.
      for (const other of sections) if (other !== section) other.open = false;
      activeView = section.dataset.rankingView;
      // A shared control must not carry a previous view's display sort into
      // a newly opened ranking.
      control('sort').value = 'rank';
      page = 0;
      section.querySelector('.rankings-view-body').append(control('workspace'));
      control('workspace').hidden = false;
      render();
    }
    for (const section of sections) section.addEventListener('toggle',()=>openRanking(section));
    control('month').innerHTML = months.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
    control('month').value = new Intl.DateTimeFormat('en-GB',{month:'numeric',timeZone:'Europe/London'}).format(new Date());
    control('controls').disabled = false;
    control('display').hidden = false;
    control('error').hidden = true;
    if(sections[0]){sections[0].open=true;openRanking(sections[0]);}
  } catch {
    control('controls').disabled = true;
    control('display').hidden = true;
    control('error').hidden = false;
    control('error').textContent = 'Bird rankings are temporarily unavailable. Please try again later.';
  }
}
for (const id of ['month', 'sort', 'limit']) control(id).addEventListener('change', () => {page = 0; render();});
control('search').addEventListener('input', () => {page = 0; render();});
control('previous').addEventListener('click', () => {page--; render();});
control('next').addEventListener('click', () => {page++; render();});
load();
