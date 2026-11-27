(() => {
  // wechat-home-scene/src/timeline.mjs
  function layout(width, height) {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) throw new RangeError("Invalid viewport");
    const scale = Math.min(width / 390, height / 844);
    return { scale, x: (width - 390 * scale) / 2, y: (height - 844 * scale) / 2 };
  }
  function hitTest(x, y, l, boxes) {
    x = (x - l.x) / l.scale;
    y = (y - l.y) / l.scale;
    for (const [id, r] of Object.entries(boxes)) if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return id;
    return null;
  }
  function frameIndex(time, period, delay, count) {
    if (time < delay) return -1;
    return Math.min(count - 1, Math.floor((time - delay) % period / period * count));
  }
  var Clock = class {
    offset = 0;
    pausedAt = null;
    read(now) {
      return (this.pausedAt ?? now) - this.offset;
    }
    pause(now) {
      if (this.pausedAt === null) this.pausedAt = now;
    }
    resume(now) {
      if (this.pausedAt !== null) {
        this.offset += now - this.pausedAt;
        this.pausedAt = null;
      }
    }
  };
  function ease(x) {
    let lo = 0, hi = 1, t = 0.5;
    const bezier = (t2, a, b) => 3 * (1 - t2) ** 2 * t2 * a + 3 * (1 - t2) * t2 * t2 * b + t2 * t2 * t2;
    for (let i = 0; i < 24; i++) {
      t = (lo + hi) / 2;
      if (bezier(t, 0.25, 0.25) < x) lo = t;
      else hi = t;
    }
    return bezier(t, 0.1, 1);
  }
  function pressTransform(elapsed) {
    const t = elapsed <= 0 ? 0 : elapsed >= 140 ? 1 : ease(elapsed / 140);
    return { scale: 1 - 0.05 * t, dy: 2 * t, brightness: 1 - 0.08 * t };
  }

  // wechat-home-scene/src/original-motion.mjs
  async function createMotion(host, images) {
    const layers = [], queue = [];
    let resolveReady;
    const ready = new Promise((resolve) => resolveReady = resolve);
    const app = { dataset: { phase: "ready", view: "home" }, classList: { contains: () => false } };
    const backdrop = images["home-subjects.png"], hands = images["home-hands.png"];
    for (const image of [backdrop, hands]) {
      if (!image.style) image.style = {};
      image.decode = () => Promise.resolve();
      image.after = (c) => layers.push(c);
    }
    const document = { hidden: false, getElementById: () => app, querySelector: (s) => s === ".home-subjects" ? backdrop : hands, createElement: () => {
      const c = host.createCanvas();
      if (!c.dataset) c.dataset = {};
      c.setAttribute = () => {
      };
      return c;
    } };
    const matchMedia = () => ({ matches: false }), devicePixelRatio = host.dpr;
    const requestAnimationFrame2 = (cb) => {
      queue.push(cb);
      resolveReady();
    };
    (() => {
      const app2 = document.getElementById("app");
      const backdrop2 = document.querySelector(".home-subjects");
      const hands2 = document.querySelector(".home-contact");
      const media = matchMedia("(prefers-reduced-motion: reduce)");
      const regions = [
        { x: 215, y: 620, w: 260, h: 320, cols: 14, rows: 17, kind: "head" },
        { x: 296, y: 964, w: 198, h: 150, cols: 16, rows: 12, kind: "hand" }
      ];
      function createLayer(image, className) {
        const canvas2 = document.createElement("canvas");
        canvas2.className = className;
        canvas2.setAttribute("aria-hidden", "true");
        const pixelRatio = Math.min(devicePixelRatio || 1, 1.5);
        canvas2.width = Math.round(390 * pixelRatio);
        canvas2.height = Math.round(844 * pixelRatio);
        image.after(canvas2);
        return { image, canvas: canvas2, c: canvas2.getContext("2d"), sx: canvas2.width / 946, sy: canvas2.height / 2046 };
      }
      function point(x, y, region, time) {
        const head = region.kind === "head";
        const cx = head ? 345 : 398, cy = head ? 780 : 1040;
        const rx = head ? 130 : 98, ry = head ? 160 : 75;
        const distance = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
        const weight = Math.max(0, 1 - distance) ** 2;
        const phase = time % 6;
        const stroke = phase > 1.2 && phase < 3.4 ? Math.sin((phase - 1.2) / 2.2 * Math.PI) * Math.sin((phase - 1.2) * Math.PI * 2) : 0;
        const angle = (head ? 0.065 * Math.sin(time * Math.PI / 3) : 0.19 * stroke) * weight;
        const px = head ? 330 : 354, py = head ? 868 : 1010;
        const dx = x - px, dy = y - py;
        return { x: px + dx * Math.cos(angle) - dy * Math.sin(angle), y: py + dx * Math.sin(angle) + dy * Math.cos(angle) };
      }
      function triangle(layer, a, b, d, pa, pb, pd) {
        const c = layer.c;
        const den = (b.x - a.x) * (d.y - a.y) - (d.x - a.x) * (b.y - a.y);
        const aa = ((pb.x - pa.x) * (d.y - a.y) - (pd.x - pa.x) * (b.y - a.y)) / den;
        const ac = ((pd.x - pa.x) * (b.x - a.x) - (pb.x - pa.x) * (d.x - a.x)) / den;
        const ab = ((pb.y - pa.y) * (d.y - a.y) - (pd.y - pa.y) * (b.y - a.y)) / den;
        const ad = ((pd.y - pa.y) * (b.x - a.x) - (pb.y - pa.y) * (d.x - a.x)) / den;
        c.save();
        c.beginPath();
        c.moveTo(pa.x, pa.y);
        c.lineTo(pb.x, pb.y);
        c.lineTo(pd.x, pd.y);
        c.closePath();
        c.clip();
        c.transform(aa, ab, ac, ad, pa.x - aa * a.x - ac * a.y, pa.y - ab * a.x - ad * a.y);
        c.drawImage(layer.image, 0, 0, 946, 2046);
        c.restore();
      }
      function patch(layer, region, time) {
        const c = layer.c;
        if (layer.canvas.className === "hand-motion") c.clearRect(region.x, region.y, region.w, region.h);
        const grid = [];
        for (let row = 0; row <= region.rows; row++) {
          const line = [];
          for (let col = 0; col <= region.cols; col++) {
            const p = { x: region.x + col * region.w / region.cols, y: region.y + row * region.h / region.rows };
            line.push({ p, q: point(p.x, p.y, region, time) });
          }
          grid.push(line);
        }
        for (let row = 0; row < region.rows; row++) for (let col = 0; col < region.cols; col++) {
          const a = grid[row][col], b = grid[row][col + 1], d = grid[row + 1][col], e = grid[row + 1][col + 1];
          triangle(layer, a.p, b.p, e.p, a.q, b.q, e.q);
          triangle(layer, a.p, e.p, d.p, a.q, e.q, d.q);
        }
      }
      function paint(layer, time, front = false) {
        const c = layer.c;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
        c.setTransform(layer.sx, 0, 0, layer.sy, 0, 0);
        c.drawImage(layer.image, 0, 0, 946, 2046);
        for (const region of regions) if (!front || region.kind === "hand") patch(layer, region, time);
      }
      Promise.all([backdrop2.decode(), hands2.decode()]).then(() => {
        const background = createLayer(backdrop2, "scenery-motion");
        const foreground = createLayer(hands2, "hand-motion");
        paint(background, 0);
        paint(foreground, 0, true);
        backdrop2.style.opacity = "0";
        hands2.style.opacity = "0";
        let last = 0, neutral = false;
        function frame(now) {
          requestAnimationFrame2(frame);
          if (document.hidden || app2.dataset.phase !== "ready" || app2.dataset.view !== "home" || app2.classList.contains("dialog-open") || now - last < 1e3 / 24) return;
          const reduced = media.matches || app2.classList.contains("reduced");
          if (reduced && neutral) return;
          last = now;
          neutral = reduced;
          paint(background, reduced ? 0 : now / 1e3);
          paint(foreground, reduced ? 0 : now / 1e3, true);
          background.canvas.dataset.phase = (now / 1e3 % 6).toFixed(3);
        }
        requestAnimationFrame2(frame);
      }).catch((error) => console.error("Scene animation could not start:", error));
    })();
    await ready;
    return { layers, paint: (time) => {
      const q = queue.splice(0);
      q.forEach((cb) => cb(time));
    } };
  }

  // wechat-home-scene/src/renderer.mjs
  async function createHome(host, manifest) {
    const images = {};
    const files = /* @__PURE__ */ new Set(["background.png", "front.png", "title.png", "background-source.jpg", "front-source.png", "title-source.png", "home-subjects.png", "home-hands.png", ...Object.keys(manifest.controls).flatMap((id) => [id + ".png", id + "-hd.png"])]);
    if (manifest.preset) for (const name of ["background", "front", "title", ...Object.keys(manifest.controls)]) files.add("375-" + name + ".png");
    for (const track2 of Object.values(manifest.tracks)) for (const f of track2.frames) files.add(f.image);
    await Promise.all([...files].map(async (file) => {
      images[file] = await host.loadImage("packages/home/" + file);
    }));
    const motion = await createMotion(host, images);
    const canvas2 = host.canvas, c = canvas2.getContext("2d"), clock = new Clock();
    let viewport, pressed = null, pressAt = 0, releaseAt = null, releaseValue = null, lastTime = 0;
    const dark = {};
    for (const id of Object.keys(manifest.controls)) {
      const image = images[id + "-hd.png"], target = host.createCanvas();
      target.width = image.width;
      target.height = image.height;
      const ctx = target.getContext("2d");
      ctx.drawImage(image, 0, 0);
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, target.width, target.height);
      dark[id] = target;
    }
    function resize(width, height, dpr = 1) {
      viewport = layout(width, height);
      canvas2.width = Math.round(width * dpr);
      canvas2.height = Math.round(height * dpr);
      viewport.dpr = dpr;
      viewport.width = width;
      viewport.height = height;
    }
    resize(host.width, host.height, host.dpr);
    function sprite(frame, x, y, w = frame.w, h = frame.h) {
      c.drawImage(images[frame.image], frame.sx, frame.sy, frame.w, frame.h, x, y, w, h);
    }
    function track(name, time) {
      const t = manifest.tracks[name], i = frameIndex(time, t.period, t.delay, t.frames.length);
      if (i >= 0) sprite(t.frames[i], t.x, t.y);
    }
    function bird(name, time) {
      const t = manifest.tracks[name];
      if (time < t.delay) return;
      const local = (time - t.delay) % t.period, pos = local / t.period * (t.flight.length - 1), i = Math.floor(pos), f = pos - i;
      const a = t.flight[i], b = t.flight[Math.min(i + 1, t.flight.length - 1)];
      const lerp = (key) => a[key] + (b[key] - a[key]) * f;
      const scale = lerp("scale");
      if (lerp("opacity") < 1e-3) return;
      c.save();
      c.globalAlpha = lerp("opacity");
      sprite(t.frames[frameIndex(time, t.wingPeriod, 0, t.frames.length)], lerp("x") - 8 * scale, lerp("y") - 8 * scale, 64 * scale, 48 * scale);
      c.restore();
    }
    function feedback(time) {
      if (!pressed) return null;
      if (releaseAt === null) return pressTransform(time - pressAt);
      const p = pressTransform(time - releaseAt), f = (1 - p.scale) / 0.05;
      if (time - releaseAt >= 140) {
        pressed = null;
        return null;
      }
      return { scale: releaseValue.scale + (1 - releaseValue.scale) * f, dy: releaseValue.dy * (1 - f), brightness: releaseValue.brightness + (1 - releaseValue.brightness) * f };
    }
    function preset() {
      return manifest.preset && viewport.width === manifest.preset.width && viewport.height === manifest.preset.height && viewport.dpr === 1;
    }
    function fullLayer(name, time) {
      if (preset()) {
        c.drawImage(images["375-" + name + ".png"], -viewport.x / viewport.scale, -viewport.y / viewport.scale, viewport.width / viewport.scale, viewport.height / viewport.scale);
      } else if (viewport.scale === 1 && viewport.dpr === 1) c.drawImage(images[name + ".png"], 0, 0);
      else c.drawImage(images[name + "-source." + (name === "background" ? "jpg" : "png")], 0, 0, 390, name === "title" ? 105 : 844);
    }
    function motionLayer(layer) {
      c.drawImage(layer, 0, 0, 390, 844);
    }
    function control(id, time) {
      const r = manifest.controls[id], p = id === pressed ? feedback(time) : null;
      const pixel = manifest.preset?.controls[id], usePreset = preset();
      const image = usePreset ? { x: (pixel.x - viewport.x) / viewport.scale, y: (pixel.y - viewport.y) / viewport.scale, w: pixel.w / viewport.scale, h: pixel.h / viewport.scale } : r.imageRect;
      c.save();
      if (p) {
        c.translate(r.x + r.w / 2, r.y + r.h / 2 + p.dy);
        c.scale(p.scale, p.scale);
        c.translate(-r.x - r.w / 2, -r.y - r.h / 2);
      }
      c.drawImage(images[usePreset ? "375-" + id + ".png" : id + (viewport.scale === 1 && viewport.dpr === 1 ? ".png" : "-hd.png")], image.x, image.y, image.w, image.h);
      if (id === "primary") track("sheen", time);
      if (p) {
        c.globalAlpha = 1 - p.brightness;
        c.drawImage(dark[id], image.x, image.y, image.w, image.h);
        c.globalAlpha = 1;
      }
      c.restore();
    }
    function render(time) {
      lastTime = time;
      motion.paint(time);
      c.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
      c.fillStyle = "#fbf3d8";
      c.fillRect(0, 0, viewport.width, viewport.height);
      c.translate(viewport.x, viewport.y);
      c.scale(viewport.scale, viewport.scale);
      c.save();
      c.beginPath();
      c.rect(0, 0, 390, 844);
      c.clip();
      fullLayer("background", time);
      bird("bird-one", time);
      bird("bird-two", time);
      motionLayer(motion.layers[0]);
      control("cabinet", time);
      control("market", time);
      track("plate", time);
      motionLayer(motion.layers[1]);
      fullLayer("front", time);
      control("wallet", time);
      control("settings", time);
      control("primary", time);
      fullLayer("title", time);
      c.restore();
    }
    function down(x, y) {
      pressed = hitTest(x, y, viewport, manifest.controls);
      pressAt = lastTime;
      releaseAt = null;
      return pressed;
    }
    function up(x, y, cancel = false) {
      const id = pressed;
      if (id) {
        releaseAt = lastTime;
        releaseValue = pressTransform(lastTime - pressAt);
      }
      if (!cancel && id && hitTest(x, y, viewport, manifest.controls) === id) host.onRoute?.(id);
      return id;
    }
    return { render, resize, down, up, pause: (now) => clock.pause(now), resume: (now) => clock.resume(now), tick: (now) => render(clock.read(now)), manifest };
  }

  // wechat-home-scene/src/native.mjs
  var canvas = wx.createCanvas();
  var info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
  function loadImage(path) {
    return new Promise((resolve, reject) => {
      const image = wx.createImage();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image failed: " + path));
      image.src = path;
    });
  }
  wx.loadSubpackage({ name: "home", success: async () => {
    try {
      let frame = function(t) {
        scene.tick(t);
        requestAnimationFrame(frame);
      };
      const fs = wx.getFileSystemManager(), manifest = JSON.parse(fs.readFileSync("packages/home/manifest.json", "utf8"));
      const scene = await createHome({ canvas, width: info.windowWidth, height: info.windowHeight, dpr: info.pixelRatio || 1, createCanvas: () => wx.createCanvas(), loadImage, onRoute: (id) => console.info("[home:route]", id) }, manifest);
      GameGlobal.__homeScene = scene;
      const touch = (e) => e.changedTouches?.[0] || e.touches?.[0];
      wx.onTouchStart((e) => {
        const p = touch(e);
        if (p) scene.down(p.clientX, p.clientY);
      });
      wx.onTouchEnd((e) => {
        const p = touch(e);
        if (p) scene.up(p.clientX, p.clientY);
      });
      wx.onTouchCancel((e) => {
        const p = touch(e);
        scene.up(p?.clientX || 0, p?.clientY || 0, true);
      });
      wx.onHide(() => scene.pause(performance.now()));
      wx.onShow(() => scene.resume(performance.now()));
      wx.onWindowResize?.((e) => scene.resize(e.windowWidth, e.windowHeight, info.pixelRatio || 1));
      requestAnimationFrame(frame);
      console.info("[home:ready]", manifest.sourceSha256);
    } catch (error) {
      console.error("[home:failed]", error);
    }
  }, fail: (error) => console.error("[home:subpackage-failed]", error) });
})();
