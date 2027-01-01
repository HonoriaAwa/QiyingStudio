const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
 const p=await browser.newPage({offline:true,viewport:{width:1320,height:830}});p.setDefaultTimeout(7000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});
 const click=s=>p.locator(s).click(), ready=()=>p.waitForSelector('#export:enabled');
 async function box(s,x,y,u,v){const r=await p.locator(s).boundingBox();await p.mouse.move(r.x+r.width*x,r.y+r.height*y);await p.mouse.down();await p.mouse.move(r.x+r.width*u,r.y+r.height*v,{steps:6});await p.mouse.up()}
 async function crop(){await click('#cropRange');await box('.cropImage',.1,.1,.9,.95);await click('#cropApply');await click('#export');return p.evaluate(()=>[output.image.width,output.image.height])}
 try{
 await p.context().grantPermissions(['clipboard-read','clipboard-write']);await p.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined}));
 await p.goto(pathToFileURL(path.resolve(process.argv[2],'index.html')).href);await ready();
 await click('[data-piece=ArmL04]');await ready();const orig=await p.evaluate(()=>[frame.canvas.width,frame.canvas.height]);const dims=await crop();assert(dims[0]<orig[0]&&dims[1]<orig[1]);await click('#output .dlgHead [data-close]');
 await click('#sendScene');await ready();await p.waitForSelector('#backdrops [aria-pressed=true]');assert.equal(await p.locator('#backdrops button').count(),62);
 await click('#backdrops button:nth-child(2)');await ready();await click('[data-piece=ArmL05]');await ready();await click('#addActor');await click('[data-add=hiro]');await ready();await p.waitForFunction(()=>actor.id==='hiro');
 await box('#board',.5,.3,.65,.32);assert.equal(await p.evaluate(()=>actor.id),'ema');assert.equal(await p.evaluate(()=>state.ArmL),'ArmL05');
 await click('#addText');await p.fill('#caption','魔女审判\n舞台测试');await p.fill('#fill','#ff0088');await click('#downLayer');await click('#upLayer');
 const out=await crop();console.log('crop sizes',dims,out);assert(Math.abs(out[0]-4096*.8)<18);
 const expected=await p.evaluate(()=>{const c=output.image,d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let count=0;for(let i=0;i<d.length;i+=4)if(d[i]===255&&d[i+1]===0&&d[i+2]===136)count++;return count});assert(expected>100);
 await click('#copyPNG');await p.waitForSelector('#output',{state:'hidden'});assert.deepEqual(await p.evaluate(async()=>{const b=await createImageBitmap(await (await navigator.clipboard.read())[0].getType('image/png'));return [b.width,b.height]}),out);
 await click('#export');const down=p.waitForEvent('download');await click('#savePNG');const png=require('fs').readFileSync(await (await down).path());assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],out);
 await click('#singleMode');assert.equal(await p.evaluate(()=>state.ArmL),'ArmL04');await click('#export');assert.deepEqual(await p.evaluate(()=>[output.image.width,output.image.height]),dims);await click('#output .dlgHead [data-close]');await click('#sceneMode');assert.equal(await p.inputValue('#caption'),'魔女审判\n舞台测试');assert.deepEqual(errors,[]);console.log('PASS stage, layers, text, crop, copy, save, draft isolation');
 }catch(e){console.log(await p.evaluate(()=>document.body.innerText.slice(-500)));throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});