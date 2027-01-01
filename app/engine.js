'use strict';
// A draft stores one choice per slot, never a list of user-created layers.
const slots=['ArmL','ArmR','Arms'];
const identity=()=>({dx:0,dy:0,rot:0,size:100});
function fresh(a){if(a.patches)return patchState(a);return {rig:2,id:a.id,...a.armdef,Arms:'',head:'1',preset:'Normal1',face:{...a.presets.Normal1},option:a.id==='anan'?'all':'auto',extra:false,move:Object.fromEntries(slots.map(s=>[s,identity()]))}}
// Native 1500 x 3000 sprite coordinates. The shoulder seams are not the
// centres of the tightly trimmed sprite rectangles. Order: R-x,R-y,L-x,L-y.
const seams={
 alisa:[589,938,922,945],anan:[556,1110,942,1110],coco:[574,983,909,978],
 ema:[576,990,934,993],hanna:[598,1110,900,1110],hiro:[700,948,1067,950],
 leia:[590,623,922,623],margo:[552,862,938,862],meruru:[590,951,942,945],
 miria:[591,850,917,850],nanoka:[530,923,878,923],noah:[574,997,917,1000],
 sherry:[600,905,890,905]
};
const controls=[['dx',-45,45,'末端水平 · px'],['dy',-45,45,'末端垂直 · px'],['rot',-12,12,'摆动 · °'],['size',90,110,'末端缩放 · %']];
function prepareActor(a){
 // Coco's ArmR12 sprite contains just a prop, with no hand or sleeve.
 // Keep the original asset intact, but don't let it replace a real arm.
 if(a.id==='coco')a.groups.ArmR=a.groups.ArmR.filter(n=>n!=='ArmR12');
 if(!a.patches && typeof moods!=='undefined'){
  for(const [key,[face]] of Object.entries(moods[a.id]||{}))a.presets[key]=face;
 }
 return a;
}
function safeMove(m){
 const out=identity();
 for(const [k,lo,hi] of controls)if(Number.isFinite(m?.[k]))out[k]=Math.min(hi,Math.max(lo,Math.round(m[k])));
 return out;
}
function restoreDraft(a,s){
 if(a.patches){patchResolve(a,s);s.move={};return false}
 const propOnly=a.id==='coco'&&s.ArmR==='ArmR12';
 if(propOnly){s.ArmR=a.armdef.ArmR;if(s.move)s.move.ArmR=identity()}
 resolve(a,s);
 for(const k of slots){
  if(s[k]&&!a.groups[k]?.includes(s[k]))throw Error('草稿动作不匹配');
 }
 // The old rigid transforms do not describe the same coordinate system.
 // Preserve component choices, but never reinterpret those offsets as a pose.
 const old=s.rig!==2;
 const repaired=slots.some(k=>JSON.stringify(s.move?.[k])!==JSON.stringify(old?identity():safeMove(s.move?.[k])));
 s.move=Object.fromEntries(slots.map(k=>[k,old?identity():safeMove(s.move?.[k])]));s.rig=2;
 return repaired||propOnly;
}
function optionsFor(a,s){
 const pairs=[['auto','跟随动作'],['off','不显示']];
 if(a.id==='anan'){
  if(s.Arms)return [['off','无'],...a.opts.filter(n=>n.startsWith('Option_'+s.Arms+'_')).map((n,i)=>[n,'配件 '+(i+1)])];
  if(s.ArmR==='ArmR01')return [['all','两件配饰'],['1','配饰 1'],['2','配饰 2'],['off','无']];
  if(s.ArmR==='ArmR02')return pairs;
 }
 if((a.id==='alisa'&&!s.Arms&&s.ArmL==='ArmL11')||(a.id==='nanoka'&&!s.Arms)||(a.id==='meruru'&&(s.ArmR||s.Arms)&&s.head==='1'))return pairs;
 return [];
}
function setArm(a,s,k,n){
 if(!slots.includes(k)||!a.groups[k]||(n&&!a.groups[k].includes(n)))throw Error('动作不属于当前部位');
 const prev=JSON.stringify(optionsFor(a,s));
 if(k!=='Arms')s.Arms='';
 if(s[k]!==n)s.move[k]=identity();s[k]=n;
 const opts=optionsFor(a,s);if(prev!==JSON.stringify(opts)||!opts.some(o=>o[0]===s.option))s.option=opts[0]?.[0]||'auto';
}
function setPreset(a,s,k){if(!Object.hasOwn(a.presets,k))throw Error('无此表情');s.head=k.slice(-1);s.face={...a.presets[k]};s.preset=k}
function setFace(a,s,k,n){const choices=a.face[s.head][k];if(!choices||(n&&!choices.includes(n))||(!n&&['Eyes','Mouth'].includes(k)))throw Error('此表情与头部不匹配');s.face[k]=n;s.preset=''}
function resolve(a,s){
 if(a.patches)return patchResolve(a,s);
 if(a.id!==s.id||!Object.hasOwn(a.face,s.head))throw Error('角色不匹配');
 const active=new Map();
 const add=(name,slot='')=>{if(!name)return;if(!Object.hasOwn(a.layers,name))throw Error('部件不存在：'+name);if(!active.has(name))active.set(name,{name,slot,...a.layers[name]})};
 for(const n of a.fixed)add(n);for(const n of a.heads[s.head]||[])add(n);
 for(const [k,vs] of Object.entries(a.face[s.head])){let n=s.face[k];if(!n&&['Eyes','Mouth'].includes(k))n=vs[0];if(n&&!vs.includes(n))throw Error('面部组件不兼容');add(n)}
 // Joint sprites exclusively own both hands. The two independent selections stay dormant.
 for(const slot of s.Arms?['Arms']:['ArmL','ArmR']){
  const n=s[slot];if(!n)continue;if(!a.groups[slot]?.includes(n))throw Error('部件与手臂不匹配');add(n,slot);
  for(const x of a.effects[n]||[])add(x,slot);
 }
 if(s.option!=='off'){
  if(a.id==='anan'){
   if(s.Arms){if(a.opts.includes(s.option)&&s.option.startsWith('Option_'+s.Arms+'_'))add(s.option,'Arms')}
   else if(s.ArmR==='ArmR01'||s.ArmR==='ArmR02'){
    for(const n of a.opts)if(n.startsWith('Option_'+s.ArmR+'_')&&(s.ArmR==='ArmR02'||!['1','2'].includes(s.option)||n.includes('_0'+s.option+'_')))add(n,'ArmR');
   }
  }else if(a.id==='alisa'&&!s.Arms&&s.ArmL==='ArmL11')add('Option_ArmL11','ArmL');
  else if(a.id==='meruru'&&s.head==='1'&&(s.Arms||s.ArmR))add('OptionF_Head01_'+(s.Arms||s.ArmR),s.Arms?'Arms':'ArmR');
  else if(a.id==='nanoka'&&!s.Arms)add('OptionB_Body01');
 }
 if(s.extra)for(const x of a.extra)add(x);
 return [...active.values()].sort((x,y)=>x.order-y.order);
}
function createCanvas(w,h){const el=document.createElement('canvas');el.width=w;el.height=h;return el}
const pixels=new WeakMap();
async function imageFor(n){
 if(!pixels.has(n))pixels.set(n,(async()=>{const img=new Image();img.src=n.url;await img.decode();const c=createCanvas(n.w,n.h);const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);return {img,px:ctx.getImageData(0,0,n.w,n.h).data}})());
 return pixels.get(n);
}
// One continuous inverse deformation in world space, shared by the limb,
// its lighting, shadow and props. No separate seam image or duplicate arm.
function placed(a,s,layer,src){
 const {slot,x,y,w,h}=layer,raw=src.px;
 const m=slot&&s.rig===2?safeMove(s.move?.[slot]):identity();
 if(!m.dx&&!m.dy&&!m.rot&&m.size===100)return {x,y,w,h,data:raw};
 const [rx,ry,lx,ly]=seams[a.id];
 const right=slot!=='ArmL',left=slot!=='ArmR';
 const ax=right&&left?(rx+lx)/2:right?rx:lx,ay=right&&left?(ry+ly)/2:right?ry:ly;
 const angle=m.rot*Math.PI/180,z=m.size/100,co=Math.cos(angle)/z,si=Math.sin(angle)/z;
 // Inverse affine displacement at maximum influence. Outside the two
 // transition capsules the result is exactly the normal affine transform.
 const k=co-1,tx=-co*m.dx-si*m.dy,ty=si*m.dx-co*m.dy;
 const radius=168,fade=360,outer=radius+fade;
 // Enclose both the original and the moved part. For the interpolated
 // inverse map the operator norm is >= min(1,1/z)*cos(angle/2).
 const reach=Math.hypot(Math.max(Math.abs(x-ax),Math.abs(x+w-ax)),Math.max(Math.abs(y-ay),Math.abs(y+h-ay)));
 const pad=Math.ceil((Math.hypot(k,si)*reach+Math.hypot(tx,ty)+2)*Math.max(1,z)/Math.cos(angle/2));
 const W=w+2*pad,H=h+2*pad,data=new Uint8ClampedArray(W*H*4);
 const dst=new Uint32Array(data.buffer),source=new Uint32Array(raw.buffer,raw.byteOffset,w*h);
 for(let j=0;j<H;j++){
  const v=j-pad,Y=y+v,dr=Math.max(0,ry-20-Y,Y-ry-100),dl=Math.max(0,ly-20-Y,Y-ly-100);
  const rowX=si*(Y-ay)+tx,rowY=k*(Y-ay)+ty;
  for(let i=0;i<W;i++){
   const u=i-pad,X=x+u,idx=j*W+i;
   const d2=Math.min(right?(X-rx)**2+dr*dr:Infinity,left?(X-lx)**2+dl*dl:Infinity);
   if(d2<=radius*radius){
    if(u>=0&&v>=0&&u<w&&v<h)dst[idx]=source[v*w+u];
    continue;
   }
   let t=1;
   if(d2<outer*outer){const f=(Math.sqrt(d2)-radius)/fade;t=f*f*(3-2*f)}
   const sx=u+t*(k*(X-ax)+rowX),sy=v+t*(-si*(X-ax)+rowY);
   if(sx<=-1||sy<=-1||sx>=w||sy>=h)continue;
   const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;
   const p=(iy*w+ix)*4,q=p+4*w;
   const aa=ix>=0&&iy>=0?raw[p+3]*(1-fx)*(1-fy):0;
   const ab=ix+1<w&&iy>=0?raw[p+7]*fx*(1-fy):0;
   const ac=ix>=0&&iy+1<h?raw[q+3]*(1-fx)*fy:0;
   const ad=ix+1<w&&iy+1<h?raw[q+7]*fx*fy:0;
   const alpha=aa+ab+ac+ad;if(alpha<.5)continue;
   const o=idx*4;data[o+3]=alpha;
   for(let c=0;c<3;c++)data[o+c]=((aa?raw[p+c]*aa:0)+(ab?raw[p+4+c]*ab:0)+(ac?raw[q+c]*ac:0)+(ad?raw[q+4+c]*ad:0))/alpha;
  }
 }
 return {x:x-pad,y:y-pad,w:W,h:H,data};
}
async function render(a,s){
 if(a.patches)return patchRender(a,s);
 const stack=resolve(a,s);const sources=await Promise.all(stack.map(n=>imageFor(a.layers[n.name])));
 const tiles=stack.map((n,i)=>placed(a,s,n,sources[i]));
 let x0=Math.min(...tiles.map(t=>t.x))-8,y0=Math.min(...tiles.map(t=>t.y))-8;
 const w=Math.max(...tiles.map(t=>t.x+t.w))-x0+8,h=Math.max(...tiles.map(t=>t.y+t.h))-y0+8;
 if(w*h>30000000)throw Error('画布过大，请缩小部件偏移');
 const img=new ImageData(w,h),p=img.data,stencil=new Uint8Array(w*h);
 let left=w,top=h,right=0,bottom=0;
 for(let i=0;i<stack.length;i++){
  const {mask,mul}=stack[i],t=tiles[i],src=t.data,X=t.x-x0,Y=t.y-y0;
  for(let j=0,b=0;j<t.h;j++){
   let d=((Y+j)*w+X)*4;
   for(let k=0;k<t.w;k++,b+=4,d+=4){
    const alpha=src[b+3];if(!alpha||(mask<0&&stencil[d>>2]!==-mask))continue;
    if(mask>0)stencil[d>>2]=mask;
    if(mul){const q=alpha/65025;p[d]*=1-(255-src[b])*q;p[d+1]*=1-(255-src[b+1])*q;p[d+2]*=1-(255-src[b+2])*q;continue}
    if(X+k<left)left=X+k;if(X+k>right)right=X+k;if(Y+j<top)top=Y+j;if(Y+j>bottom)bottom=Y+j;
    if(alpha===255||!p[d+3]){p[d]=src[b];p[d+1]=src[b+1];p[d+2]=src[b+2];p[d+3]=alpha;continue}
    const bg=p[d+3]*(1-alpha/255),out=alpha+bg,f=alpha/out;
    p[d]+=(src[b]-p[d])*f;p[d+1]+=(src[b+1]-p[d+1])*f;p[d+2]+=(src[b+2]-p[d+2])*f;p[d+3]=out;
   }
  }
 }
 if(right<left)throw Error('没有可输出的部件');
 const c=createCanvas(right-left+17,bottom-top+17);c.getContext('2d').putImageData(img,8-left,8-top);
 // Opaque hit areas only; tapping the background must never move a limb.
 const hits=[];
 stack.forEach((n,i)=>{if(n.slot&&n.name===s[n.slot])hits.unshift([n.slot,tiles[i]])});
 function hit(x,y){for(const [slot,t] of hits){const u=x-t.x,v=y-t.y;
  if(u>=0&&v>=0&&u<t.w&&v<t.h&&t.data[(v*t.w+u)*4+3]>40)return slot;
 }return ''}
 return {canvas:c,x:x0+left-8,y:y0+top-8,stack,hit,signature:JSON.stringify(s)};
}
