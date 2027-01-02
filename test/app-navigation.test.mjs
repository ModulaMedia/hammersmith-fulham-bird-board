import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const html=await fs.readFile(new URL('../dist/index.html',import.meta.url),'utf8');
const css=await fs.readFile(new URL('../dist/dashboard.css',import.meta.url),'utf8');
test('one navigation contains five clear routes and utility menu holds secondary actions',()=>{
 const nav=html.slice(html.indexOf('<nav class="app-nav"'),html.indexOf('</nav>',html.indexOf('<nav class="app-nav"')));
 assert.deepEqual([...nav.matchAll(/data-route="([^"]+)"/g)].map(m=>m[1]),['overview','sightings','map','birdweather','explore']);
 assert.doesNotMatch(html,/id="section-menu"|class="bento-card"|class="dashboard-shortcuts"|data-open-panel=/);
 assert.match(html,/id="utility-menu"[\s\S]*?data-route="contributors"[\s\S]*?data-route="sources"[\s\S]*?id="tv-button"/);
 assert.match(html,/id="explore-subnav"[\s\S]*?data-route="explore"[\s\S]*?data-route="seasonal"[\s\S]*?data-route="rankings"/);
});
test('mobile navigation is fixed at the bottom with safe-area space; desktop is sticky',()=>{
 assert.match(css,/\.app-nav\{[^}]*position:sticky/);
 assert.match(css,/\.app-nav\{[^}]*position:fixed;[^}]*bottom:0/);
 assert.match(css,/padding-bottom:calc\(92px \+ env\(safe-area-inset-bottom,0px\)\)/);
 assert.match(css,/\[data-view\]\[hidden\],#explore-subnav\[hidden\]\{display:none!important\}/);
});
function fixture(){
 const routes=['overview','sightings','map','birdweather','explore','seasonal','rankings','contributors','sources','monthly-bird','notables','scrubs-roost','ward-history'];
 const views=routes.map(route=>({dataset:{view:route},hidden:route!=='overview',focus(){this.focused=true}}));
 const link=route=>({dataset:{route},attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(name,fn){this[name]=fn}});
 const main=routes.slice(0,5).map(link),explore=['explore','seasonal','rankings'].map(link),secondary=['contributors','sources'].map(link);
 const subnav={hidden:true},refreshButton={addEventListener(){}},utility={open:true,contains(){return false},querySelector(){return {focus(){}}}};
 const location={hash:''},history={pushState(a,b,hash){location.hash=hash}};
 const window={listeners:{},addEventListener(n,fn){this.listeners[n]=fn},scrollTo(){}};
 const fitCalls=[],opened=[],clicks=[];
 const hotspot={matches:selector=>selector==='details.hotspot-list'};
 const context=vm.createContext({document:{querySelectorAll(selector){if(selector==='[data-view]')return views;if(selector.startsWith('#main-navigation'))return main;if(selector.startsWith('#explore-subnav'))return explore;if(selector.startsWith('#utility-menu'))return secondary;return [...main,...explore,...secondary]},querySelector(selector){return selector==='#utility-menu'?utility:selector==='#refresh-guide'?refreshButton:subnav},getElementById(id){return id==='hotspot-L8165956'?hotspot:null},addEventListener(n,fn){if(n==='click')clicks.push(fn)}},window,location,history,setTimeout(fn){fn()},fitHotspotMap(){fitCalls.push('fit')},focusHotspotMarker(id){opened.push(id);return true;},selectedMapHotspot:null,hotspotMap:{closePopup(){}},syncHotspotMarkers(){},openHotspotBoard(){throw Error("Location must focus map, not jump to species list")},render(){}});
 const source=html.slice(html.indexOf('  const appViews='),html.indexOf('  loadReports();',html.indexOf('  const appViews=')));
 vm.runInContext(source,context);
 return {views,main,explore,secondary,subnav,utility,context,location,window,fitCalls,opened,click:anchor=>clicks[0]({preventDefault(){},target:{closest:()=>anchor}})};
}
test('each route shows a single view, marks current navigation, fits map, and preserves old links',()=>{
 const e=fixture();const active=()=>e.views.filter(v=>!v.hidden).map(v=>v.dataset.view);
 assert.deepEqual(active(),['overview']);assert.equal(e.main[0].attrs['aria-current'],'page');
 for(const route of ['sightings','map','birdweather','explore','seasonal','rankings','contributors','sources','monthly-bird','notables','scrubs-roost','ward-history']){
  vm.runInContext('showView('+JSON.stringify(route)+')',e.context);
  assert.deepEqual(active(),[route]);
  assert.equal(e.subnav.hidden,!['explore','seasonal','rankings'].includes(route));
  const expected=['seasonal','rankings'].includes(route)?'explore':['monthly-bird','notables','scrubs-roost'].includes(route)?'overview':route;
  assert.equal(e.main.find(x=>x.attrs['aria-current'])?.dataset.route,['contributors','sources'].includes(route)?undefined:route==='ward-history'?'sightings':expected);
  assert.equal(e.secondary.find(x=>x.attrs['aria-current'])?.dataset.route,['contributors','sources'].includes(route)?route:undefined);
 }
 assert.equal(e.fitCalls.length,1);
 e.location.hash='#panel-hotspots';e.window.listeners.hashchange();assert.deepEqual(active(),['map']);
 e.click(e.main[4]);assert.deepEqual(active(),['explore']);assert.equal(e.location.hash,'#explore');
 e.click(e.explore[1]);assert.deepEqual(active(),['seasonal']);assert.equal(e.explore[1].attrs['aria-current'],'page');
 assert.equal(e.utility.open,false);
});

test('dynamic location links activate Map, history hash and matching hotspot details',()=>{
 const e=fixture();
 e.click({dataset:{hotspotLink:'hotspot-L8165956'}});
 assert.equal(e.location.hash,'#hotspot-L8165956');
 assert.deepEqual(e.views.filter(v=>!v.hidden).map(v=>v.dataset.view),['map']);
 assert.deepEqual(e.opened,['hotspot-L8165956']);
 e.click(e.main[0]);assert.equal(e.location.hash,'#overview');
 e.location.hash='#hotspot-L8165956';e.window.listeners.popstate();
 assert.deepEqual(e.opened,['hotspot-L8165956','hotspot-L8165956']);
 assert.equal(e.main[2].attrs['aria-current'],'page');
});

test('primary and contextual guide tabs use one navigation stack',()=>{const stack=html.slice(html.indexOf('id="navigation-stack"'),html.indexOf('class="month-context"'));assert.match(stack,/id="main-navigation"/);assert.match(stack,/id="explore-subnav"/);assert.match(html,/class="full-species-link"/);assert.match(html,/<details class="guide-list-details">/);});

test('compact homepage opens full content with a single tap and keeps details out of the home view',()=>{
 const home=html.slice(html.indexOf('id="sightings-overview"'),html.indexOf('id="panel-monthly-bird"'));
 const tileRoutes=[...home.matchAll(/<a class="home-tile[^"]*"[^>]*data-route="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(tileRoutes,['sightings','notables','monthly-bird','map','birdweather','rankings','scrubs-roost']);
 assert.doesNotMatch(home,/id="latest-sightings"|id="overview-notables"|id="home-top-ten"|id="scrubs-parakeet-roost"|id="weekly-bird"/);
 const e=fixture();
 for(const route of tileRoutes){
  e.click({dataset:{route}});assert.equal(e.location.hash,'#'+route);
  assert.deepEqual(e.views.filter(v=>!v.hidden).map(v=>v.dataset.view),[route]);
  e.click(e.main[0]);assert.deepEqual(e.views.filter(v=>!v.hidden).map(v=>v.dataset.view),['overview']);
 }
});

test('header has accessible compact icon-only refresh and more controls',()=>{
 const header=html.slice(html.indexOf('<header class="hero">'),html.indexOf('</header>'));
 assert.match(header,/Run by H&amp;F Birders/);
 assert.match(header,/id="refresh-guide"[^>]*aria-label="Refresh latest reports"/);
 assert.match(header,/<summary aria-label="More options" title="More options"><svg/);
 assert.doesNotMatch(header,/<span>Refresh<\/span>|>More <span/);
});

test('phone layout moves the one navigation into an in-flow bottom row and restores desktop placement',async()=>{
 const css=await fs.readFile(new URL('../dist/field-guide.css',import.meta.url),'utf8');
 const source=html.match(/<script>\s*\/\/ iOS standalone WebKit[\s\S]*?<\/script>/)?.[0].replace(/^<script>\s*|<\/script>$/g,'');
 assert(source);
 const shell={},body={},classes=new Set(),nav={parentNode:shell};
 body.append=n=>{n.parentNode=body;};
 const anchor={after:n=>{n.parentNode=shell;}};
 let change,match={matches:true,addEventListener:(name,fn)=>{change=fn;}};
 const document={body,getElementById:id=>id==='navigation-stack'?nav:anchor,documentElement:{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)}}};
 vm.runInNewContext(source,{document,window:{matchMedia:()=>match}});
 assert.equal(nav.parentNode,body);assert(classes.has('mobile-app-frame'));
 match.matches=false;change();assert.equal(nav.parentNode,shell);assert(!classes.has('mobile-app-frame'));
 match.matches=true;change();assert.equal(nav.parentNode,body);
 assert.match(css,/mobile-app-frame[^}]*body\{display:flex;flex-direction:column;height:100vh;height:100dvh/);
 assert.match(css,/body>\.navigation-stack\{position:relative;inset:auto;flex:0 0 auto/);
 assert.match(css,/mobile-app-frame[^}]*\.shell\{flex:1 1 auto;min-height:0;width:100%;overflow-y:auto/);
});
