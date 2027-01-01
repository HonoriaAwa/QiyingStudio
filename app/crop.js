'use strict';
(() => {
  const bound = (n, low, high) => Math.max(low, Math.min(high, Math.round(n)));
  window.pickCrop = function pickCrop(canvas, currentRect, callback) {
    const {width: W, height: H} = canvas;
    const dialog = document.createElement('dialog');
    dialog.id = 'cropDialog';
    dialog.setAttribute('aria-labelledby', 'cropTitle');
    dialog.innerHTML = `
      <div class="dlgHead"><h2 id="cropTitle">裁剪导出范围</h2><small>原图 ${W} × ${H} px</small>
        <button type="button" data-cancel aria-label="关闭">✕</button></div>
      <div class="cropArea"><div class="cropImage">
        <canvas aria-label="原图预览"></canvas>
        <div class="cropRect">${['nw','ne','sw','se'].map(c=>`<span data-corner="${c}"></span>`).join('')}</div>
      </div></div>
      <div class="cropNote"><button id="cropDraw" aria-pressed="false">重新框选</button>
        <small>拖动框选，拖框内移动，拖四角调整。仅影响导出。</small></div>
      <div class="cropFields">${Object.entries({x:'左边距',y:'上边距',w:'宽度',h:'高度'}).map(([key,label])=>`
        <label>${label}<input type="number" step="1" data-crop="${key}" min="${key==='x'||key==='y'?0:1}"></label>`).join('')}</div>
      <div class="actions"><button id="cropReset">恢复全图</button><button data-cancel>取消</button>
        <button class="primary" id="cropApply">应用裁剪</button></div>`;
    document.body.append(dialog);
    const find = s => dialog.querySelector(s);
    const area = find('.cropArea'), image = find('.cropImage'), preview = find('canvas');
    const box = find('.cropRect'), draw = find('#cropDraw');
    const inputs = [...dialog.querySelectorAll('input')];
    // The source stays untouched. Store integral, half-open bounds in source pixels.
    let rect = currentRect ? {...currentRect} : {x:0,y:0,w:W,h:H};
    let drawing = false, drag = null;
    const full = () => rect.w === W && rect.h === H;
    function update(editing) {
      rect.x = bound(rect.x,0,W-1); rect.y = bound(rect.y,0,H-1);
      rect.w = bound(rect.w,1,W-rect.x); rect.h = bound(rect.h,1,H-rect.y);
      Object.assign(box.style, {
        left: `${100*rect.x/W}%`, top: `${100*rect.y/H}%`,
        width: `${100*rect.w/W}%`, height: `${100*rect.h/H}%`
      });
      image.classList.toggle('drawing', drawing || full());
      draw.setAttribute('aria-pressed', String(drawing || full()));
      const maxima = {x:W-1,y:H-1,w:W-rect.x,h:H-rect.y};
      for (const input of inputs) {
        const key = input.dataset.crop;
        input.max = maxima[key];
        if (input !== editing) input.value = rect[key];
      }
    }
    function fitImage() {
      const scale = Math.min(area.clientWidth/W, area.clientHeight/H);
      if (!scale) return;
      image.style.width = `${W*scale}px`;
      image.style.height = `${H*scale}px`;
      const ratio = Math.min(1, scale*devicePixelRatio);
      preview.width = Math.max(1,Math.round(W*ratio));
      preview.height = Math.max(1,Math.round(H*ratio));
      const ctx = preview.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas,0,0,preview.width,preview.height);
    }
    const resize = new ResizeObserver(fitImage);
    function point(e) {
      const r = image.getBoundingClientRect();
      return [bound((e.clientX-r.left)*W/r.width,0,W),bound((e.clientY-r.top)*H/r.height,0,H)];
    }
    image.onpointerdown = e => {
      if (drag || e.button !== 0) return;
      e.preventDefault();
      const [x,y] = point(e), corner = e.target.dataset.corner;
      drag = {id:e.pointerId,x,y,initial:{...rect},move:!corner && e.target===box && !drawing && !full()};
      if (corner) {
        drag.x = corner.endsWith('w') ? rect.x+rect.w : rect.x;
        drag.y = corner.startsWith('n') ? rect.y+rect.h : rect.y;
      }
      image.setPointerCapture(e.pointerId);
    };
    image.onpointermove = e => {
      if (drag?.id !== e.pointerId) return;
      const [x,y] = point(e), start = drag.initial;
      if (drag.move) {
        rect.x = bound(start.x+x-drag.x,0,W-start.w);
        rect.y = bound(start.y+y-drag.y,0,H-start.h);
      } else {
        if (x===drag.x || y===drag.y) return;
        rect = {x:Math.min(x,drag.x),y:Math.min(y,drag.y),w:Math.abs(x-drag.x),h:Math.abs(y-drag.y)};
      }
      update();
    };
    image.onlostpointercapture = e => {
      if (drag?.id !== e.pointerId) return;
      if (e.type==='pointercancel') rect = drag.initial;
      drag = null; drawing = false; update();
    };
    image.onpointercancel = image.onlostpointercapture;
    for (const input of inputs) {
      input.oninput = () => {
        if (Number.isFinite(input.valueAsNumber)) {
          drawing = false; rect[input.dataset.crop] = input.valueAsNumber; update(input);
        }
      };
      input.onblur = () => update();
    }
    draw.onclick = () => { drawing = !drawing; update(); };
    find('#cropReset').onclick = () => { rect={x:0,y:0,w:W,h:H}; drawing=false; update(); };
    for (const b of dialog.querySelectorAll('[data-cancel]')) b.onclick = () => dialog.close();
    find('#cropApply').onclick = () => {
      dialog.close();
      callback(full() ? null : {...rect});
    };
    dialog.onclose = () => { resize.disconnect(); dialog.remove(); };
    update(); dialog.showModal(); fitImage(); resize.observe(area);
  };
})();
