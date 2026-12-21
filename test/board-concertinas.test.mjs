import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const html=await fs.readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf('  let hotspotMap=null;'),html.indexOf('  function renderObservers('));

function environment() {
  const focused=[],scrolled=[],markers=[],mapCalls=[],boards=new Map();
  const panel={hidden:true};
  const makeBoard=id=>({id,open:false,matches:selector=>selector==='details.hotspot-list',querySelector:()=>({focus:()=>focused.push(id)}),scrollIntoView:()=>scrolled.push(id),addEventListener(name,handler){this[name]=handler;}});
  boards.set('hotspot-L1',makeBoard('hotspot-L1'));boards.set('hotspot-L2',makeBoard('hotspot-L2'));
  const root={innerHTML:'',querySelector:()=>null,querySelectorAll:()=>[...boards.values()]};
  const mapRoot={innerHTML:''};
  const map={setView(...args){mapCalls.push(['view',...args]);return this;},fitBounds(...args){mapCalls.push(['bounds',...args]);},invalidateSize(){mapCalls.push(['resize']);},stop(){mapCalls.push(['stop']);},remove(){mapCalls.push(['remove']);}};
  const L={map(node,options){mapCalls.push(['create',options]);return map;},tileLayer(){return {addTo(){}};},circleMarker(point,options){
    const attributes={},events={};
    const element={setAttribute:(key,value)=>attributes[key]=value,addEventListener:(key,handler)=>events[key]=handler};
    const marker={attributes,events,handlers:{},style:options,setStyle(value){Object.assign(this.style,value);},bindTooltip(value){this.tooltip=value;},bindPopup(value){this.popup=value;},on(name,handler){this.handlers[name]=handler;},addTo(){},openPopup(){this.popupOpened=true;},getElement:()=>element};
    markers.push(marker);return marker;
  }};
  const context=vm.createContext({L,console,Map,Number,String,Set,actualRecords:[],actualPeriod:{label:'Last 30 Days'},months:['January'],normalizeCommonName:name=>name,
    birdweatherFeed:{records:[],stations:[]},reportDate:x=>x,
    esc:value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
    speciesListMarkup:()=>'<ul><li>Public taxon</li></ul>',addSpeciesReport(entry,row){entry.reports++;entry.species.set(row.latin,{name:row.species});},
    localReports:{hotspots:[{locId:'L1',name:'Public Park',lat:51.49,lng:-.23},{locId:'L1',name:'Public Park',lat:51.49,lng:-.23},{locId:'L2',name:'Public Gardens',lat:51.50,lng:-.22}],records:[]},
    document:{getElementById:id=>boards.get(id),querySelector:selector=>selector==='#panel-hotspots'?panel:selector==='#hotspot-totals'?root:selector==='#hotspot-map'?mapRoot:null,querySelectorAll:()=>[...boards.values()]}
  });
  vm.runInContext(source,context);
  return {context,focused,scrolled,markers,mapCalls,boards,panel,root,mapRoot};
}
test('hotspot selection opens exactly its matching list and focuses its summary',()=>{
  const e=environment();e.boards.get('hotspot-L2').open=true;
  vm.runInContext("openHotspotBoard('hotspot-L1')",e.context);
  assert.equal(e.panel.hidden,false);assert.equal(e.boards.get('hotspot-L1').open,true);assert.equal(e.boards.get('hotspot-L2').open,false);
  assert.deepEqual(e.focused,['hotspot-L1']);assert.deepEqual(e.scrolled,['hotspot-L1']);
  vm.runInContext("openHotspotBoard('missing')",e.context);assert.equal(e.focused.length,1);
});
test('map markers deduplicate public location IDs and support click, Enter and Space',()=>{
  const e=environment();vm.runInContext('renderHotspotMap(new Map())',e.context);
  assert.equal(e.markers.length,2);
  const marker=e.markers[0];assert.equal(marker.attributes.role,'button');assert.equal(marker.attributes.tabindex,'0');
  assert.equal(marker.attributes['aria-controls'],'hotspot-L1');assert.match(marker.attributes['aria-label'],/Public Park/);
  marker.handlers.click();assert.equal(e.boards.get('hotspot-L1').open,true);assert.equal(marker.attributes['aria-expanded'],'true');
  e.markers[1].events.keydown({key:'Enter',preventDefault(){}});assert.equal(e.boards.get('hotspot-L2').open,true);assert.equal(e.boards.get('hotspot-L1').open,false);
  marker.events.keydown({key:' ',preventDefault(){}});assert.equal(e.boards.get('hotspot-L1').open,true);
  marker.events.keydown({key:'Escape',preventDefault(){throw Error('Unexpected key handling');}});
});
test('popup link opens the same list without relying on a browser hash jump',()=>{
  const e=environment();vm.runInContext('renderHotspotMap(new Map())',e.context);
  let callback,prevented=false;
  e.markers[0].handlers.popupopen({popup:{getElement:()=>({querySelector:()=>({addEventListener:(name,handler)=>callback=handler})})}});
  callback({preventDefault(){prevented=true;}});
  assert.ok(prevented);assert.equal(e.boards.get('hotspot-L1').open,true);
});
test('map disables stale zoom animations and refits on visible-panel resize',()=>{
  const e=environment();vm.runInContext('renderHotspotMap(new Map());fitHotspotMap()',e.context);
  const options=e.mapCalls.find(c=>c[0]==='create')[1];assert.equal(options.zoomAnimation,false);assert.equal(options.markerZoomAnimation,false);
  assert.ok(e.mapCalls.filter(c=>c[0]==='resize').length>=2);
  assert.ok(e.mapCalls.filter(c=>c[0]==='bounds').every(c=>c[2].animate===false));
});
test('hotspot groups close only sibling lists; community activity contains no individual boards',()=>{
  const e=environment();vm.runInContext('setupEntityAccordions(document.querySelector("#hotspot-totals"))',e.context);
  e.boards.get('hotspot-L1').open=true;e.boards.get('hotspot-L2').open=true;e.boards.get('hotspot-L2').toggle();
  assert.equal(e.boards.get('hotspot-L1').open,false);
  assert.match(html,/<details class="entity-board hotspot-list" name="hotspot-lists"/);
  assert.doesNotMatch(html,/<details class="entity-board contributor-list" name="contributor-lists"/);
  assert.match(html,/setTimeout\(fitHotspotMap,0\)/);
});
test('report aliases with the same hotspot ID use one list and preserve counts',()=>{
  const e=environment();
  vm.runInContext("actualRecords=[{year:2026,month:1,reportType:'hotspot',hotspot:'Old public name',hotspotId:'L1',species:'Bird',latin:'Avis test'},{year:2026,month:1,reportType:'hotspot',hotspot:'Public Park',hotspotId:'L1',species:'Bird',latin:'Avis test'}];renderHotspotTotals(2026,1)",e.context);
  assert.equal((e.root.innerHTML.match(/id="hotspot-L1"/g)||[]).length,1);
  assert.match(e.root.innerHTML,/1 species · 2 species reports/);
  assert.match(e.root.innerHTML,/Public Park/);assert.doesNotMatch(e.root.innerHTML,/Old public name/);
  vm.runInContext('renderHotspotTotals(2026,1)',e.context);
  assert.ok(e.mapCalls.findIndex(c=>c[0]==='stop')<e.mapCalls.findIndex(c=>c[0]==='remove'));
});
test('lists remain usable when map library is unavailable',()=>{
  const e=environment();vm.runInContext('L=undefined;renderHotspotTotals(2026,1)',e.context);
  assert.match(e.root.innerHTML,/details class="entity-board hotspot-list"/);
  assert.match(e.mapRoot.innerHTML,/Open a hotspot list below/);
});
test('ranking views use exclusive native concertinas instead of a dropdown',async()=>{
  const ui=await fs.readFile(new URL('../dist/bird-rankings.mjs',import.meta.url),'utf8');
  assert.doesNotMatch(html,/id="rankings-view"/);
  assert.match(ui,/class="rankings-view" name="bird-ranking-views"/);
  assert.match(ui,/section\.addEventListener\('toggle'/);
  assert.match(ui,/other\.open = false/);
  assert.match(ui,/append\(control\('workspace'\)\)/);
  assert.match(ui,/publicViews=\['borough','leastRecorded'\]/);for(const title of ['Most recorded','Least recorded'])assert.ok(ui.includes(title));
  for(const [,script]of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(script);
});

test('opening a ranking resets a carried display sort and restores fewest-first ordering',async()=>{
  const {views,selectRows}=await import('../dist/bird-rankings-data.mjs');
  const data=JSON.parse(await fs.readFile(new URL('../dist/data/bird-rankings.json',import.meta.url),'utf8'));
  const ui=await fs.readFile(new URL('../dist/bird-rankings.mjs',import.meta.url),'utf8');
  const controls=new Map();
  const sections=views.map(view=>({open:false,dataset:{rankingView:view},querySelector:()=>({append(){}}),addEventListener(name,handler){this[name]=handler;}}));
  const control=id=>{
    if(!controls.has(id))controls.set(id,{value:id==='sort'?'rank':id==='month'?'10':'',innerHTML:'',textContent:'',querySelectorAll:()=>sections,addEventListener(){}});
    return controls.get(id);
  };
  const context=vm.createContext({document:{querySelector:()=>({querySelector:selector=>control(selector.slice('#rankings-'.length))})},views,selectRows,validateRankings:value=>value,verifyRelease:async()=>{},fetch:async()=>({ok:true,text:async()=>JSON.stringify(data)}),Intl,Date});
  vm.runInContext(ui.replace(/^import[^\n]+\n/,'').replace(/load\(\);\s*$/,''),context);
  await vm.runInContext('load()',context);
  control('sort').value='records';
  const least=sections.find(s=>s.dataset.rankingView==='leastRecorded');
  least.open=true;least.toggle();
  assert.equal(control('sort').value,'rank');
  assert.match(control('rows').innerHTML,/^<tr><td class="rankings-number">1<\/td><td><span class="rankings-name">Bohemian Waxwing/);
  assert.doesNotMatch(control('explanation').textContent,/Display override/);
  control('sort').value='records';vm.runInContext('render()',context);
  assert.match(control('rows').innerHTML,/^<tr><td class="rankings-number">133<\/td><td><span class="rankings-name">Rock Pigeon/);
  assert.match(control('explanation').textContent,/Display override: records, highest first/);
  const borough=sections.find(s=>s.dataset.rankingView==='borough');
  borough.open=true;borough.toggle();
  assert.equal(least.open,false);
  assert.equal(control('sort').value,'rank');
  assert.match(control('rows').innerHTML,/^<tr><td class="rankings-number">1<\/td><td><span class="rankings-name">Rock Pigeon/);
});

test('existing map adds public recorders distinctly and keeps hotspot selection unchanged',()=>{
 const e=environment();
 vm.runInContext("birdweatherFeed={records:[{stationId:'1',species:'Robin'},{stationId:'1',species:'Robin'},{stationId:'1',species:'Dunnock'},{stationId:'2',species:'Wren'}],stations:[{id:'1',name:'Public recorder',lat:51.49,lng:-0.23,inBorough:true},{id:'2',name:'Outside recorder',lat:51.45,lng:-0.22,inBorough:false}]};renderHotspotMap(new Map())",e.context);
 assert.equal(e.markers.length,3);
 const recorder=e.markers[2];
 assert.equal(recorder.style.fillColor,'#b66b13');
 assert.match(recorder.popup,/3 automated detections · 2 taxa/);
 assert.match(recorder.popup,/approximate location/);
 assert.match(recorder.popup,/not verified sightings/);
 recorder.events.keydown({key:'Enter',preventDefault(){}});
 assert.equal(recorder.popupOpened,true);
 assert.equal(e.boards.get('hotspot-L1').open,false);
 e.markers[0].handlers.click();assert.equal(e.boards.get('hotspot-L1').open,true);
});
test('marker sizes increase with collected reporting activity and zero is smallest',()=>{
 const e=environment();const radii=vm.runInContext('[hotspotRadius(0,30),hotspotRadius(1,30),hotspotRadius(8,30),hotspotRadius(30,30)]',e.context);
 assert.ok(radii[0]<radii[1]&&radii[1]<radii[2]&&radii[2]<radii[3]);
 assert.equal(radii[3],16);
 assert.match(html,/Larger circles mean more reports \(not more individual birds\)/);
});
