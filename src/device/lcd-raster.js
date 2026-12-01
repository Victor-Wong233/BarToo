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
  let layers, source, revision = 0, destroyed = false;
  let until, duration, timer, frame;
  // Motion: page transitions run on the native grid in whole-pixel steps, so
  // the slide stays crisp like a real LCD. `press` is the touch highlight.
  let motion = null, lastTransition = 0, press = null;
  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const durations = { left: 280, right: 280, up: 240, down: 240, push: 300, pop: 260, fade: 140 };
  const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 4);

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
    let moving = false;
    if (motion) {
      const t = (performance.now() - motion.start) / motion.duration;
      if (t >= 1) motion = null;
      else {
        moving = true;
        drawTransition(motion.kind, motion.from, base, ease(t));
      }
    }
    if (!moving) lcd.drawImage(base, 0, 0);
    if (moving) canvas.dataset.moving = '1'; else delete canvas.dataset.moving;
    if (press && !moving) {
      lcd.fillStyle = 'rgba(238,243,250,0.16)';
      lcd.beginPath();
      lcd.roundRect ? lcd.roundRect(press.x, press.y + 1, press.w, press.h - 2, 4) : lcd.rect(press.x, press.y + 1, press.w, press.h - 2);
      lcd.fill();
    }
    if (feedback) {
      // Same clock and 75%-hold / 25%-fade curve as the device feedback.
      const remaining = until - Date.now();
      const fadeMs = duration / 4;
      if (remaining > 0) {
        lcd.globalAlpha = Math.min(1, remaining / fadeMs);
        lcd.drawImage(feedback, 0, 0);
        lcd.globalAlpha = 1;
        if (remaining > fadeMs) timer = setTimeout(paint, remaining - fadeMs);
        else frame = requestAnimationFrame(paint);
      }
    }
    output.clearRect(0, 0, canvas.width, canvas.height);
    output.imageSmoothingEnabled = false;
    output.drawImage(native, 0, 0, activeWidth, activeHeight);
    if (moving && !frame) frame = requestAnimationFrame(() => { frame = 0; paint(); });
  }

  function drawTransition(kind, from, to, p) {
    const dim = alpha => { lcd.fillStyle = 'rgba(5,7,10,' + alpha + ')'; lcd.fillRect(0, 0, width, height); };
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
      dim(0.55 * p);
      lcd.drawImage(to, Math.round(width * (1 - p)), 0);
    } else if (kind === 'pop') {
      lcd.drawImage(to, -Math.round(width * 0.3 * (1 - p)), 0);
      dim(0.55 * (1 - p));
      lcd.drawImage(from, Math.round(width * p), 0);
    } else {
      lcd.drawImage(from, 0, 0);
      lcd.globalAlpha = p;
      lcd.drawImage(to, 0, 0);
      lcd.globalAlpha = 1;
    }
  }

  function setPress(rect) {
    if (destroyed) return;
    press = rect;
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
    const request = ++revision;
    const base = svg.cloneNode(true);
    const feedback = base.querySelector('[data-feedback-overlay]');
    let top;
    if (feedback) {
      top = base.cloneNode(false);
      top.append(feedback);
    }
    const wanted = transition && transition.id !== lastTransition && !reduceMotion ? transition : null;
    if (transition) lastTransition = transition.id;
    Promise.all([loadBase(base), top && loadFeedback(top)]).then(bitmaps => {
      // Decoding is asynchronous. A previous module or hold frame must never
      // replace a newer image after navigation, standby, or unmount.
      if (destroyed || request !== revision) return;
      const previous = layers?.[0];
      if (wanted && previous && previous !== bitmaps[0]) {
        motion = { kind: wanted.kind, from: previous, start: performance.now(), duration: durations[wanted.kind] ?? 200 };
        press = null;
      }
      layers = bitmaps;
      paint();
    }).catch(error => {
      if (!destroyed && request === revision) console.error('LCD 位图绘制失败', error);
    });
  }

  function destroy() {
    destroyed = true;
    stopAnimation();
    layers = source = null;
  }
  return { update, setOutputSize, setPress, destroy };
}
