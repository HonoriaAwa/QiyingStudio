'use strict';
// Original diced sprites share geometry, not a skeleton. Replace regions on a
// common pixel grid; never alpha-stack two source poses or stretch a joint.
function patchState(a){return {id:a.id,rig:2,preset:a.id==='yuki'?'02':a.items[0].id,swap:{},mirror:false,crop:'full',move:{}}}
function patchGroups(a,item){
 const n=item.id;
 if(a.id==='warden')return {右翅:{'01':'收起','02':'平展','06':'斜展'},左翅:{'01':'收起','05':'平展','03':'斜展'},面部:{'01':'正视','09':'眯眼','10':'汗滴','11':'侧脸 · 汗','12':'歪头','13':'侧脸'}};
 if(a.id==='jailer')return item.type==='jailer'?{眼部:{A01:'常态',A04:'异变'}}:{};
 const groups={};
 if(['06','07','10','11','14'].includes(n)){
  groups.右袖={'06':'掌心向上','07':'垂腕'};
  groups.左袖={'06':'掌心向上','07':'垂腕','10':'屈肘','14':'指向'};
 }
 if(!['01','08','09','12','15','20'].includes(n))groups.眼神={'02':'睁眼','04':'闭眼','06':'凝视','07':'暗瞳','16':'冒汗','19':'笑眼'};
 if(!['01','08','15','20'].includes(n))groups.嘴型={'02':'微笑','03':'张嘴笑','05':'轻启','09':'惊讶','13':'抿嘴','17':'咬牙'};
 return groups;
}
function patchItem(a,n){const p=a.items.find(t=>t.id===n);if(!p)throw Error('找不到该预设');return p}
function patchResolve(a,s){
 if(s.id!==a.id||!s.swap||!['full','half','head'].includes(s.crop)||typeof s.mirror!=='boolean')throw Error('无效的拼片草稿');
 const item=patchItem(a,s.preset);
 if(a.witch)return Object.entries(witchMap(a,s,item)).map(([slot,name])=>({slot,name,...a.pieces[name]}));
 const groups=patchGroups(a,item),map={...item.map};
 for(const [slot,id] of Object.entries(s.swap)){
  if(!Object.hasOwn(groups,slot)||!Object.hasOwn(groups[slot],id))throw Error('当前姿势不支持该部件');
  map[slot]=patchItem(a,id).map[slot];
 }
 return Object.entries(map).map(([slot,name])=>({slot,name,...a.pieces[name]}));
}
const decoded=new Map();
function decodePatch(piece){
 const found=decoded.get(piece);if(found){decoded.delete(piece);decoded.set(piece,found);return found}
 const img=new Image();img.src=piece.url;const pending=img.decode().then(()=>img);decoded.set(piece,pending);
 if(decoded.size>12)decoded.delete(decoded.keys().next().value);return pending;
}
async function patchRender(a,s){
 const item=patchItem(a,s.preset),stack=patchResolve(a,s),imgs=await Promise.all(stack.map(n=>decodePatch(a.pieces[n.name])));
 const [fx,fy,ex,ey]=item.faceBox,dim=ex-fx;
 let l=Math.min(...stack.map(t=>t.x)),r=Math.max(...stack.map(t=>t.x+t.w)),t=Math.min(...stack.map(t=>t.y)),b=Math.max(...stack.map(t=>t.y+t.h));
 if(s.crop==='head'){l=Math.max(0,fx-.13*dim);r=Math.min(item.w,ex+.13*dim);t=Math.max(0,fy-.25*dim);b=Math.min(item.h,ey+.18*dim)}
 if(s.crop==='half')b=Math.min(b,Math.round(item.h*.64));
 l=Math.floor(l);t=Math.floor(t);r=Math.ceil(r);b=Math.ceil(b);
 const c=createCanvas(r-l+16,b-t+16),ctx=c.getContext('2d');
 if(s.mirror){ctx.translate(c.width,0);ctx.scale(-1,1)}
 ctx.beginPath();ctx.rect(8,8,r-l,b-t);ctx.clip();
 stack.forEach((p,i)=>ctx.drawImage(imgs[i],p.x-l+8,p.y-t+8));
 const x=(s.mirror?item.w-r:l)-8,y=t-8;
 return {canvas:c,x,y,center:[s.mirror?item.w-(fx+ex)/2:(fx+ex)/2,(fy+ey)/2],faceWidth:dim,stack,signature:JSON.stringify(s),hit:()=>''};
}
function patchCard(prop,value,img,text,on){return `<button class="${on?'on':''}" ${prop}="${value}" aria-pressed="${on}" title="${text}"><img alt="" draggable="false" src="${img}"><span>${text}</span></button>`}
function patchUI(a,s,view){
 if(a.witch&&view!=='tune')return witchUI(a,s,view);
 const item=patchItem(a,s.preset),groups=patchGroups(a,item),changed=Object.keys(s.swap).length;
 const h=`<h3>${a.name} · ${s.preset}<small>${changed?'自定义 '+changed+' 项':'原始姿态'}</small></h3>`;
 if(view==='pose'){
  let html=`<h3>原始预设 <small>共 ${a.items.length} 款</small></h3>`;
  if(a.id==='jailer')html+='<p class="muted" style="margin-bottom:14px">A、B、C 为三种看守形态。选 A 型可更换眼部。</p>';
  return html+'<div class="cards">'+a.items.map(p=>patchCard('data-native',p.id,p.thumb,(a.id==='jailer'?'看守 ':'预设 ')+p.id,p.id===s.preset)).join('')+'</div>';
 }
 if(view==='tune')return h+'<h3>导出范围</h3><div class="switch">'+[['full','全身'],['half','半身'],['head','特写']].map(([k,v])=>btn('crop',k,v,s.crop===k)).join('')+'</div><h3>朝向</h3><div class="switch">'+btn('mirror','0','原方向',!s.mirror)+btn('mirror','1','水平翻转',s.mirror)+'</div><div class="info">构图会同步到导出的透明 PNG。拖动画布或使用滚轮只调整预览，不影响成品。</div>';
 let html=h;
 if(!Object.keys(groups).length)html+='<div class="info">'+(a.id==='jailer'?'这个形态只有一张原帧，没有独立五官。选择 A 型可以切换眼部。':'这个预设的头部与衣袖或阴影连在一起，已锁定为原画。选择 06、07、10、11 或 14 可分别替换两袖和表情。')+'</div>';
 for(const [slot,options] of Object.entries(groups)){
  const src=s.swap[slot]||item.id,tag=patchItem(a,src).map[slot];let selected=Object.keys(options).find(n=>patchItem(a,n).map[slot]===tag);
  const equivalent={眼神:{'03':'02','05':'02','10':'07','11':'07','13':'06','14':'04','17':'06','18':'04'},右翅:{'12':'02','13':'01'}};
  const choices=Object.entries(options).sort(([x],[y])=>x.localeCompare(y));
  if(!selected){selected=item.id;const same=equivalent[slot]?.[item.id],idx=choices.findIndex(([v])=>v===same);if(idx>=0)choices[idx]=[item.id,options[same]];else choices.unshift([item.id,'原样'])}
  html+=`<h3>${slot}<small>单选</small></h3><div class="cards ${slot==='嘴型'?'faceCards':''}">`;
  for(const [id,title] of choices){const p=patchItem(a,id);html+=patchCard(`data-zone="${slot}" data-choice`,id,p[slot]||(slot==='嘴型'?p.mouth:p.face),title,id===selected)}
  html+='</div>';
 }
 if(a.id==='yuki'&&!groups.左袖&&Object.keys(groups).length)html+='<div class="info">当前袖口与其他部位相连。切换到 06、07、10、11 或 14 号预设可分别调整左右袖。</div>';
 return html+(changed?'<button style="margin-top:18px" class="wide" data-original>恢复当前预设</button>':'');
}
function patchAction(a,s,d){
 if(a.witch&&(d.native||d.zone||d.poseId))return witchSet(a,s,d);
 if(d.native){patchItem(a,d.native);s.preset=d.native;s.swap={}}
 else if(d.zone){const item=patchItem(a,s.preset);if(d.choice===item.id||patchItem(a,d.choice).map[d.zone]===item.map[d.zone])delete s.swap[d.zone];else s.swap[d.zone]=d.choice}
 else if('original'in d)s.swap={};else if(d.crop)s.crop=d.crop;else if(d.mirror)s.mirror=d.mirror==='1';
}
