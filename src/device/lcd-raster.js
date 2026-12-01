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

  function stopAnimation() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
  }

  function paint() {
    stopAnimation();
    if (!layers || destroyed) return;
    const [base, feedback] = layers;
    lcd.clearRect(0, 0, width, height);
    lcd.drawImage(base, 0, 0);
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
  function update(svg, { feedbackUntil, feedbackMs } = {}) {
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
    Promise.all([loadBase(base), top && loadFeedback(top)]).then(bitmaps => {
      // Decoding is asynchronous. A previous module or hold frame must never
      // replace a newer image after navigation, standby, or unmount.
      if (destroyed || request !== revision) return;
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
  return { update, setOutputSize, destroy };
}
