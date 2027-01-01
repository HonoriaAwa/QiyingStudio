'use strict';
// Diced sprites: one selected source per region, in the original vertex grid.
const eyesKey='眼神与脸色',mouthKey='嘴型';
function witchMap(a,s,p){
 const pick=id=>patchItem(a,id),src=s.swap;
 const face=pick(src[eyesKey]||p.id),mouth=pick(src[mouthKey]||face.id);
 if(!p.faces.includes(face.id)||!face.mouths.includes(mouth.id))throw Error('表情与当前遮挡不匹配');
 const out={...p.map,[eyesKey]:face.map[eyesKey],[mouthKey]:mouth.map[mouthKey]};
 for(const [slot,id] of Object.entries(src)){
  if(slot===eyesKey||slot===mouthKey)continue;
  if(!['左手','右手'].includes(slot)||!p.arms?.includes(id)||(slot==='右手'&&a.witch==='sherry'))throw Error('当前预设需要手部联动');
  out[slot]=pick(id).map[slot];
 }
 return out;
}
function witchSet(a,s,d){
 const pick=id=>patchItem(a,id),p=pick(s.preset);
 if(d.native){s.preset=pick(d.native).id;s.swap={};return}
 if(d.poseId){
  // Use the source frame with the same expression. Matching pose-specific
  // face patches keeps foreground sleeves, hands and shadows intact.
  const dest=pick(d.poseId);if(!p.poses?.includes(dest.id))return;
  const prev=s.swap;s.preset=dest.id;s.swap={};
  for(const key of [eyesKey,mouthKey])if(prev[key]){
   const mapped=pick(prev[key]).poses.find(v=>pick(v).pose===dest.pose);
   if(key===eyesKey||pick(s.swap[eyesKey]||dest.id).mouths.includes(mapped))s.swap[key]=mapped;
   else toast('新动作遮住嘴部，已匹配原画嘴型');
  }
  if(a.witch==='sherry'&&d.keepLeft){const id=prev.左手||p.id;if(pick(id).map.左手!==dest.map.左手)s.swap.左手=id}
  return;
 }
 const slot=d.zone,id=d.choice;if(!slot)return;
 const oldFace=pick(s.swap[eyesKey]||p.id),next=pick(id);
 if(slot===eyesKey){
  if(!p.faces.includes(id))return;
  if(id===p.id)delete s.swap[slot];else s.swap[slot]=id;
  if(s.swap[mouthKey]&&!next.mouths.includes(s.swap[mouthKey])){delete s.swap[mouthKey];toast('已匹配表情对应的嘴型')}
  if(s.swap[mouthKey]&&pick(s.swap[mouthKey]).map[mouthKey]===next.map[mouthKey])delete s.swap[mouthKey];
 }else{
  const base=slot===mouthKey?oldFace:p;
  if(next.map[slot]===base.map[slot])delete s.swap[slot];else s.swap[slot]=id;
 }
}
function witchUI(a,s,view){
 const pick=id=>patchItem(a,id),p=pick(s.preset),face=pick(s.swap[eyesKey]||p.id),resolved=witchMap(a,s,p),changed=Object.keys(s.swap).length;
 const section=(title,small,content,cls='')=>`<h3>${title}<small>${small}</small></h3><div class="cards ${cls}">${content.join('')}</div>`;
 const card=(attr,id,img,title,on)=>patchCard(attr,id,img,title,on);
 const choice=(slot,id,img,title,on)=>card(`data-zone="${slot}" data-choice`,id,img,title,on);
 const uniq=(ids,slot)=>{const byPiece=new Map();for(const id of ids){const k=pick(id).map[slot];if(!byPiece.has(k))byPiece.set(k,id)}return [...byPiece.values()]};
 const number=n=>String(n).padStart(2,'0');
 let html=`<h3 class="witchTitle">${a.name}<small>${changed?'自定义 · ':''}原帧 ${p.id}</small></h3>`;
 if(view==='pose'){
  if(p.poses){
   html+=section('动作',`${p.poses.length} 种 · 保留表情`,p.poses.map((v,i)=>card('data-pose-id',v,pick(v).thumb,'动作 '+number(i+1),v===p.id)));
   html+=section('原画表情',`${p.faces.length} 种 · 共 ${a.items.length} 帧`,p.faces.map(v=>card('data-native',v,pick(v).face,'原帧 '+v,v===p.id)),'faceCards');
  }else html+=section('原画预设',`共 ${a.items.length} 帧`,a.items.map(t=>card('data-native',t.id,t.thumb,'原帧 '+t.id,t.id===p.id)));
  return html;
 }
 if(changed)html+='<button class="wide" data-original>恢复当前原帧</button>';
 if(p.split){
  for(const slot of ['右手','左手']){
   const ids=uniq(p.arms,slot);if(ids.length<2)continue;
   html+=section(slot,`${ids.length} 种 · 单选`,ids.map((v,i)=>{
    const t=pick(v),selected=t.map[slot]===resolved[slot],title=slot+' '+number(i+1);
    return slot==='右手'&&a.witch==='sherry'?card('data-keep-left="1" data-pose-id',v,t[slot],title,selected):choice(slot,v,t[slot],title,selected);
   }));
  }
 }else if(p.poses){
  html+=section('双手与衣装','遮挡联动 · 单选',p.poses.map((v,i)=>card('data-pose-id',v,pick(v).thumb,'动作 '+number(i+1),p.id===v)));
 }else html+='<div class="info">这个动作的双手或下巴有遮挡。换到原帧 1、2、7 等可分别搭配左右手。</div>';
 const mouths=uniq(face.mouths,mouthKey);
 html+=section('表情',`${p.faces.length} 种 · 单选`,p.faces.map(v=>choice(eyesKey,v,pick(v).face,'表情 '+v,face.id===v)),'faceCards');
 if(mouths.length>1)html+=section('嘴型','仅显示接缝相容的嘴型',mouths.map((v,i)=>choice(mouthKey,v,pick(v).mouth,'嘴型 '+number(i+1),resolved[mouthKey]===pick(v).map[mouthKey])),'faceCards');
 else html+='<div class="info">当前嘴型与脸色或遮挡相连，已随表情锁定。切换表情可查看其他可用嘴型。</div>';
 return html;
}
