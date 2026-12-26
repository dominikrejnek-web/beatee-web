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

  /* ── tabs over the picture of the app ── */
  const tabs = all("[role=tab]"), shots = all("#screen img");
  const show = (n, focus) => {
    $(".tabs").style.setProperty("--i", n);
    tabs.forEach((t, i) => { t.setAttribute("aria-selected", i === n); t.tabIndex = i === n ? 0 : -1; });
    shots.forEach((s, i) => { if (i === n) s.loading = "eager"; s.classList.toggle("on", i === n); });
    $("#screen").setAttribute("aria-labelledby", tabs[n].id);
    if (focus) tabs[n].focus();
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

  /* ── colours: pictures and backgrounds of all five wait on top of each other, a click only fades between them.
     Nothing is painted again, so it stays smooth and the next click can come at any moment ── */
  const root = document.documentElement, dots = all(".dots button"), pics = all("#paint img"), burst = $("#burst"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  let boost = 0, turn = 0;
  dots.forEach((b, n) => (b.onclick = () => {
    if (turn === n) return;
    turn = n; boost = 1;
    dots.forEach((d) => d.setAttribute("aria-pressed", d === b));
    b.parentElement.style.setProperty("--i", n);
    root.style.setProperty("--a", b.style.getPropertyValue("--c"));
    all("#back > i").forEach((i) => [...i.children].forEach((l, k) => l.classList.toggle("on", k === n)));
    const show = () => turn === n && pics.forEach((p, k) => p.classList.toggle("on", k === n));
    pics[n].complete ? show() : pics[n].addEventListener("load", show, { once: true }); // on a slow connection the old picture stays until the new one is here
    if (calm.matches) return;
    const r = b.getBoundingClientRect(), at = `translate(${r.left + r.width / 2}px, ${r.top + r.height / 2}px)`;
    burst.getAnimations().forEach((a) => a.cancel());
    burst.animate([{ transform: `${at} scale(.1)`, opacity: 1 }, { transform: `${at} scale(3.4)`, opacity: 0 }], { duration: 900, easing: "cubic-bezier(.2, .6, .3, 1)" });
  }));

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

  /* ── the colours behind drift slowly and lean towards the pointer, like in the app ── */
  const blobs = all("#back > i");
  let tx = 0, ty = 0, x = 0, y = 0, last = 0, t = 0;
  addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  const tick = (now) => {
    if (!calm.matches) requestAnimationFrame(tick);
    const dt = Math.min(64, now - last) / 1000;
    last = now; boost *= Math.exp(-dt * 1.1); t += dt * (1 + boost * 9); // a new colour stirs them up for a moment
    const k = 1 - Math.exp(-dt * 1.6);
    x += (tx - x) * k; y += (ty - y) * k;
    blobs.forEach((b, i) => {
      const depth = [9, -8, 10][i];
      b.style.transform = `translate3d(${(Math.sin(t * 0.16 + i * 2.1) * 7 + x * depth).toFixed(2)}vw, ${(Math.cos(t * 0.13 + i * 1.7) * 7 + y * depth).toFixed(2)}vh, 0)`;
    });
  };
  requestAnimationFrame(tick);
}
