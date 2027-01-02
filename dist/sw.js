const CACHE='hf-bird-board-v74';
const scopeUrl=new URL(self.registration.scope);
const shell=[...['bird-names.js','community-reporting.mjs','london-bird-list.mjs','birdweather-confidence.mjs','local-audio-evidence.mjs','home-editorial.mjs','dashboard.mjs','report-dates.mjs','seasonal-records.mjs','dashboard-data.mjs','dashboard-csv.mjs','dashboard.css','field-guide.css'].map(name=>new URL('./'+name,scopeUrl).href),new URL('./sightings-months.mjs',scopeUrl).href,new URL('./sightings-periods.mjs',scopeUrl).href,new URL('./sightings-history.mjs',scopeUrl).href,new URL('./borough-hotspots.mjs',scopeUrl).href,new URL('./',scopeUrl).href,new URL('./index.html',scopeUrl).href,new URL('./manifest.webmanifest',scopeUrl).href,new URL('./icons/bird.svg',scopeUrl).href,new URL('./data/observations.json',scopeUrl).href,new URL('./data/birdweather.json',scopeUrl).href,new URL('./data/nbn-history.json',scopeUrl).href];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('hf-bird-board-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',event=>{
 const request=event.request;
 if(request.method!=='GET')return;
 const url=new URL(request.url);
 if(url.origin!==location.origin)return;
 const isMonthlyArchive=url.pathname.includes('/data/sightings-archive/');
 const isFeed=url.pathname.endsWith('/data/observations.json')||url.pathname.endsWith('/data/birdweather.json');
 const isRankingAsset=['/data/seasonality_metadata.json','/data/species_migration_calendar.csv','/dashboard.mjs','/report-dates.mjs','/seasonal-records.mjs','/dashboard-data.mjs','/dashboard-csv.mjs','/dashboard.css','/field-guide.css','/sightings-months.mjs','/sightings-periods.mjs','/sightings-history.mjs','/borough-hotspots.mjs','/bird-flight.mjs','/data/bird-flight-outlines.json','/bird-places.mjs','/data/bird-nicknames.json','/species.html','/species-listing.mjs','/species-listing-data.mjs','/bird-card-context.mjs','/ward-sightings-data.mjs','/ward-sightings.mjs','/ward-map.mjs','/data/hf-wards.json','/data/historical-ward-sightings.json','/data/wetland-centre-observations.json','/bird-facts.mjs','/data/bird-facts.json','/bird-names.js','/community-reporting.mjs','/data/community-reporting.json','/london-bird-list.mjs','/birdweather-confidence.mjs','/local-audio-evidence.mjs','/home-editorial.mjs','/bird-cards.mjs','/bird-cards-data.mjs','/bird-cards.css','/data/bird-images.json','/data/ebird-history.json','/data/bird-rankings.json','/data/habitat-overlay.json','/data/habitat-overlay.svg','/bird-rankings.mjs','/ranking-cards.mjs','/bird-rankings-data.mjs','/bird-rankings.css'].some(suffix=>url.pathname.endsWith(suffix));
 if(isFeed||isRankingAsset||isMonthlyArchive){
  event.respondWith(fetch(request,{cache:'no-store'}).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)))}return response}).catch(async()=>await caches.match(request)||new Response(JSON.stringify({source:'offline',records:[]}),{headers:{'Content-Type':'application/json'}})));
  return;
 }
 if(request.mode==='navigate'){
  event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(new URL('./index.html',scopeUrl).href,copy)));}return response}).catch(async()=>await caches.match(request)||await caches.match(new URL('./index.html',scopeUrl).href)));
  return;
 }
 event.respondWith(caches.match(request).then(cached=>cached||fetch(request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)));}return response})));
});
