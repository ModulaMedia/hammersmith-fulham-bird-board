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
 const routes=['overview','sightings','map','birdweather','explore','seasonal','rankings','contributors','sources'];
 const views=routes.map(route=>({dataset:{view:route},hidden:route!=='overview',focus(){this.focused=true}}));
 const link=route=>({dataset:{route},attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(name,fn){this[name]=fn}});
 const main=routes.slice(0,5).map(link),explore=['explore','seasonal','rankings'].map(link),secondary=['contributors','sources'].map(link);
 const subnav={hidden:true},utility={open:true,contains(){return false},querySelector(){return {focus(){}}}};
 const location={hash:''},history={pushState(a,b,hash){location.hash=hash}};
 const window={listeners:{},addEventListener(n,fn){this.listeners[n]=fn},scrollTo(){}};
 const fitCalls=[];
 const context=vm.createContext({document:{querySelectorAll(selector){if(selector==='[data-view]')return views;if(selector.startsWith('#main-navigation'))return main;if(selector.startsWith('#explore-subnav'))return explore;return [...main,...explore,...secondary]},querySelector(selector){return selector==='#utility-menu'?utility:subnav},addEventListener(){}},window,location,history,setTimeout(fn){fn()},fitHotspotMap(){fitCalls.push('fit')},render(){}});
 const source=html.slice(html.indexOf('  const appViews='),html.indexOf('  loadReports();',html.indexOf('  const appViews=')));
 vm.runInContext(source,context);
 return {views,main,explore,secondary,subnav,utility,context,location,window,fitCalls};
}
test('each route shows a single view, marks current navigation, fits map, and preserves old links',()=>{
 const e=fixture();const active=()=>e.views.filter(v=>!v.hidden).map(v=>v.dataset.view);
 assert.deepEqual(active(),['overview']);assert.equal(e.main[0].attrs['aria-current'],'page');
 for(const route of ['sightings','map','birdweather','explore','seasonal','rankings','contributors','sources']){
  vm.runInContext('showView('+JSON.stringify(route)+')',e.context);
  assert.deepEqual(active(),[route]);
  assert.equal(e.subnav.hidden,!['explore','seasonal','rankings'].includes(route));
  const expected=['seasonal','rankings'].includes(route)?'explore':route;
  assert.equal(e.main.find(x=>x.attrs['aria-current'])?.dataset.route,['contributors','sources'].includes(route)?undefined:expected);
 }
 assert.equal(e.fitCalls.length,1);
 e.location.hash='#panel-hotspots';e.window.listeners.hashchange();assert.deepEqual(active(),['map']);
 e.main[4].click({preventDefault(){}});assert.deepEqual(active(),['explore']);assert.equal(e.location.hash,'#explore');
 e.explore[1].click({preventDefault(){}});assert.deepEqual(active(),['seasonal']);assert.equal(e.explore[1].attrs['aria-current'],'page');
 assert.equal(e.utility.open,false);
});
