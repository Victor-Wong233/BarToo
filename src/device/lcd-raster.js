import { animate } from 'motion';
import { touchInk } from './lcd-theme.js';

// Rasterize each SVG layer at the LCD's native resolution, even on high-DPI
// displays. Only these bitmaps are ever drawn onto the enlarged output.
function layerCache(width, height) {
  const serializer = new XMLSerializer();
  let lastMarkup, pending;
  return svg => {
    const markup = serializer.serializeToString(svg);
    if (markup !== lastMarkup) {
      lastMarkup = markup;
      const image = new Image();
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(markup);
      pending = image.decode().then(() => {
        const bitmap = document.createElement('canvas');
        bitmap.width = width;
        bitmap.height = height;
        bitmap.getContext('2d').drawImage(image, 0, 0, width, height);
        return bitmap;
      });
    }
    return pending;
  };
}

export function createLcdRaster(canvas, { width, height }) {
  const native = document.createElement('canvas');
  native.width = width;
  native.height = height;
  const lcd = native.getContext('2d');
  const output = canvas.getContext('2d');
  let activeWidth = width, activeHeight = height;
  const loadBase = layerCache(width, height);
  const loadFeedback = layerCache(width, height);
  const loadPopup = layerCache(width, height);
  // Slide whole pixels without resizing the bitmap or clipping the watch mask.
  let popup = null, popupSpring = null;
  let layers, source, revision = 0, destroyed = false;
  let until, duration, timer, frame;
  // Motion: page transitions are springs (Motion) sampled onto the native
  // grid in whole-pixel steps, so the slide stays crisp like a real LCD.
  // Feedback overlays spring in from their edge. `press` is the touch highlight.
  let motion = null, lastTransition = 0, press = null, spring = null;
  let enter = null, enterSpring = null, feedbackKey = '';
  let appliedAt = null;
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const springs = {
    left: { visualDuration: 0.32, bounce: 0.14 }, right: { visualDuration: 0.32, bounce: 0.14 },
    up: { visualDuration: 0.28, bounce: 0.12 }, down: { visualDuration: 0.28, bounce: 0.12 },
    push: { visualDuration: 0.34, bounce: 0.12 }, pop: { visualDuration: 0.28, bounce: 0.06 }
  };
  // Enter from the closest edge without bouncing over adjacent controls.
  const entrances = { module: [0, 8], link: [0, 4], sheet: [0, 4], toast: [0, 4] };
  const glass = '#0b0c10';

  function stopAnimation() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function paint() {
    stopAnimation();
    if (!layers || destroyed) return;
    const [base, feedback] = layers;
    lcd.clearRect(0, 0, width, height);
    const moving = Boolean(motion);
    if (moving) drawTransition(motion.kind, motion.from, base, motion.p);
    else lcd.drawImage(base, 0, 0);
    if (popup) drawPopup(popup);
    if (press && !moving) {
      const {x,y,w,h,r}=press;
      lcd.fillStyle = touchInk.wash;
      lcd.strokeStyle = touchInk.rim;
      lcd.beginPath();
      if (lcd.roundRect) lcd.roundRect(x+.5, y+.5, w-1, h-1, r);
      else lcd.rect(x+.5, y+.5, w-1, h-1);
      lcd.fill();
      lcd.stroke();
    }
    // A short, outward pixel glint at the four corners of the preview.
    // It also acknowledges re-applying the same colour, without changing it.
    let glint=false;
    if (appliedAt!==null) {
      const p=(performance.now()-appliedAt)/240;
      if(p>=1 || moving || popup || press) appliedAt=null;
      else {
        const step=Math.round(4*(1-(1-p)**3));
        lcd.fillStyle='#fff';
        lcd.globalAlpha=Math.min(1,(1-p)*1.6);
        for(const sx of [-1,1]) for(const sy of [-1,1]){
          const x=80+sx*(26+step), y=59+sy*(21+step);
          lcd.fillRect(x-2,y,5,1);lcd.fillRect(x,y-2,1,5);
        }
        lcd.globalAlpha=1;
        glint=true;
      }
    }
    if (feedback) {
      // Same clock and 75%-hold / 25%-fade curve as the device feedback.
      const remaining = until - Date.now();
      const fadeMs = duration / 4;
      if (remaining > 0) {
        const [dx, dy] = enter ? [Math.round(enter.dx * (1 - enter.p)), Math.round(enter.dy * (1 - enter.p))] : [0, 0];
        lcd.globalAlpha = Math.min(1, remaining / fadeMs, enter ? Math.max(0, Math.min(1, enter.p * 1.6)) : 1);
        lcd.drawImage(feedback, dx, dy);
        lcd.globalAlpha = 1;
        if (remaining > fadeMs) timer = setTimeout(paint, remaining - fadeMs);
        else frame = requestAnimationFrame(paint);
      }
    }
    if (moving || enter || popupSpring || glint) canvas.dataset.moving = '1'; else delete canvas.dataset.moving;
    if(glint && !frame)frame=requestAnimationFrame(paint);
    output.clearRect(0, 0, canvas.width, canvas.height);
    output.imageSmoothingEnabled = false;
    output.drawImage(native, 0, 0, activeWidth, activeHeight);
  }

  function startTransition(kind, from) {
    spring?.stop();
    press = null;
    motion = { kind, from, p: 0 };
    const finish = () => { motion = null; spring = null; paint(); };
    const options = kind === 'fade' ? { duration: 0.16, ease: [0.22, 1, 0.36, 1] } : { type: 'spring', ...springs[kind] };
    spring = animate(0, 1, { ...options, onUpdate: value => { if (motion) { motion.p = value; paint(); } }, onComplete: finish });
  }

  function startEntrance(kind) {
    enterSpring?.stop();
    const [dx, dy] = entrances[kind] ?? [0, -4];
    enter = { dx, dy, p: 0 };
    enterSpring = animate(0, 1, { type: 'spring', visualDuration: 0.18, bounce: 0.10,
      onUpdate: value => { if (enter) { enter.p = value; paint(); } },
      onComplete: () => { enter = null; enterSpring = null; paint(); } });
  }

  function drawPopup({ bitmap, p }) {
    // Keep the visible management keys aligned with their hit boxes throughout.
    lcd.globalAlpha = Math.max(0, Math.min(1, p));
    lcd.drawImage(bitmap, 0, 0);
    lcd.globalAlpha = 1;
  }

  function animatePopup(to, done) {
    popupSpring?.stop();
    if (reduceMotion) { popup.p = to; popupSpring = null; done?.(); return; }
    const options = { duration: to ? 0.18 : 0.14, ease: to ? [0.2, 0.8, 0.25, 1] : [0.4, 0, 1, 1] };
    popupSpring = animate(popup.p, to, { ...options,
      onUpdate: value => { if (popup) { popup.p = value; paint(); } },
      onComplete: () => { popupSpring = null; done?.(); paint(); } });
  }

  function setPopup(bitmap) {
    if (bitmap) {
      const opening = !popup || popup.closing;
      popup = { bitmap, p: popup?.p ?? 0, closing: false };
      if (opening) animatePopup(1);
    } else if (popup && !popup.closing) {
      popup.closing = true;
      animatePopup(0, () => { popup = null; });
    }
  }

  function drawTransition(kind, from, to, p) {
    const dim = alpha => { lcd.fillStyle = 'rgba(5,6,8,' + alpha + ')'; lcd.fillRect(0, 0, width, height); };
    lcd.fillStyle = glass;
    lcd.fillRect(0, 0, width, height);
    if (kind === 'left' || kind === 'right') {
      const sign = kind === 'left' ? -1 : 1, dx = Math.round(width * p) * sign;
      lcd.drawImage(from, dx, 0);
      lcd.drawImage(to, dx - sign * width, 0);
    } else if (kind === 'up' || kind === 'down') {
      const sign = kind === 'up' ? -1 : 1, dy = Math.round(height * p) * sign;
      lcd.drawImage(from, 0, dy);
      lcd.drawImage(to, 0, dy - sign * height);
    } else if (kind === 'push') {
      // The sheet slides in from the right over a receding, dimmed page.
      lcd.drawImage(from, -Math.round(width * 0.3 * p), 0);
      dim(Math.max(0, 0.55 * Math.min(1, p)));
      lcd.drawImage(to, Math.round(width * (1 - p)), 0);
    } else if (kind === 'pop') {
      lcd.drawImage(to, -Math.round(width * 0.3 * (1 - p)), 0);
      dim(Math.max(0, 0.55 * (1 - p)));
      lcd.drawImage(from, Math.round(width * p), 0);
    } else {
      lcd.drawImage(from, 0, 0);
      lcd.globalAlpha = Math.max(0, Math.min(1, p));
      lcd.drawImage(to, 0, 0);
      lcd.globalAlpha = 1;
    }
  }

  function setPress(rect) {
    if (destroyed) return;
    press = rect;
    paint();
  }

  function acknowledgeLight(){
    if (destroyed || reduceMotion) return;
    press=null;
    appliedAt=performance.now();
    paint();
  }

  function setOutputSize(widthPx, heightPx, surfaceWidth = widthPx, surfaceHeight = heightPx) {
    if (destroyed || (activeWidth === widthPx && activeHeight === heightPx &&
        canvas.width === surfaceWidth && canvas.height === surfaceHeight)) return;
    activeWidth = widthPx;
    activeHeight = heightPx;
    canvas.dataset.activeWidth = widthPx;
    canvas.dataset.activeHeight = heightPx;
    canvas.width = surfaceWidth;
    canvas.height = surfaceHeight;
    paint();
  }

  // The device replaces its SVG element on content changes. The deadline can
  // also change independently, e.g. another knob press at the maximum value.
  function update(svg, { feedbackUntil, feedbackMs, transition } = {}) {
    if (destroyed) return;
    const deadlineChanged = until !== feedbackUntil || duration !== feedbackMs;
    until = feedbackUntil;
    duration = feedbackMs;
    if (source === svg) {
      if (deadlineChanged) paint();
      return;
    }
    source = svg;
    if(!svg.querySelector('[data-light-apply]'))appliedAt=null;
    const request = ++revision;
    const base = svg.cloneNode(true);
    const feedback = base.querySelector('[data-feedback-overlay]');
    // Theme paint servers (Ultra glass gradients) go with every layer.
    const defs = base.querySelector(':scope > defs');
    const layer = () => { const node = base.cloneNode(false); if (defs) node.append(defs.cloneNode(true)); return node; };
    let top, sheet;
    if (feedback) {
      top = layer();
      top.append(feedback);
    }
    const popupNode = base.querySelector('[data-popup-layer]');
    if (popupNode) {
      sheet = layer();
      sheet.append(popupNode);
    }
    const wanted = transition && transition.id !== lastTransition && !reduceMotion ? transition : null;
    if (transition) lastTransition = transition.id;
    Promise.all([loadBase(base), top && loadFeedback(top), sheet && loadPopup(sheet)]).then(bitmaps => {
      // Decoding is asynchronous. A previous module or hold frame must never
      // replace a newer image after navigation, standby, or unmount.
      if (destroyed || request !== revision) return;
      const previous = layers?.[0];
      layers = bitmaps;
      // Opening or closing a popup animates the sheet alone; any other page
      // change takes the sheet away at once and runs its own transition.
      if (wanted && wanted.kind !== 'fade' && popup) { popupSpring?.stop(); popupSpring = null; popup = null; }
      setPopup(bitmaps[2]);
      if (wanted && previous && previous !== bitmaps[0] && !(wanted.kind === 'fade' && popup)) startTransition(wanted.kind, previous);
      const kind = top ? feedback.getAttribute('data-feedback-kind') : '';
      if (kind !== feedbackKey) {
        // A new overlay springs in; an updated one (another knob step) stays put.
        feedbackKey = kind;
        if (kind && !reduceMotion && !feedback.hasAttribute('data-compact')) startEntrance(kind);
      }
      paint();
    }).catch(error => {
      if (!destroyed && request === revision) console.error('LCD 位图绘制失败', error);
    });
  }

  function destroy() {
    destroyed = true;
    spring?.stop();
    enterSpring?.stop();
    popupSpring?.stop();
    stopAnimation();
    layers = source = null;
  }
  return { update, setOutputSize, setPress, acknowledgeLight, destroy };
}
