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

  /* ── colours: the page and the picture change together ── */
  const paint = $("#paint");
  let wanted = "library";
  all(".dots button").forEach((b, _, dots) => (b.onclick = () => {
    document.documentElement.style.setProperty("--a", b.style.getPropertyValue("--c"));
    dots.forEach((d) => d.setAttribute("aria-pressed", d === b));
    const pic = (wanted = b.dataset.pic);
    let img = $(`[src="img/${pic}.webp"]`, paint);
    if (!img) { img = new Image(2000, 1250); img.alt = "BEATEE in the chosen color"; img.src = `img/${pic}.webp`; paint.append(img); }
    img.decode().catch(() => {}).then(() => { if (wanted === pic) all("img", paint).forEach((i) => i.classList.toggle("on", i === img)); });
  }));

  /* ── DAWs ── */
  $("#daws").innerHTML = [["fl.png", "FL Studio"], ["ableton.svg", "Ableton Live"], ["logic.png", "Logic Pro"], ["protools.svg", "Pro Tools"], ["cubase.svg", "Cubase"], ["s1.png", "Studio One"], ["bitwig.svg", "Bitwig Studio"], ["reaper.svg", "REAPER"], ["reason.svg", "Reason"], ["garageband.png", "GarageBand"], ["cakewalk.svg", "Cakewalk"], ["waveform.png", "Waveform"]]
    .map(([f, n]) => `<li><img src="daws/${f}" alt="" width="72" height="54">${n}</li>`).join("");

  /* ── the colours behind drift slowly and lean towards the pointer, like in the app ── */
  const blobs = all("#back i"), still = matchMedia("(prefers-reduced-motion: reduce)");
  let tx = 0, ty = 0, x = 0, y = 0, last = 0, t = 0;
  addEventListener("pointermove", (e) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  const tick = (now) => {
    if (!still.matches) requestAnimationFrame(tick);
    const dt = Math.min(64, now - last) / 1000;
    last = now; t += dt;
    const k = 1 - Math.exp(-dt * 1.6);
    x += (tx - x) * k; y += (ty - y) * k;
    blobs.forEach((b, i) => {
      const depth = [9, -8, 10][i];
      b.style.transform = `translate3d(${(Math.sin(t * 0.16 + i * 2.1) * 7 + x * depth).toFixed(2)}vw, ${(Math.cos(t * 0.13 + i * 1.7) * 7 + y * depth).toFixed(2)}vh, 0)`;
    });
  };
  requestAnimationFrame(tick);
}
