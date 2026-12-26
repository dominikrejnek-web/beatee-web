{
  const $ = (s, r = document) => r.querySelector(s), all = (s, r = document) => [...r.querySelectorAll(s)];
  const FILES = "https://kiixykkdllwrczmzmypc.supabase.co/storage/v1/object/public/releases/";

  /* ── downloads: the links in the page always work, and move to the newest version by themselves ── */
  const aim = (os, version, file, bytes) => all(`[data-os=${os}]`).forEach((a) => {
    a.href = `${FILES}${file}?download=${file}`;
    $("[data-info]", a).textContent = version + (bytes ? `, ${(bytes / 1048576).toFixed(1)} MB` : "");
  });
  const look = async (file) => {
    const r = await fetch(FILES + file, { method: "HEAD" });
    return r.ok ? Number(r.headers.get("content-length")) || 0 : null;
  };
  (async () => {
    const { version } = await (await fetch(`${FILES}latest.json?t=${Date.now()}`)).json();
    if (!/^\d+\.\d+\.\d+$/.test(version)) return;
    // each system on its own: a Mac build may come later than the Windows one
    for (const [os, file] of [["win", `BEATEE_${version}_x64-setup.exe`], ["mac", `BEATEE_${version}_universal.dmg`]])
      look(file).then((size) => size !== null && aim(os, version, file, size)).catch(() => {});
  })().catch(() => {});

  const ua = navigator.userAgent;
  const phone = /Android|iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const mine = phone ? null : /Mac/.test(ua) ? "mac" : /Windows/.test(ua) ? "win" : null;
  if (mine) all(`[data-os=${mine}]`).forEach((a) => a.classList.add("mine"));
  if (phone) {
    const hint = $("#hint"), b = document.createElement("button");
    b.id = "copy"; b.textContent = "Copy the link";
    hint.replaceChildren("BEATEE runs on a computer. ", b, " and open it there.");
    b.onclick = () => navigator.clipboard.writeText(location.href.split("#")[0]).then(() => (b.textContent = "Copied"), () => (b.textContent = "Copy it from the address bar"));
  }

  // "Here’s what to press" opens the answer it leads to
  $('[href="#first-open"]').addEventListener("click", () => ($("#first-open").open = true));

  /* ── everything that moves shares one clock ── */
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  // Weights of n layers that flow to the chosen one. They always add up to one and keep their speed, so a new click in the middle never jumps or blinks
  const flow = (n, pace) => {
    const w = Array.from({ length: n }, (_, i) => +!i), v = w.map(() => 0);
    let to = 0;
    return {
      w,
      aim: (i) => (to = i),
      step(dt) {
        const e = Math.exp(-pace * dt);
        let moving = false;
        for (let i = 0; i < n; i++) {
          const goal = +(i === to), d = w[i] - goal, k = (v[i] + pace * d) * dt;
          w[i] = goal + (d + k) * e; v[i] = (v[i] - pace * k) * e;
          if (calm.matches || (Math.abs(w[i] - goal) < 0.002 && Math.abs(v[i]) < 0.02)) { w[i] = goal; v[i] = 0; } else moving = true;
        }
        return moving;
      },
    };
  };
  const clock = [];
  let opened;
  const opening = new Promise((r) => (opened = r)); // pictures are prepared after the opening, so nothing disturbs it

  // Pictures on top of each other in one canvas: ready in the size of the screen, a click only mixes them
  const mixer = (box, pace) => {
    const pics = all("img", box), c = document.createElement("canvas"), g = c.getContext("2d", { alpha: false }), f = flow(pics.length, pace);
    let maps = [], want = 0, run = 0, moving = false, near = false;
    c.setAttribute("aria-hidden", "true");
    const paint = () => {
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "lighter";
      f.w.forEach((w, i) => { if (maps[i] && w > 0.001) { g.globalAlpha = Math.min(1, w); g.drawImage(maps[i], 0, 0, c.width, c.height); } });
    };
    const load = async () => {
      const mine = ++run, dpr = devicePixelRatio || 1, W = Math.min(+pics[0].getAttribute("width"), Math.round(box.clientWidth * dpr)), H = Math.round(W * box.clientHeight / box.clientWidth), next = [];
      if (!W || !H) return;
      for (const i of [want, ...pics.keys()].filter((x, k, l) => l.indexOf(x) === k)) {
        const p = pics[i];
        p.loading = "eager";
        try {
          await p.decode();
          next[i] = await createImageBitmap(p, { resizeWidth: W, resizeHeight: H, resizeQuality: "high" }).catch(() => createImageBitmap(p));
        } catch { continue; }
        if (mine !== run) return;
        if (i === want || c.isConnected) {
          if (maps !== next) { if (!next[want]) continue; maps = next; c.width = W; c.height = H; }
          g.globalCompositeOperation = "source-over"; g.globalAlpha = 0.01; g.drawImage(next[i], 0, 0, W, H); // hands it to the graphics card ahead of time
          if (!c.isConnected) { f.aim(want); f.step(9); box.append(c); }
          if (i === want) { f.aim(want); moving = true; }
          paint();
        }
      }
    };
    clock.push((dt) => { if (!moving) return false; moving = f.step(dt); paint(); return moving; });
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { o.disconnect(); opening.then(() => { near = true; load(); }); } }, { rootMargin: "900px" }).observe(box);
    let timer = 0, size = box.clientWidth;
    new ResizeObserver(() => { if (box.clientWidth === size) return; size = box.clientWidth; clearTimeout(timer); timer = setTimeout(() => near && load(), 160); }).observe(box);
    return (n) => {
      want = n;
      pics.forEach((p, i) => p.classList.toggle("on", i === n));
      if (maps[n]) { f.aim(n); moving = true; } // on a slow connection the old picture stays until the new one is here
    };
  };
  // what you press and what it changes are on the screen together
  const reveal = (el) => {
    const r = el.getBoundingClientRect(), top = 84, room = innerHeight - top;
    if (r.top >= top - 4 && r.bottom <= innerHeight + 2) return;
    scrollBy({ top: r.top - top - Math.max(0, (room - r.height) / 2), behavior: calm.matches ? "auto" : "smooth" });
  };

  /* ── tabs over the picture of the app ── */
  /* films of the app: only what is on the screen plays; the button or a press on the film stops it */
  const stops = new Map(), seen = new Map();
  const run = (box) => {
    const on = $("video.on", box) ?? $("video", box), go = seen.get(box) && !stops.get(box) && !document.hidden;
    all("video", box).forEach((v) => {
      if (v === on && go) v.play().catch((e) => e.name === "NotAllowedError" && (stops.set(box, true), run(box))); // a phone that saves power waits for a press
      else v.pause();
    });
    $(".hold", box).toggleAttribute("data-off", !!stops.get(box));
    $(".hold", box).setAttribute("aria-label", stops.get(box) ? "Play the video" : "Pause the video");
  };
  const films = [$("#screen"), ...all(".film")];
  films.forEach((box) => {
    const b = document.createElement("button");
    b.className = "hold";
    b.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4h4.4v16H6zM13.6 4H18v16h-4.4z"/><path fill="currentColor" d="M7 3.5 20 12 7 20.5z"/></svg>';
    box.append(b);
    stops.set(box, calm.matches);
    const flip = () => { stops.set(box, !stops.get(box)); run(box); };
    b.onclick = flip;
    all("video", box).forEach((v) => (v.onclick = flip));
    run(box);
  });
  opening.then(() => {
    const near = new IntersectionObserver((list, o) => list.forEach((e) => {
      if (!e.isIntersecting) return;
      o.unobserve(e.target);
      all("video[data-poster]", e.target).forEach((v) => (v.poster = v.dataset.poster));
      if (!calm.matches) ($("video.on", e.target) ?? $("video", e.target)).preload = "auto";
    }), { rootMargin: "700px" });
    const watch = new IntersectionObserver((list) => list.forEach((e) => { seen.set(e.target, e.isIntersecting); run(e.target); }), { threshold: 0.3 });
    films.forEach((box) => { near.observe(box); watch.observe(box); });
  });
  document.addEventListener("visibilitychange", () => films.forEach(run));

  const tabs = all("[role=tab]"), reels = all("#screen video");
  // once the first film plays, the others get ready, so a tab answers at once
  reels[0].addEventListener("playing", () => navigator.connection?.saveData || reels.forEach((v) => (v.preload = "auto")), { once: true });
  const shot = (n) => {
    if (reels[n].classList.contains("on")) return;
    if (reels[n].readyState) reels[n].currentTime = 0;
    reels.forEach((v, i) => v.classList.toggle("on", i === n));
    stops.set($("#screen"), false); // whoever picks a tab wants to see it move
    run($("#screen"));
  };
  const show = (n, focus) => {
    $(".tabs").style.setProperty("--i", n);
    tabs.forEach((t, i) => { t.setAttribute("aria-selected", i === n); t.tabIndex = i === n ? 0 : -1; });
    shot(n);
    $("#screen").setAttribute("aria-labelledby", tabs[n].id);
    if (focus) tabs[n].focus({ preventScroll: true });
    reveal($(".app"));
  };
  tabs.forEach((t, i) => {
    t.onclick = () => show(i);
    t.onkeydown = (e) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); show((i + d + tabs.length) % tabs.length, true); }
    };
  });

  /* ── social networks: put a link between the quotes and the icon turns into a button ── */
  const SOCIAL = [["yt", "YouTube", ""], ["ig", "Instagram", ""], ["tt", "TikTok", ""]];
  all("[data-social]").forEach((box) => (box.innerHTML = SOCIAL.map(([id, name, url]) => {
    const icon = `<svg width="21" height="21" aria-hidden="true"><use href="#${id}"/></svg>`;
    return url ? `<a href="${url}" target="_blank" rel="noopener" aria-label="BEATEE on ${name}">${icon}</a>` : `<span role="img" aria-label="${name}, coming soon" title="${name}: coming soon">${icon}</span>`;
  }).join("")));

  /* ── colours: the picture, the background and the buttons change on the same clock ── */
  const dots = all(".dots button"), paintTo = mixer($("#paint"), 7.5), mix = flow(dots.length, 5.5), tinted = all(".logo svg:first-child, .drop, .get.mine, .about > svg, .social a");
  let turn = 0, mixing = false, wave = null;
  dots.forEach((b, n) => (b.onclick = () => {
    const r = b.getBoundingClientRect();
    reveal($(".paint"));
    if (turn === n) return;
    turn = n;
    dots.forEach((d) => d.setAttribute("aria-pressed", d === b));
    b.parentElement.style.setProperty("--i", n);
    tinted.forEach((e) => e.style.setProperty("--a", b.style.getPropertyValue("--c")));
    paintTo(n); mix.aim(n); mixing = true;
    if (!calm.matches) wave = { x: r.left + r.width / 2, y: r.top + r.height / 2, t: 0 };
  }));

  /* ── covers turn over like in the player of the app ── */
  const tiles = all(".covers img");
  let spare = [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 15, 16], tile = 0, turning = false;
  new IntersectionObserver(([e]) => (turning = e.isIntersecting), { threshold: 0.3 }).observe($(".covers"));
  if (!calm.matches) setInterval(async () => {
    if (!turning || document.hidden) return;
    const img = tiles[[0, 4, 2, 3, 1, 5][tile++ % 6]], next = new Image(), n = spare.shift();
    next.src = `covers/${n}.webp`;
    try { await next.decode(); } catch { return; }
    spare.push(+img.src.match(/(\d+)\.webp/)[1]);
    await img.animate({ transform: ["perspective(700px) rotateY(0)", "perspective(700px) rotateY(90deg)"] }, { duration: 260, easing: "cubic-bezier(.4,0,1,.6)" }).finished;
    img.src = next.src;
    img.animate({ transform: ["perspective(700px) rotateY(-90deg)", "perspective(700px) rotateY(0)"] }, { duration: 420, easing: "cubic-bezier(.32,.72,0,1)" });
  }, 1700);

  /* ── DAWs ── */
  $("#daws").innerHTML = [["fl.png", "FL Studio"], ["ableton.svg", "Ableton Live"], ["logic.png", "Logic Pro"], ["protools.svg", "Pro Tools"], ["cubase.svg", "Cubase"], ["s1.png", "Studio One"], ["bitwig.svg", "Bitwig Studio"], ["reaper.svg", "REAPER"], ["reason.svg", "Reason"], ["garageband.png", "GarageBand"], ["cakewalk.svg", "Cakewalk"], ["waveform.png", "Waveform"]]
    .map(([f, n]) => `<li><img src="daws/${f}" alt="" width="72" height="54">${n}</li>`).join("");

  /* ── glass: the edge bends what is behind it (the same trick as in the app; only Chromium can, elsewhere the blur stays) ── */
  const mapFor = (w, h, radius, bezel) => {
    const k = 0.5, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d"), img = g.createImageData(W, H), r = Math.min(radius, w / 2, h / 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x / k - w / 2, py = y / k - h / 2, qx = Math.abs(px) - (w / 2 - r), qy = Math.abs(py) - (h / 2 - r);
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy), inside = r - len - Math.min(Math.max(qx, qy), 0);
      const nx = len ? (ox / len) * Math.sign(px) : qx > qy ? Math.sign(px) : 0, ny = len ? (oy / len) * Math.sign(py) : qx > qy ? 0 : Math.sign(py);
      const s = Math.max(0, 1 - Math.max(0, inside) / bezel) ** 2.4;
      img.data.set([128 - nx * s * 127, 128 - ny * s * 127, 128, 255], (y * W + x) * 4);
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  };
  if (/Chrom(e|ium)|Edg\//.test(ua)) all("header").forEach((el, n) => {
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", 0); svg.setAttribute("height", 0); svg.style.position = "absolute"; svg.setAttribute("aria-hidden", "true");
    document.body.append(svg);
    let last = "", timer = 0;
    const build = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h || `${w}x${h}` === last) return;
      last = `${w}x${h}`;
      const map = mapFor(w, h, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20, Math.min(26, h * 0.42));
      // red, green and blue bend a little differently, like in real glass
      const ray = (scale, keep, out) => `<feDisplacementMap in="b" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${keep}" result="${out}"/>`;
      svg.innerHTML = `<filter id="bend${n}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/><feImage href="${map}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/>${ray(74, "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0", "r")}${ray(84, "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0", "g")}${ray(94, "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0", "u")}<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="u" mode="screen"/></filter>`;
      el.style.setProperty("backdrop-filter", `url(#bend${n}) saturate(1.7) brightness(1.1)`);
    };
    build();
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(build, 90); }).observe(el);
  });
  // a light follows the pointer over the glass
  all(".bend, .dots, .about, details").forEach((el) => {
    el.addEventListener("pointermove", (e) => { const r = el.getBoundingClientRect(); el.style.setProperty("--gx", `${e.clientX - r.left}px`); el.style.setProperty("--gy", `${e.clientY - r.top}px`); el.style.setProperty("--lit", 1); }, { passive: true });
    el.addEventListener("pointerleave", () => el.style.setProperty("--lit", 0));
  });

  /* ── the colours behind drift slowly and lean towards the pointer, like in the app.
     They are so soft that a picture of about 160 points is enough; the graphics card stretches it over the window ── */
  const back = $("#back"), sky = back.getContext("2d", { alpha: false }), CELL = 12;
  // colours are mixed the way the eye sees them (OKLab), so nothing turns grey or dark on the way
  const toLab = ([r, g, b]) => {
    [r, g, b] = [r, g, b].map((x) => ((x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  };
  const toRgb = ([L, a, b]) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
      .map((x) => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))));
  };
  const palettes = dots.map((d) => {
    const lab = toLab(d.style.getPropertyValue("--c").trim().split(/\s+/).map(Number)), hue = Math.atan2(lab[2], lab[1]);
    const at = (L, C, turned) => [L, C * Math.cos(hue + turned), C * Math.sin(hue + turned)];
    return [lab, at(0.54, 0.135, -Math.PI / 4), at(0.49, 0.175, Math.PI / 4)];
  });
  const STRONG = [[0.72, 0.28, 0.45], [0.62, 0.22, 0.48], [0.5, 0.18, 0.5]], DEPTH = [9, -8, 10];
  let w = 0, h = 0, tx = 0, ty = 0, x = 0, y = 0, last = 0, drawn = 0, t = 0, front = 1, opening_ = null; // front: how far the first wave of colour has got
  const glow = (cx, cy, r, stops) => {
    const g = sky.createRadialGradient(cx, cy, 0, cx, cy, r);
    stops.forEach(([at, c, a]) => g.addColorStop(at, `rgb(${c[0]} ${c[1]} ${c[2]} / ${a})`));
    sky.fillStyle = g; sky.fillRect(0, 0, back.width, back.height);
  };
  const draw = () => {
    const sx = back.width / w, big = Math.max(w, h) * sx / 100, vw = back.width / 100, vh = back.height / 100;
    const mid = [[11 * big, 5 * big], [back.width - 7 * big, 47 * big], [37 * big, back.height + 11 * big]];
    sky.fillStyle = "#06070c"; sky.fillRect(0, 0, back.width, back.height);
    const tone = [0, 1, 2].map((i) => toRgb([0, 1, 2].map((k) => palettes.reduce((sum, p, n) => sum + p[i][k] * mix.w[n], 0))));
    tone.forEach((c, i) => {
      const [a, b, at] = STRONG[i];
      glow(mid[i][0] + (Math.sin(t * 0.16 + i * 2.1) * 7 + x * DEPTH[i]) * vw, mid[i][1] + (Math.cos(t * 0.13 + i * 1.7) * 7 + y * DEPTH[i]) * vh, 45 * big, [[0, c, a], [at, c, b], [1, c, 0]]);
    });
    const p = wave ? 1 - (1 - wave.t) ** 3 : 0;
    if (front < 1) { // before the first wave it is dark, the colour comes with it
      const g = sky.createRadialGradient(back.width / 2, innerHeight / 2 * sx, 0, back.width / 2, innerHeight / 2 * sx, Math.max(0.01, 112 * p * big)), dark = 1 - p ** 5;
      g.addColorStop(0, "rgb(6 7 12 / 0)"); g.addColorStop(0.5, "rgb(6 7 12 / 0)"); g.addColorStop(1, `rgb(6 7 12 / ${dark})`);
      sky.fillStyle = wave ? g : "#06070c"; sky.fillRect(0, 0, back.width, back.height);
    }
    if (wave) { // a soft light runs out of the pressed colour
      const a = 0.34 * (wave.strong ?? 1) * Math.sin(Math.PI * Math.min(1, wave.t * 1.15)) * (1 - wave.t);
      glow(wave.x * sx, wave.y * sx, (6 + 95 * p) * big, [[0, tone[0], 0], [0.45, tone[0], a * 0.35], [0.75, tone[0], a], [1, tone[0], 0]]);
    }
  };
  const fit = () => { w = back.clientWidth; h = back.clientHeight; back.width = Math.ceil(w / CELL); back.height = Math.ceil(h / CELL); draw(); };
  new ResizeObserver(fit).observe(back);
  if (matchMedia("(pointer: fine)").matches) addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = Math.min(50, now - last) / 1000;
    last = now;
    clock.forEach((step) => step(dt));
    opening_?.(dt);
    if (wave && (wave.t += dt / 1.1) >= 1) { wave = null; front = 1; }
    if (calm.matches) { if (mixing) { mixing = mix.step(dt); draw(); } return; }
    t += dt;
    const k = 1 - Math.exp(-dt * 1.6), busy = opening_ || mixing || wave || Math.abs(tx - x) + Math.abs(ty - y) > 0.004;
    x += (tx - x) * k; y += (ty - y) * k;
    if (mixing) mixing = mix.step(dt);
    if (!busy && now - drawn < 30) return; // the slow drift alone needs only half of the frames
    drawn = now; draw();
  };
  /* ── the opening: the logo flies in and touches the background, the wave of the colour buttons runs out of it and leaves the page behind ── */
  const page = document.documentElement, opener = $("#opener");
  if (page.classList.contains("intro") && !calm.matches) {
    window.beateeOpens = true;
    const quick = ["pointerdown", "wheel", "touchmove", "keydown", "scroll"];
    let steady = 0, waited = 0, left = false, timer = 0;
    front = 0; mix.w.fill(0); mix.w[4] = 1; // pink turns into violet on the way
    const leave = () => {
      if (left) return;
      left = true; clearTimeout(timer);
      quick.forEach((k) => removeEventListener(k, leave));
      if (!wave) front = 1;
      mixing = true; opening_ = null;
      page.classList.replace("intro", "enter");
      const o = getComputedStyle(opener).opacity;
      opener.getAnimations().forEach((a) => a.cancel());
      opener.animate([{ opacity: o, transform: "none" }, { opacity: 0, transform: "scale(1.12)" }], { duration: 240, easing: "ease-out" });
      setTimeout(() => { page.classList.remove("intro", "enter"); opened(); }, 1450);
    };
    const touch = () => {
      if (left) return;
      wave = { x: w / 2, y: innerHeight / 2, t: 0, strong: 1.9 }; mixing = true;
      opener.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 1, transform: "scale(.9)", offset: 0.28, easing: "cubic-bezier(.3, 0, .2, 1)" }, { opacity: 1, transform: "scale(1)" }], { duration: 480, easing: "ease-out", fill: "forwards" });
      timer = setTimeout(leave, 520);
    };
    quick.forEach((k) => addEventListener(k, leave, { passive: true }));
    opening_ = (dt) => { // it starts when the browser has finished loading and the frames come regularly
      steady = dt < 0.022 ? steady + 1 : 0; waited += dt;
      if (steady < 5 && waited < 0.9) return;
      opening_ = null;
      opener.animate([{ opacity: 0, transform: "scale(3.4)" }, { opacity: 1, offset: 0.55 }, { opacity: 1, transform: "scale(1)" }], { duration: 560, easing: "cubic-bezier(.5, 0, .85, .6)", fill: "forwards" }).onfinish = touch;
    };
  } else opened();

  if (w === 0) fit();
  requestAnimationFrame(tick);
}
