'use strict';
const sceneEditor = (() => {
  const board=$('#board'), preview=$('#board canvas'), desk=$('#desk'), scale=$('#layerScale');
  const backgrounds=window.STAGE_BACKGROUNDS, layers=[];
  const normalExport=$('#export').onclick;
  let outside=null, selected=null, moving=null, backdrop=null, pending=null, adding=false;
  let singleRect=null, sceneRect=null, cropFrame=null;
  const active=()=>!!outside;
  const size=()=>[backdrop?.width||1920,backdrop?.height||1080];
  const busy=()=>adding || !!pending || (selected?.model && selected.frame.signature!==JSON.stringify(state));
  function controls(){
    const blocked=active()?busy():loading||!frame||frame.signature!==JSON.stringify(state);
    $('#export').disabled=!!blocked; $('#cropRange').disabled=!!blocked;
    $('#sendScene').disabled=!!blocked; $('#sceneMode').disabled=!!blocked;
    $('#singleMode').disabled=adding; $('#addActor').disabled=!!blocked;
    $('#cropRange').textContent=(active()?sceneRect:singleRect)?'已裁剪':'裁剪';
  }
  function cut(canvas,r){
    if(!r)return canvas;
    const c=createCanvas(r.w,r.h);c.getContext('2d').drawImage(canvas,r.x,r.y,r.w,r.h,0,0,r.w,r.h);return c;
  }
  function rect(el,r){
    el.hidden=!r;if(!r)return;
    const [w,h]=size();Object.assign(el.style,{left:r.x/w*100+'%',top:r.y/h*100+'%',width:r.w/w*100+'%',height:r.h/h*100+'%'});
  }
  function font(ctx,l){ctx.font=`900 ${l.scale}px "Microsoft YaHei",sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'}
  function bounds(l,ctx){
    let w,h;
    if(l.model){const c=l.frame.canvas;h=size()[1]*l.scale/100;w=h*c.width/c.height}
    else{font(ctx,l);const lines=l.text.split('\n');w=Math.max(l.scale,...lines.map(t=>ctx.measureText(t).width))+l.scale*.2;h=l.scale*1.25*lines.length}
    return {x:l.x-w/2,y:l.y-h/2,w,h};
  }
  // Preview and export share source coordinates. Editing outlines are separate DOM overlays.
  function draw(c=preview){
    const [w,h]=size(),ctx=c.getContext('2d');ctx.setTransform(c.width/w,0,0,c.height/h,0,0);
    ctx.clearRect(0,0,w,h);ctx.imageSmoothingQuality=c===preview?'medium':'high';
    if(backdrop)ctx.drawImage(backdrop.image,0,0,w,h);
    for(const l of layers){
      const b=bounds(l,ctx);
      if(l.model)ctx.drawImage(l.frame.canvas,b.x,b.y,b.w,b.h);
      else{ctx.fillStyle=l.fill;ctx.strokeStyle=l.stroke;ctx.lineWidth=l.scale*.095;
        l.text.split('\n').forEach((t,i)=>{const y=b.y+(i+.5)*1.25*l.scale;if(l.outlined)ctx.strokeText(t,l.x,y);ctx.fillText(t,l.x,y)})}
    }
    if(c===preview){rect($('#outline'),selected&&bounds(selected,ctx));rect($('#mask'),sceneRect)}
    return c;
  }
  function compose(){return draw(createCanvas(...size()))}
  function fitBoard(){
    if(!active())return;
    const [w,h]=size(),k=Math.max(.01,Math.min((desk.clientWidth-32)/w,(desk.clientHeight-32)/h));
    board.style.width=w*k+'px';board.style.height=h*k+'px';
    preview.width=Math.ceil(w*k*devicePixelRatio);preview.height=Math.ceil(h*k*devicePixelRatio);
    $('#sceneSize').textContent=`${w} × ${h}`;draw();
  }
  new ResizeObserver(fitBoard).observe(desk);
  function chooseBackground(i){
    if(pending?.index===i || (!pending&&backdrop?.index===i))return;
    const item=backgrounds[i],script=document.createElement('script');
    const task=pending={index:i,script};controls();$('#sceneSize').textContent='加载中…';
    function failImage(){if(pending!==task)return;pending=null;controls();fitBoard();toast('背景加载失败，请重新选择')}
    script.src=item.src;script.onerror=()=>{script.remove();failImage()};
    script.onload=()=>{script.remove();if(!task.received)failImage()};
    task.receive=url=>{
      task.received=true;const image=new Image();image.onerror=failImage;
      image.onload=()=>{
        if(pending!==task)return;
        const [w,h]=size(),sx=image.width/w,sy=image.height/h;
        for(const l of layers){l.x*=sx;l.y*=sy;if(!l.model)l.scale=Math.max(1,Math.round(l.scale*sy))}
        if(w!==image.width||h!==image.height)sceneRect=null;
        backdrop={index:i,image,width:image.width,height:image.height};pending=null;
        $$('#backdrops button').forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
        controls();fitBoard();if(active())props();
      };image.src=url;
    };
    document.head.append(script);
  }
  window.stageImage=(i,url)=>{if(pending?.script===document.currentScript && pending.index===i)pending.receive(url)};
  $('#bgCount').textContent=backgrounds.length;
  backgrounds.forEach(({name,thumb},i)=>{
    const b=document.createElement('button'),img=new Image();img.loading='lazy';img.alt='';img.src=thumb;
    b.append(img,name);b.title=name;b.onclick=()=>chooseBackground(i);$('#backdrops').append(b);
  });
  function layerMenu(){
    const list=$('#layers');list.replaceChildren(new Option('图层 · '+layers.length,'-1'));
    layers.forEach((l,i)=>list.add(new Option(`${i+1} · ${l.model?.name||l.text.slice(0,20)||'文字'}`,i)));
    const n=layers.indexOf(selected);list.value=String(n);
    $('#upLayer').disabled=n<0||n===layers.length-1;$('#downLayer').disabled=n<=0;$('#removeLayer').disabled=n<0;
  }
  function props(){
    layerMenu();const l=selected;
    document.body.classList.toggle('withActor',!!l?.model);$('#letter').hidden=!l||!!l.model;
    $('#scaleLabel').hidden=!l;$('#selection').textContent=l?(l.model?.name||'文字样式'):'选择或添加一个图层';
    if(!l)return;
    if(!l.model)for(const k of ['fill','stroke','outlined','caption'])$('#'+k)[k==='outlined'?'checked':'value']=k==='caption'?l.text:l[k];
    $('#scaleLabel span').textContent=l.model?'高度':'字号';scale.min=l.model?5:8;scale.max=l.model?400:Math.max(600,l.scale);scale.value=l.scale;
    $('#scaleLabel output').textContent=l.scale+(l.model?'%':' px');
  }
  // Bind the existing pose, expression and rig controls to one private layer draft.
  function select(l){
    if(selected?.model)Object.assign(selected,{state,arm,tab,part});
    selected=l;formBase=null;revision++;cancelAnimationFrame(raf);
    if(l?.model){actor=l.model;state=l.state;frame=l.frame;past=l.past;future=l.future;arm=l.arm;tab=l.tab;part=l.part;update(true)}
    props();draw();controls();
  }
  function insert(data){
    const [w,h]=size(),n=layers.filter(l=>!!l.model===!!data.model).length;
    const l={...data,x:w*[.5,.28,.72,.4,.6][n%5],y:h*(data.model ? .55 : .82)};
    layers.push(l);select(l);
  }
  function put(model,draft,f){insert({model,state:structuredClone(draft),frame:f,past:[],future:[],arm:draft.Arms?'Arms':'ArmL',tab:'pose',part:'Eyes',scale:90})}
  function enter(send){
    if(active()||!frame||loading||drag||frame.signature!==JSON.stringify(state))return;
    outside={actor,state,frame,past,future,arm,tab,part,save:$('#saveState').textContent};
    document.body.classList.add('composing');$('#saveState').textContent='舞台 · 本次会话';
    $('#singleMode').setAttribute('aria-pressed',false);$('#sceneMode').setAttribute('aria-pressed',true);
    if(!backdrop&&!pending)chooseBackground(0);fitBoard();
    if(send)put(outside.actor,outside.state,outside.frame);else select(layers.at(-1)||null);
  }
  $('#sceneMode').onclick=()=>enter(false);$('#sendScene').onclick=()=>enter(true);
  $('#singleMode').onclick=()=>{
    if(!active()||adding)return;
    if(busy()&&!pending)return toast('角色更新中，请稍后');
    if(selected?.model&&selected.frame.signature!==JSON.stringify(state))return;
    select(null);({actor,state,frame,past,future,arm,tab,part}=outside);$('#saveState').textContent=outside.save;outside=null;
    document.body.classList.remove('composing','withActor');$('#singleMode').setAttribute('aria-pressed',true);$('#sceneMode').setAttribute('aria-pressed',false);
    update();controls();fit();
  };
  $('#addActor').onclick=()=>$('#roster').showModal();
  for(const [title,list,prefix] of [['日常',allCast,''],['魔女化',cast,'creature']]){
    const heading=document.createElement('h3');heading.textContent=title;$('#choices').append(heading);
    for(const [keyId,name] of list){
      const id=prefix+keyId,b=document.createElement('button'),img=new Image();img.src='assets/'+id+'.png';img.alt='';b.append(img,name);b.dataset.add=id;
      b.onclick=async()=>{
        $('#roster').close();adding=true;controls();$('.editor').inert=true;
        try{
          const model=await load(id);let draft=fresh(model);
          try{const saved=JSON.parse(drafts.get(id)||localStorage.getItem(key(id))||'null');if(saved){restoreDraft(model,saved);draft=saved}}catch{}
          decoded.clear();const f=await render(model,structuredClone(draft));put(model,draft,f);
        }catch(e){toast('无法添加角色：'+e.message)}finally{adding=false;$('.editor').inert=false;controls()}
      };$('#choices').append(b);
    }
  }
  $('#addText').onclick=()=>{
    if(busy())return toast('请等待画面更新');
    insert({text:'输入文字',fill:'#ffffff',stroke:'#211731',outlined:true,scale:Math.round(size()[1]/12)});$('#caption').select();
  };
  $('#letter').oninput=e=>{const t=e.target;selected[t.id==='caption'?'text':t.id]=t.type==='checkbox'?t.checked:t.value;layerMenu();draw()};
  scale.oninput=()=>{selected.scale=+scale.value;$('#scaleLabel output').textContent=scale.value+(selected.model?'%':' px');draw()};
  $('#layers').onchange=e=>{if(!busy())select(layers[+e.target.value]||null);else layerMenu()};
  function order(step){if(busy()||!selected)return;const n=layers.indexOf(selected);layers.splice(n,1);if(step)layers.splice(n+step,0,selected);select(step?selected:layers.at(-1)||null)}
  $('#downLayer').onclick=()=>order(-1);$('#upLayer').onclick=()=>order(1);$('#removeLayer').onclick=()=>order(0);
  function point(e){const r=board.getBoundingClientRect(),[w,h]=size();return [(e.clientX-r.left)*w/r.width,(e.clientY-r.top)*h/r.height]}
  function move(x,y){const [w,h]=size();selected.x=clamp(x,0,w);selected.y=clamp(y,0,h);draw()}
  board.onpointerdown=e=>{
    if(busy()||moving||e.button!==0)return;
    const [x,y]=point(e),l=layers.findLast(l=>{
      const b=bounds(l,preview.getContext('2d')),u=(x-b.x)/b.w,v=(y-b.y)/b.h;
      if(u<0||u>=1||v<0||v>=1)return false;
      if(!l.model)return true;
      const c=l.frame.canvas;return c.getContext('2d').getImageData(Math.floor(u*c.width),Math.floor(v*c.height),1,1).data[3]>8;
    });
    select(l||null);if(!l)return;
    board.setPointerCapture(e.pointerId);moving={id:e.pointerId,x:x-l.x,y:y-l.y};
  };
  board.onpointermove=e=>{if(moving?.id===e.pointerId){const [x,y]=point(e);move(x-moving.x,y-moving.y)}};
  board.onlostpointercapture=()=>moving=null;
  board.onwheel=e=>{if(!selected)return;e.preventDefault();scale.value=selected.scale+(e.deltaY>0?-5:5);scale.oninput()};
  document.addEventListener('keydown',e=>{
    if(!active()||$('dialog[open]'))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();$('#export').click();return}
    if(!selected||e.target.matches('textarea,input,select'))return;
    if(e.key.startsWith('Arrow')){e.preventDefault();const d=e.shiftKey?10:1;move(selected.x+d*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),selected.y+d*((e.key==='ArrowDown')-(e.key==='ArrowUp')))}
  });
  $('#cropRange').onclick=()=>{
    const scene=active();if(scene?busy():!frame||loading||frame.signature!==JSON.stringify(state))return;
    pickCrop(scene?compose():frame.canvas,scene?sceneRect:singleRect,r=>{
      if(scene){sceneRect=r;draw()}else{singleRect=r;cropFrame=frame}
      controls();toast(r?`导出范围：${r.w} × ${r.h} px`:'已恢复全图');
    });
  };
  new MutationObserver(()=>{if(!active()){if(frame!==cropFrame){singleRect=null;cropFrame=null};controls()}}).observe(paper,{childList:true});
  $('#export').onclick=()=>{
    if(!active())return normalExport();
    if(!busy())openPNG(cut(compose(),sceneRect),'舞台 · '+layers.length+' 个图层','舞台_'+(backgrounds[backdrop?.index]?.name||'自定义'),true);
  };
  return {get active(){return active()},single:()=>cut(frame.canvas,singleRect),rendered(f){frame=selected.frame=f;selected.state=state;draw();controls()}};
})();
choose('ema');
