'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const glyphs={undo:'M9 5 3 11l6 6M3 11h12a6 6 0 0 1 6 6v2',redo:'m15 5 6 6-6 6m6-6H9a6 6 0 0 0-6 6v2',reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',copy:'M9 9h11v11H9zM5 15V5h10',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.3c-1.3 1-2 1.2-2 2.7m0 3h.01',face:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M8 10v1m8-1v1m-8 3a5 5 0 0 0 8 0',pose:'M14.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M3 8l9 2 9-2m-9 2v4l-5 7m5-7 5 7',tune:'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h6m4 0h8M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m7 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0m-5 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0',minus:'M5 12h14',plus:'M5 12h14M12 5v14',fit:'M3 9V4h5m8 0h5v5m0 6v5h-5M8 20H3v-5',close:'M5 5l14 14M5 19 19 5',off:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M5 5l14 14',check:'M21 6 10 17l-6-6',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.1'};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
$$('[data-i]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.i)));
const faces={Normal:'平静',Smile:'微笑',Angry:'生气',Pensive:'沉思',Cry:'哭泣',Surprised:'惊讶',Flushed:'脸红',Fearful:'害怕',Determined:'坚定',Closed:'闭',Close:'闭',Open:'开',Middle:'半开',Comical:'滑稽',Confused:'困惑',Disappointed:'失落',Downcast:'低垂',Glare:'瞪视',Gross:'嫌弃',Lifeless:'失神',Nervous:'紧张',Neutral:'自然',Painful:'痛苦',Rage:'愤怒',Scream:'尖叫',Serious:'严肃',Sick:'不适',Sparkle:'闪亮',Tearful:'含泪',Thinking:'思考',Uncomfortable:'不安',Wink:'眨眼',Yell:'喊叫',Yum:'满足'};
const label={ArmL:'左手',ArmR:'右手',Arms:'双手',Eyes:'眼睛',Mouth:'嘴型',Cheeks:'脸颊',Pale:'脸色',Sweat:'汗珠',Mask:'口罩'};
const panel=$('#panel'),viewport=$('#viewport'),paper=$('#paper'),bg=$('#stage'),output=$('#output');
let actor,state,tab='pose',arm='ArmL',part='Eyes',past=[],future=[],frame,revision=0,loadID=0,loading=false,zoom=1,base=1,pan=[0,0],faceZoom=false,noticeTimer,drag,space=false,raf,formBase;
const drafts=new Map(),stacks=new Map(),packs=new Map();let recent=null;
const key=id=>'kiyostudio.v1.'+id;
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#toast').classList.remove('show'),2300)}
function fail(e){console.error(e);$('#loading').hidden=false;$('#loading').textContent='载入失败：'+e.message;$('#export').disabled=true}
function store(){if(sceneEditor.active)return;const text=JSON.stringify(state);drafts.set(actor.id,text);stacks.set(actor.id,[past,future]);try{localStorage.setItem(key(actor.id),text);$('#saveState').innerHTML=icon('check')+'草稿已保存'}catch{$('#saveState').textContent='本次会话暂存'}}
window.register=a=>{packs.set(a.id,prepareActor(a));if(packs.size>2)packs.delete(packs.keys().next().value)};
function load(id){if(packs.has(id))return Promise.resolve(packs.get(id));return new Promise((res,rej)=>{const script=document.createElement('script');script.src='assets/'+id+'.js';script.onload=()=>{script.remove();if(packs.has(id))res(packs.get(id));else rej(Error('素材包无效'))};script.onerror=()=>{script.remove();rej(Error('未找到 '+id+' 素材包'))};document.head.append(script)})}
async function choose(id){
 const ticket=++loadID;loading=true;revision++;drag=null;formBase=null;cancelAnimationFrame(raf);$('#loading').hidden=false;$('#loading').textContent='正在载入角色…';$('#export').disabled=true;panel.inert=true;
 try{const model=await load(id);if(ticket!==loadID)return;actor=model;state=fresh(actor);
  let repaired=false,migrated=false;
  try{const saved=JSON.parse(drafts.get(id)||localStorage.getItem(key(id))||'null');if(saved){migrated=saved.rig!==2;repaired=restoreDraft(actor,saved);state=saved}}catch{toast('旧草稿无法读取，已恢复原始动作')}
  [past,future]=stacks.get(id)||[[],[]];arm=state.Arms?'Arms':'ArmL';part='Eyes';tab='pose';frame=null;loading=false;panel.inert=false;paper.replaceChildren();zoom=1;pan=[0,0];faceZoom=false;$('#actorName').textContent=actor.name;$('#dimensions').textContent='';
  decoded.clear();if(migrated||repaired)store();if(repaired)toast('已修正旧草稿的手臂设置，肩部已锁定');
  showLibrary(actor);update(true);await paint();
 }catch(err){if(ticket===loadID)fail(err)}
}
function historyUI(){$('#undo').disabled=!past.length;$('#redo').disabled=!future.length;$('#reset').disabled=JSON.stringify(state)===JSON.stringify(fresh(actor))}
function commit(before,refresh=true){if(before!==JSON.stringify(state)){past.push(before);if(past.length>70)past.shift();future.length=0;store();historyUI();if(refresh){update();paint()}}}
function edit(fn){if(loading||!state)return;const before=JSON.stringify(state);fn();resolve(actor,state);commit(before)}
function historyStep(from,to){if(loading||!from.length)return;formBase=null;to.push(JSON.stringify(state));state=JSON.parse(from.pop());arm=state.Arms?'Arms':arm==='Arms'?'ArmL':arm;store();update(true);paint()}
$('#undo').onclick=()=>historyStep(past,future);$('#redo').onclick=()=>historyStep(future,past);
$('#reset').onclick=()=>{edit(()=>{state=fresh(actor);arm='ArmL';part='Eyes'});fit()};
function paintSoon(){revision++;cancelAnimationFrame(raf);$('#export').disabled=true;raf=requestAnimationFrame(()=>paint())}
async function paint(){if(loading)return;const ver=++revision;$('#export').disabled=true;try{const f=await render(actor,structuredClone(state));if(ver!==revision)return;
 if(sceneEditor.active){sceneEditor.rendered(f);return}
 const first=!frame;frame=f;paper.replaceChildren(f.canvas);$('#dimensions').textContent=`${f.canvas.width} × ${f.canvas.height} px`;$('#loading').hidden=true;
 if(first||(actor.patches&&!faceZoom&&zoom===1))fit();else if(actor.patches&&faceZoom)portrait();else layout();$('#export').disabled=false;
 }catch(e){if(ver===revision)fail(e)}}
function layout(){if(!frame)return;const c=frame.canvas,ww=viewport.clientWidth,hh=viewport.clientHeight;
 const center=frame.center||actor.center,cx=faceZoom?center[0]:750,cy=faceZoom?center[1]:1500;
 const scale=base*zoom;paper.style.transform=`translate(${ww/2+(frame.x-cx)*scale+pan[0]}px,${hh/2-9+(frame.y-cy)*scale+pan[1]}px) scale(${scale})`;
 $('#percent').textContent=Math.round(zoom*100)+'%';$('#fit').classList.toggle('on',!faceZoom&&zoom===1&&!pan.some(Boolean));$('#portrait').classList.toggle('on',faceZoom)}
function fit(){if(sceneEditor.active||!frame)return;const w=frame.canvas.width,h=frame.canvas.height;
 base=Math.min((viewport.clientWidth-42)/w,(viewport.clientHeight-123)/h);zoom=1;faceZoom=false;pan=[(750-frame.x-w/2)*base,(1500-frame.y-h/2)*base];layout();$('#fit').classList.add('on')}
function zoomBy(factor){if(!frame)return;const next=clamp(zoom*factor,.4,8);pan=pan.map(v=>v*next/zoom);zoom=next;layout()}
$('#plus').onclick=()=>zoomBy(1.25);$('#minus').onclick=()=>zoomBy(.8);$('#fit').onclick=$('#percent').onclick=fit;
function portrait(){if(!frame)return;faceZoom=true;pan=[0,0];zoom=clamp(Math.min(viewport.clientWidth,viewport.clientHeight-112)/(base*(frame.faceWidth||640)),1,8);layout()}
$('#portrait').onclick=portrait;
viewport.onwheel=e=>{e.preventDefault();zoomBy(e.deltaY>0?.9:1/.9)};new ResizeObserver(()=>{if(frame&&!faceZoom)fit();else layout()}).observe(viewport);
$$('#colors button').forEach(b=>b.onclick=()=>{bg.dataset.bg=b.dataset.bg;$$('#colors button').forEach(k=>k.classList.toggle('on',k===b))});
const btn=(field,value,text,on=false,cls='')=>`<button class="${cls} ${on?'on':''}" data-${field}="${value}" aria-pressed="${on}">${text}</button>`;
function slotBar(keys){return `<div class="switch">${keys.map(k=>btn('slot',k,`${label[k]} <small>${actor.groups[k].length}</small>`,arm===k)).join('')}</div>`}
function tile(n,t,sel){return `<button class="${sel?'on ':''}${n?'':'none'}" data-piece="${n}" aria-pressed="${sel}" title="${n||t}">${n?'<img alt="" draggable="false">':icon('off')}<span>${t}</span></button>`}
const row=(k,text,pairs,val)=>`<div class="row"><label for="sel${k}">${text}</label><select id="sel${k}" data-select="${k}">${pairs.map(([n,t])=>`<option value="${n}" ${val===n?'selected':''}>${t}</option>`).join('')}</select></div>`;
const armNum=n=>n.replace(/^Arm[LRs]/,'').replace('_',' · ');
function poseUI(){const vs=actor.groups[arm],both=!!state.Arms,opts=optionsFor(actor,state);
 let html=`<h3>选择部位 <small>以角色自身为准</small></h3>${slotBar(slots.filter(k=>actor.groups[k]))}`;
 if(both&&arm!=='Arms')html+='<div class="info">正在使用双手动作。选择单手后将恢复另一侧的独立动作。</div>';
 if(opts.length)html+=row('option','动作配饰',opts,state.option);
 html+=`<h3>${label[arm]}动作 <small>${vs.length} 种</small></h3><div class="cards">`;
 for(const n of vs)html+=tile(n,label[arm]+' '+armNum(n),state[arm]===n&&(!both||arm==='Arms'));
 return html+tile('',arm==='Arms'?'恢复单手':'隐藏'+label[arm],!state[arm]&&(!both||arm==='Arms'))+'</div>'}
function faceName(n){return n.replace(/^(Mouth|Eyes|Cheeks|Pale|Sweat|Mask)\d*_/,'').replace(/([A-Za-z]+)/g,x=>faces[x]||label[x]||x).replaceAll('_',' ').replace(/(\D)0(\d)/g,'$1 $2')}
const storyPages=new Map();
function originalFaces(){
 const id=actor.id+state.head,items=gallery[id];
 if(!items)return '<p class="info">该头型没有核实到独立的剧情表情。可切换至头型 01 查看。</p>';
 const selected=items.findIndex(x=>'原作_'+x.cue===state.preset),active=items[selected];
 const pages=Math.ceil(items.length/8),page=storyPages.get(id)??Math.max(0,Math.floor(selected/8));
 const cards=items.slice(page*8,page*8+8).map((x,j)=>{
  const i=page*8+j,caption=x.label||'原作 '+String(i+1).padStart(3,'0');
  return `<button data-story="${i}" class="${i===selected?'on':''}" aria-pressed="${i===selected}" title="${x.scene} · ${x.cue}"><img alt="" src="${x.img}"><span>${caption}</span></button>`;
 }).join('');
 const source=active?`<strong>${active.label||'原作 '+(selected+1)}</strong> · ${active.scene.replace(/^Act0?(\d+)_Chapter0?(\d+)_/,'第 $1 幕 第 $2 章 · ')}<br>对白 ${active.cue} · 匹配 ${active.count} 处`:'点击查看章节与对白编号 · 名称按剧情概括';
 return `<h3>${actor.name} · 原作表情 <small>${items.length} 组</small></h3><div class="moodGrid">${cards}</div><div class="storyNav"><button data-page="${page-1}" ${page?'':'disabled'}>上一页</button><select data-pages aria-label="原作表情页码">${Array.from({length:pages},(_,i)=>`<option value="${i}" ${i===page?'selected':''}>${i+1} / ${pages}</option>`).join('')}</select><button data-page="${page+1}" ${page+1<pages?'':'disabled'}>下一页</button></div><div class="storySource">${source}</div>`;
}
function faceUI(){const h=state.head,all=actor.face[h],special=moods[actor.id]||{},ps=Object.keys(actor.presets).filter(k=>k.endsWith(h)&&!special[k]);let html='';
 if(actor.face['2'])html+=`<div class="switch">${['1','2'].map(k=>btn('head',k,'头型 0'+k,h===k)).join('')}</div>`;
 const keys=Object.keys(special).filter(k=>k.endsWith(h));
 html+=originalFaces();
 if(keys.length)html+=`<details class="creative" ${special[state.preset]?'open':''}><summary>自由搭配 · 上一版个性表情</summary><div class="moodGrid">${keys.map(k=>btn('preset',k,`<img alt="" draggable="false" src="${special[k][1]}"><span>${k.slice(0,-1)}</span>`,k===state.preset)).join('')}</div></details>`;
 html+=`<h3>基础表情预设 <small>${state.preset?'':'已自定义'}</small></h3><div class="chips">${ps.map(k=>btn('preset',k,faces[k.slice(0,-1)],k===state.preset)).join('')}</div>`;
 for(const k of ['Cheeks','Pale','Sweat','Mask'])if(all[k])html+=row(k,label[k],[['','无'],...all[k].map((n,i)=>[n,k==='Cheeks'?faceName(n):label[k]+' 0'+(i+1)])],state.face[k]);
 if(actor.extra.length)html+=row('extra','附加光效',[['off','关闭'],['on','开启']],state.extra?'on':'off');
 html+=`<h3>五官细节</h3><div class="switch">${['Eyes','Mouth'].map(k=>btn('part',k,label[k]+' <small>'+all[k].length+'</small>',part===k)).join('')}</div><div class="cards faceCards">`;
 return html+all[part].map(n=>tile(n,faceName(n),state.face[part]===n)).join('')+'</div>'}
function tuneUI(){const ks=state.Arms?['Arms']:['ArmL','ArmR'].filter(k=>state[k]);if(!ks.length)return '<p class="info">两只手均已隐藏。请先在「动作」里选择要微调的部位。</p>';
 if(!ks.includes(arm))arm=ks[0];const m=state.move[arm];return `<h3>微调部位 <small>${label[arm]} ${armNum(state[arm])}</small></h3>${slotBar(ks)}<div class="info"><b>肩部已锁定</b> · 拖动选中的${label[arm]}或衣袖调整末端，拖动其他区域只移动视图。大幅换姿势请使用「动作」。</div>`+controls.map(([k,min,max,t])=>`<div class="slider"><div class="row"><label for="range${k}">${t}</label><input aria-label="${t}" data-key="${k}" type="number" min="${min}" max="${max}" value="${m[k]}"></div><input id="range${k}" type="range" data-key="${k}" min="${min}" max="${max}" value="${m[k]}"></div>`).join('')+`<button class="wide" data-zero>${icon('reset')}还原${label[arm]}位置与角度</button>`}
function update(top=false){if(!actor)return;const pos=panel.scrollTop;historyUI();$$('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
 const titles=actor.patches?['预设','部件','构图']:['动作','表情','微调'];
 $$('[data-tab]').forEach((b,i)=>b.lastChild.textContent=titles[i]);
 if(actor.patches){panel.innerHTML=patchUI(actor,state,tab);panel.scrollTop=top?0:pos;viewport.classList.remove('tuning');viewport.style.cursor='grab';
   $('#hint').innerHTML=icon('info')+'<span>'+({pose:actor.witch?'选择原帧恢复原画。进入「部件」自定义手部和表情。':'切换预设会恢复对应原画。进入「部件」搭配可替换区域。',face:'这些区域从原帧拆出。每个部位单选，互相遮挡的部分保持联动。',tune:'所有构图使用原始像素，导出时不含预览底色。'}[tab])+'</span>';return}
 panel.innerHTML=tab==='pose'?poseUI():tab==='face'?faceUI():tuneUI();for(const img of $$('[data-piece] img'))img.src=actor.layers[img.parentElement.dataset.piece].url;
 viewport.classList.toggle('tuning',tab==='tune'&&!!state[arm]);panel.scrollTop=top?0:pos;
 $('#hint').innerHTML=icon('info')+`<span>${tab==='pose'?'每个部位只保留一个动作。选择新动作会替换原部件，不会叠加。':tab==='face'?'预设会整组替换表情；单独选择五官不会改变手部动作。':'方向键移动 1 像素，Shift + 方向键移动 10 像素。'}</span>`}
$$('[data-tab]').forEach(b=>b.onclick=()=>{if(!actor||loading)return;tab=b.dataset.tab;update(true)});
panel.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(actor.patches){edit(()=>patchAction(actor,state,d));return}
 if('page'in d){storyPages.set(actor.id+state.head,+d.page);update();return}
 if('story'in d){const x=gallery[actor.id+state.head][+d.story];edit(()=>{state.face={...x.face};state.preset='原作_'+x.cue});return}
 if(d.slot){arm=d.slot;update(true)}else if(d.part){part=d.part;update()}
 else if('piece'in d)edit(()=>{if(tab==='pose')setArm(actor,state,arm,d.piece);else setFace(actor,state,part,d.piece)});
 else if(d.preset)edit(()=>setPreset(actor,state,d.preset));else if(d.head&&state.head!==d.head)edit(()=>{const k=state.preset.slice(0,-1)+d.head;setPreset(actor,state,actor.presets[k]?k:Object.keys(actor.presets).find(n=>n.endsWith(d.head)))});
 else if('zero'in d)edit(()=>state.move[arm]=identity())};
panel.oninput=e=>{const t=e.target,k=t.dataset.key;if(!k||t.type!=='range')return;formBase??=JSON.stringify(state);state.move[arm][k]=+t.value;panel.querySelector(`input[type=number][data-key=${k}]`).value=t.value;paintSoon()};
panel.onchange=e=>{const t=e.target,k=t.dataset.select;if(t.hasAttribute('data-pages')){storyPages.set(actor.id+state.head,+t.value);update();return}if(k)edit(()=>{if(k==='option')state.option=t.value;else if(k==='extra')state.extra=t.value==='on';else setFace(actor,state,k,t.value)});
 else if(t.type==='range'){if(formBase)commit(formBase,false);formBase=null}
  else if(t.type==='number'){const v=t.value===''?state.move[arm][t.dataset.key]:clamp(Math.round(+t.value),+t.min,+t.max);if(v!==+t.value)toast('已限制在肩部安全范围内');t.value=v;edit(()=>state.move[arm][t.dataset.key]=v)}};
function hitArm(e){
 if(!frame||tab!=='tune'||space||!state[arm]||loading)return false;
 const r=frame.canvas.getBoundingClientRect();
 return frame.hit(frame.x+Math.floor((e.clientX-r.left)*frame.canvas.width/r.width),frame.y+Math.floor((e.clientY-r.top)*frame.canvas.height/r.height))===arm;
}
viewport.onpointerdown=e=>{if(!frame||loading||drag||e.button===2)return;viewport.setPointerCapture(e.pointerId);const move=e.button===0&&hitArm(e);drag={id:e.pointerId,slot:arm,x:e.clientX,y:e.clientY,move,before:JSON.stringify(state),pan:[...pan],orig:{...state.move[arm]}}};
viewport.onpointermove=e=>{if(!drag){viewport.style.cursor=hitArm(e)?'move':'grab';return}if(e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.move){pan=[drag.pan[0]+dx,drag.pan[1]+dy];layout();return}
 const m=safeMove({...drag.orig,dx:drag.orig.dx+Math.round(dx/(base*zoom)),dy:drag.orig.dy+Math.round(dy/(base*zoom))});
 if(m.dx===state.move[drag.slot].dx&&m.dy===state.move[drag.slot].dy)return;
 state.move[drag.slot]=m;$$('input[data-key]').forEach(t=>t.value=m[t.dataset.key]);paintSoon()};
viewport.onlostpointercapture=e=>{if(drag?.id!==e.pointerId)return;if(drag.move)commit(drag.before,false);drag=null};
$('#help').onclick=()=>$('#guide').showModal();$$('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#export').onclick=()=>{if(!frame||loading||drag?.move)return;if(frame.signature!==JSON.stringify(state)){paint();toast('正在更新预览，请稍后再导出');return}openPNG(sceneEditor.single(),actor.name,actor.name+'_'+(state.preset||'自定义')+'_'+detailName())};
function openPNG(c,title,name,scene=false){
 output.image=c;const ratio=Math.min(240/c.height,320/c.width),m=createCanvas(Math.max(1,Math.round(c.width*ratio)),Math.max(1,Math.round(c.height*ratio)));m.getContext('2d').drawImage(c,0,0,m.width,m.height);$('#sample').replaceChildren(m);$('#outName').textContent=title;$('#outDims').textContent=c.width+' × '+c.height+' px';
 $('#output h2').textContent=scene?'导出舞台 PNG':'导出透明 PNG';
 $('#output small').textContent=scene?'PNG · 合成图层':'RGBA · 透明背景';
 $('#output .muted').textContent=scene?'背景、角色与文字将合成为一张图，不含编辑框。':'仅导出立绘选区，不含预览底色。';
 $('#filename').value=name;output.showModal();$('#filename').select()}
output.addEventListener('close',()=>{output.image=null});
function detailName(){return actor.patches?[...Object.entries(state.swap).map(([k,v])=>k+v),{full:'全身',half:'半身',head:'特写'}[state.crop],state.mirror?'镜像':''].filter(Boolean).join('_'):(state.Arms||[state.ArmL,state.ArmR].filter(Boolean).join('_')||'无手臂');
}
async function savePNG(){const name=($('#filename').value.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim().replace(/\.png$/i,'').replace(/[. ]+$/,'')||actor.id)+'.png';const canvas=output.image;$('#savePNG').disabled=true;
 try{let handle=null;if(window.showSaveFilePicker)try{handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'PNG',accept:{'image/png':['.png']}}]})}catch(e){if(e.name==='AbortError')return;if(e.name!=='SecurityError'&&e.name!=='NotAllowedError')throw e}
 const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('PNG 编码失败')),'image/png'));
 if(handle){const stream=await handle.createWritable();await stream.write(blob);await stream.close()}
 else{const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(blob);link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)}
 output.close();toast(handle?'已保存 '+handle.name:'已开始下载 '+name)
 }catch(e){alert('保存失败：'+e.message)}finally{$('#savePNG').disabled=false}}
$('#savePNG').onclick=savePNG;$('#filename').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#savePNG').click()};
async function copyPNG(){
 const button=$('#copyPNG');if(!output.image||button.disabled)return;
 const canvas=output.image;button.disabled=true;
 try{
  if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw Error('当前浏览器不支持写入图片剪贴板');
  const blob=await new Promise((res,rej)=>canvas.toBlob(b=>b?res(b):rej(Error('PNG 编码失败')),'image/png'));
  await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
  output.close();toast('已复制到剪贴板（PNG）');
 }catch(e){alert('复制失败：'+(e.message||e.name||e)+'\n可以改用「保存 PNG」下载文件。')}
 finally{button.disabled=false}
}
$('#copyPNG').onclick=copyPNG;
document.onkeydown=e=>{if(sceneEditor.active||document.querySelector('dialog[open]')||e.target.matches('input,select')||loading||!actor)return;
 if(e.code==='Space'&&tab==='tune'){e.preventDefault();space=true}
 if(drag)return;
 if(e.ctrlKey||e.metaKey){const key=e.key.toLowerCase();if(['s','z','y'].includes(key)){e.preventDefault();$(key==='s'?'#export':key==='y'||e.shiftKey?'#redo':'#undo').click()}return}
 if(tab==='tune'&&state[arm]&&e.key.startsWith('Arrow')){e.preventDefault();edit(()=>{const m=state.move[arm],step=e.shiftKey?10:1;state.move[arm]=safeMove({...m,dx:m.dx+step*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),dy:m.dy+step*((e.key==='ArrowDown')-(e.key==='ArrowUp'))})})}};
document.onkeyup=e=>{if(e.code==='Space')space=false};window.onblur=()=>space=false;
const allCast=[cast[0],['yuki','月代雪'],['jailer','看守'],['warden','典狱长'],...cast.slice(1)];
function showLibrary(a){
 const mode=a.witch?'witch':'normal',list=a.witch?cast:allCast,nav=$('#cast');
 if(nav.dataset.mode!==mode){
  nav.dataset.mode=mode;$('.asideTitle small').textContent=list.length;
  $$('[data-form]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.form===mode));
  nav.innerHTML=list.map(([id,name])=>{const src=a.witch?'creature'+id:id;return `<button data-id="${src}" title="${name}${a.witch?' · 魔女化':''}"><img src="assets/${src}.png" alt=""><span><b>${name}</b><small>${id[0].toUpperCase()+id.slice(1)}</small></span></button>`}).join('');
 }
 $$('[data-id]').forEach(b=>{const selected=b.dataset.id===a.id;b.classList.toggle('on',selected);b.setAttribute('aria-pressed',selected);if(selected)b.scrollIntoView({block:'nearest'})});
}
$('#cast').onclick=e=>{const id=e.target.closest('[data-id]')?.dataset.id;if(id&&(loading||actor?.id!==id))choose(id)};
$$('[data-form]').forEach(b=>b.onclick=()=>{
 const base=actor?.witch||cast.find(([id])=>id===actor?.id)?.[0]||'ema';
 const dest=b.dataset.form==='witch'?'creature'+base:(actor?.witch||actor?.id||'ema');
 if(loading||dest!==actor?.id)choose(dest);
});
