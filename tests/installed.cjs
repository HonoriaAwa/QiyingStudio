const {chromium}=require('playwright-core');
const {pathToFileURL}=require('url');const path=require('path');const assert=require('node:assert/strict');
(async()=>{
 const root=path.resolve(process.argv[2]);const browser=await chromium.launch({headless:true,executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--no-first-run','--disable-background-networking']});
 try{
 const page=await browser.newPage({viewport:{width:1320,height:830},acceptDownloads:true,offline:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))});page.on('request',r=>{if(r.url().startsWith('file:'))assert(r.url().startsWith(pathToFileURL(root).href+'/'))});
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await page.goto(pathToFileURL(path.join(root,'index.html')).href);
 const ready=async id=>page.waitForFunction(id=>typeof state!=='undefined'&&state?.id===id&&frame&&!loading&&!document.querySelector('#export').disabled&&frame.signature===JSON.stringify(state),id,{timeout:12000});
 const click=s=>page.locator(s).click({timeout:6500});await ready('ema');
 for(const mode of ['normal','witch']){
  if(mode==='witch'){await click('[data-form=witch]');await ready('creaturesherry')}
  const ids=await page.locator('[data-id]').evaluateAll(bs=>bs.map(b=>b.dataset.id));assert.equal(ids.length,mode==='witch'?13:16);
  for(const id of ids){await click(`[data-id=${id}]`);await ready(id);assert(await page.evaluate(()=>frame.canvas.height>800 && frame.canvas.width>300 && frame.canvas.getContext('2d').getImageData(0,0,1,1).data[3]===0));}
  const who=mode==='witch'?'creatureema':'ema';await click(`[data-id=${who}]`);await ready(who);
  if(mode==='witch'){await click('[data-tab=face]');await click('[data-zone=左手]:not(.on)')}else await click('[data-piece=ArmL04]');
  await ready(who);await click('#export');const down=page.waitForEvent('download',{timeout:9000});await click('#savePNG');await (await down).saveAs(path.join(root,'..',mode+'.png'));
  if(mode==='normal'){await click('[data-id=sherry]');await ready('sherry')}
  console.log('PASS',mode,ids.length,'models and export');
 }
 assert.deepEqual(errors,[]);console.log('Offline app tests passed');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
