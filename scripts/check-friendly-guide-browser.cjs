// Local browser smoke tests for the public interface. No external services or writes.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../dist');
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.csv':'text/csv','.webmanifest':'application/manifest+json'};
const server=http.createServer((req,res)=>{
 const route=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+(route==='/'?'/index.html':route));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
});
async function verify(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  for(const width of [320,390,1280]){
   const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());
   await page.goto(url);await page.locator('#dashboard-summary .stat-tile').first().waitFor({state:'attached'});
   await page.locator('#weekly-bird .weekly-feature').waitFor();
   assert.equal(await page.locator('#home-top-ten .editorial-top-ten li').count(),10);
   assert.equal(await page.locator('#home-places-list a').count(),3);
   assert((await page.locator('#home-places-list a').first().textContent()).includes('Local Nature Reserve'));
   assert((await page.locator('#home-places-list a').first().innerText()).includes('76 bird species'));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'homepage fits '+width);
   await page.locator('#weekly-bird button[data-bird-species]').click();
   await page.getByRole('dialog').locator('.bird-facts-primary').getByText('Identification tips',{exact:true}).waitFor();
   await page.getByRole('dialog').locator('.bird-card-close').click();
   await page.locator('#home-places-list a').first().click();
   await page.locator('#hotspot-map').waitFor();
   assert(await page.getByRole('heading',{name:'Birdwatching map'}).isVisible());
   assert((await page.locator('#hotspot-L1973820 .hotspot-place-note').textContent()).includes('76 bird species'));
   await page.getByRole('link',{name:'Home',exact:true}).click();
   const nav=page.locator('#main-navigation a');
   assert.deepEqual(await nav.allTextContents(),['Home','Recent sightings','Birdwatching map','Bird calls','Bird guide']);
   assert(await nav.evaluateAll(items=>items.every(el=>{const a=el.getBoundingClientRect(),s=el.querySelector('span').getBoundingClientRect();return s.left>=a.left-1&&s.right<=a.right+1&&s.bottom<=a.bottom+1&&a.left>=0&&a.right<=innerWidth;})),'navigation fits '+width);
   await page.getByRole('link',{name:'Bird guide',exact:true}).click();
   await page.locator('#archive-pattern-rows .archive-row').first().waitFor();
   assert.equal(await page.locator('#main-navigation a[aria-current=page]').innerText(),'Bird guide');
   assert.equal(await page.locator('#explore-subnav a[aria-current=page]').innerText(),'Species guide');
   await page.locator('#archive-pattern-rows .archive-row').last().scrollIntoViewIfNeeded();
   assert(await page.locator('#explore-subnav').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'guide tabs stay accessible '+width);
   assert(await page.locator('#main-navigation').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'primary navigation stays accessible '+width);
   await page.locator('#recorded-search').scrollIntoViewIfNeeded();
   await page.locator('#recorded-search').fill('Bank Swallow');
   await page.locator('#archive-pattern-rows').getByRole('button',{name:'Sand Martin',exact:true}).waitFor();
   await page.locator('#recorded-search').fill('Woodpigeon');
   await page.getByRole('button',{name:'Woodpigeon',exact:true}).click();
   await page.locator('.bird-card .bird-facts-primary').getByText('Identification tips',{exact:true}).waitFor();
   assert(await page.locator('.bird-card .bird-facts-primary').getByText('Listen for',{exact:true}).isVisible());
   assert(await page.getByRole('dialog').getByText('Where to look',{exact:true}).isVisible());
   await page.getByRole('dialog').locator('.bird-card-close').click();
   await page.getByRole('link',{name:'Birds by month',exact:true}).click();
   await page.locator('#seasonal-taxon').locator('option').filter({hasText:'Ring-necked Parakeet'}).waitFor({state:'attached'});
   await page.locator('#seasonal-taxon').selectOption('Psittacula krameri');
   assert((await page.locator('#seasonal-chart').innerText()).includes('Ring-necked Parakeet'));
   await page.getByRole('link',{name:'Most reported birds',exact:true}).click();
   await page.locator('#rankings-rows tr').first().waitFor();
   const rankLimit=page.locator('#rankings-limit');
   assert.equal(await rankLimit.inputValue(),'10');
   for(const count of [10,25,50,100]){
    await rankLimit.selectOption(String(count));
    assert.equal(await page.locator('#rankings-rows tr').count(),count);
    assert.equal(await page.locator('#rankings-rows tr:last-child td:first-child').innerText(),String(count));
   }
   await rankLimit.selectOption('all');
   assert.equal(await page.locator('#rankings-rows tr').count(),25);
   assert(await page.locator('#rankings-next').isVisible());
   await page.locator('#rankings-search').fill('Rose-ringed Parakeet');
   await page.locator('#rankings-rows').getByRole('button',{name:'Ring-necked Parakeet',exact:true}).waitFor();
   await page.getByRole('link',{name:'Bird calls',exact:true}).click();
   assert(await page.getByRole('heading',{name:'Bird calls'}).isVisible());
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Bird calls fits '+width);
   assert((await page.locator('#panel-birdweather').innerText()).includes('occasional errors are possible'));
   assert((await page.locator('#panel-birdweather').innerText()).includes('Only species on the London checklist are shown.'));
   await page.getByText(/Minimum confidence 85%/).waitFor();
   const scores=await page.locator('#birdweather-rows .confidence').allTextContents();
   assert(scores.every(v=>Number(v.match(/\d+/)?.[0])>=85));
   assert(!(await page.locator('#birdweather-rows').innerText()).includes('Black Woodpecker'));
   assert(!(await page.locator('#birdweather-rows').innerText()).includes('verify identification'));
   await page.getByRole('link',{name:'Birdwatching map',exact:true}).click();
   await page.locator('#hotspot-map').waitFor();
   assert(await page.getByRole('heading',{name:'Birdwatching map'}).isVisible());
   await page.goto(url+'/#sources');
   assert.equal(await page.locator('#utility-menu a[aria-current=page]').textContent(),'About the data');
   const sourceSections=page.locator('#info-sources details');
   assert.equal(await sourceSections.count(),11);
   assert.equal(await page.locator('#info-sources details[open]').count(),0);
   await page.locator('#info-sources summary').filter({hasText:'Bird calls'}).click();
   assert(await page.locator('#info-sources details[open] p').isVisible());
   await page.locator('#info-sources summary').filter({hasText:'Bird calls'}).click();
   assert.equal(await page.locator('#info-sources details[open]').count(),0);
   await page.getByRole('link',{name:'Home',exact:true}).click();
   assert(!(await page.locator('#dashboard-summary').isVisible()));
   await page.locator('#home-monthly-figures summary').click();
   assert(await page.locator('#dashboard-summary').isVisible());
   assert.deepEqual(errors,[]);
   await page.close();
   console.log(width+'px: navigation, aliases, factfile, seasonal records, rankings, calls, map passed');
  }
  const page=await browser.newPage({viewport:{width:390,height:850},serviceWorkers:'block'});
  await page.goto(url+'/species.html');await page.locator('#listing-rows tr').first().waitFor();
  await page.locator('#listing-search').fill('Rose-ringed Parakeet');await page.getByRole('button',{name:'Ring-necked Parakeet',exact:true}).waitFor();
  const credit=page.locator('#listing-rows .listing-photo-credit');assert(await credit.count());assert(!(await credit.evaluate(el=>el.open)));
  await page.close();
  console.log('Species listing: alias search and expandable photograph credit passed');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
}
verify().catch(e=>{console.error(e);process.exitCode=1});
