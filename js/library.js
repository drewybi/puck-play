(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  if (!window.PP) return;

  const hero = $("#heroRink");
  if (hero) {
    const play = PP.findPlay("umbrella-131");
    const v = new PP.PlayView(hero, play, {
      loop: true,
      onframe: (i, u, done) => {
        const lab = $("#heroStep");
        if (!lab) return;
        const f = play.frames[i];
        lab.textContent = done || !f ? "Shot. Run it again." : "Step " + (i + 1) + ": " + f.note;
      }
    });
    if (!PP.reduceMotion()) setTimeout(() => v.play(), 500);
  }

  document.querySelectorAll("svg[data-preview]").forEach((svg) => {
    const p = PP.findPlay(svg.dataset.preview);
    if (!p) return;
    const v = new PP.PlayView(svg, p, { logo: true });
    svg._view = v;
    const card = svg.closest("[data-hover]");
    if (!card || PP.reduceMotion()) return;
    card.addEventListener("mouseenter", () => { if (!v.playing) v.play(); });
    card.addEventListener("mouseleave", () => { v.pause(); v.stepTo(0); });
  });

  const grid = $("#libGrid");
  if (!grid) return;
  let filter = "all";
  let q = "";

  function catalog() {
    const mine = PP.myPlays().map((p) => Object.assign({
      category: p.category || "custom",
      zone: p.zone || "oz",
      level: p.level || "Custom",
      tags: p.tags || [],
      summary: p.summary || ((p.frames && p.frames[0] && p.frames[0].note) || "Saved on this browser."),
      points: p.points || [],
      custom: true
    }, p));
    return PP.PLAYS.concat(mine);
  }
  function find(id) { return catalog().find((p) => p.id === id); }

  function card(p) {
    const cat = PP.CATS[p.category] || "Play";
    const zone = PP.ZONES[p.zone] || "Rink";
    const href = p.custom ? "play-creator.html?mine=" + encodeURIComponent(p.id) : "play-creator.html?play=" + encodeURIComponent(p.id);
    return '<article class="card play-card" data-id="' + PP.esc(p.id) + '"><div class="thumb" data-open="' + PP.esc(p.id) + '"><svg data-thumb="' + PP.esc(p.id) + '" aria-label="' + PP.esc(p.name) + ' diagram"></svg><span class="playbtn" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z" fill="#fff"/></svg></span></div><div class="body"><div class="meta"><span class="tag ' + PP.esc(p.category) + '">' + PP.esc(cat) + '</span><span class="tag">' + PP.esc(zone) + '</span><span class="tag">' + PP.esc(p.level || "") + '</span></div><h3>' + PP.esc(p.name) + "</h3><p>" + PP.esc(p.summary) + '</p><div class="acts"><button class="btn btn-red btn-sm" data-open="' + PP.esc(p.id) + '">Watch</button><a class="btn btn-line btn-sm" href="' + href + '">Customise</a></div></div></article>';
  }

  let thumbs = [];
  function stopThumbs() { thumbs.forEach((v) => v.stop()); thumbs = []; }
  function render() {
    stopThumbs();
    const query = q.trim().toLowerCase();
    const list = catalog().filter((p) => {
      if (filter === "mine") return !!p.custom;
      if (filter !== "all" && p.category !== filter) return false;
      if (!query) return true;
      const blob = (p.name + " " + (p.tags || []).join(" ") + " " + (p.summary || "") + " " + (p.level || "")).toLowerCase();
      return blob.includes(query);
    });
    const count = $("#libCount");
    if (count) count.textContent = list.length + " play" + (list.length === 1 ? "" : "s");
    grid.innerHTML = list.map(card).join("") || '<p class="hint">No plays match that search.</p>';
    grid.querySelectorAll("svg[data-thumb]").forEach((svg) => {
      const p = find(svg.dataset.thumb);
      if (!p) return;
      const v = new PP.PlayView(svg, p);
      thumbs.push(v);
      if (PP.reduceMotion()) return;
      const cardEl = svg.closest(".play-card");
      cardEl.addEventListener("mouseenter", () => { if (!v.playing) v.play(); });
      cardEl.addEventListener("mouseleave", () => { v.pause(); v.stepTo(0); });
    });
  }

  document.querySelectorAll(".chip[data-f]").forEach((c) => {
    c.onclick = () => {
      filter = c.dataset.f;
      document.querySelectorAll(".chip[data-f]").forEach((x) => x.classList.toggle("on", x === c));
      render();
    };
  });
  const search = $("#libSearch");
  if (search) search.addEventListener("input", (e) => { q = e.target.value; render(); });

  const modal = $("#playModal");
  let mv = null;
  function open(id) {
    const p = find(id);
    if (!p || !modal) return;
    stopThumbs();
    $("#mTitle").textContent = p.name;
    $("#mMeta").innerHTML = '<span class="tag ' + PP.esc(p.category) + '">' + PP.esc(PP.CATS[p.category] || "Play") + "</span> " +
      '<span class="tag">' + PP.esc(PP.ZONES[p.zone] || "") + "</span> " +
      '<span class="tag">' + PP.esc(p.level || "") + "</span>";
    $("#mSummary").textContent = p.summary || "";
    $("#mSteps").innerHTML = (p.frames || []).map((f, i) => '<li data-i="' + i + '" data-n="' + (i + 1) + '">' + PP.esc(f.note) + "</li>").join("");
    $("#mPoints").innerHTML = (p.points || []).map((x) => "<li>" + PP.esc(x) + "</li>").join("");
    const href = p.custom ? "play-creator.html?mine=" + encodeURIComponent(p.id) : "play-creator.html?play=" + encodeURIComponent(p.id);
    $("#mOpen").href = href;
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    if (mv) mv.stop();
    mv = new PP.PlayView($("#mRink"), p, {
      loop: true,
      onframe: (i, u, done) => {
        document.querySelectorAll("#mSteps li").forEach((li) => li.classList.toggle("cur", +li.dataset.i === i && !done));
        const lab = $("#mStep");
        if (lab) lab.textContent = done ? "Done" : "Step " + (i + 1) + " / " + p.frames.length;
        const scrub = $("#mScrub");
        if (scrub && document.activeElement !== scrub) {
          const n = p.frames.length;
          scrub.value = String(Math.round(((done ? n : i + u) / Math.max(1, n)) * 1000));
        }
        const b = $("#mPlay");
        if (b) b.textContent = mv && mv.playing ? "Pause" : "Play";
      }
    });
    mv.onend = () => { const b = $("#mPlay"); if (b) b.textContent = "Play"; };
    if (!PP.reduceMotion()) setTimeout(() => { if (mv) mv.play(); }, 280);
    history.replaceState(null, "", "#" + id);
  }
  function close() {
    if (!modal) return;
    modal.classList.remove("open");
    document.body.style.overflow = "";
    if (mv) { mv.stop(); mv = null; }
    history.replaceState(null, "", location.pathname);
    render();
  }
  grid.addEventListener("click", (e) => {
    const o = e.target.closest("[data-open]");
    if (o) open(o.dataset.open);
  });
  if ($("#mClose")) $("#mClose").onclick = close;
  if (modal) modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && modal.classList.contains("open")) close();
    if (!modal || !modal.classList.contains("open") || !mv) return;
    if (e.key === " " && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $("#mPlay").click(); }
  });
  if ($("#mPlay")) $("#mPlay").onclick = () => {
    if (!mv) return;
    mv.loop = true;
    if (mv.playing) mv.pause();
    else {
      if (mv.t >= mv.play.frames.length) mv.renderAt(0);
      mv.play();
    }
    $("#mPlay").textContent = mv.playing ? "Pause" : "Play";
  };
  if ($("#mPrev")) $("#mPrev").onclick = () => mv && mv.stepBack();
  if ($("#mNext")) $("#mNext").onclick = () => mv && mv.stepForward();
  if ($("#mLoop")) $("#mLoop").onclick = () => {
    if (!mv) return;
    mv.loop = !mv.loop;
    $("#mLoop").classList.toggle("on", mv.loop);
  };
  if ($("#mSpeed")) $("#mSpeed").addEventListener("input", (e) => { if (mv) mv.setSpeed(+e.target.value || 1); });
  if ($("#mScrub")) $("#mScrub").addEventListener("input", (e) => {
    if (!mv) return;
    mv.pause();
    const n = mv.play.frames.length;
    mv.renderAt((+e.target.value / 1000) * n);
    $("#mPlay").textContent = "Play";
  });
  if ($("#mPng")) $("#mPng").onclick = () => {
    if (!mv) return;
    const id = (location.hash || "").slice(1);
    const p = find(id) || { name: "play", id: "play" };
    PP.exportPNG($("#mRink"), PP.slug(p.name) + ".png", p.name);
  };

  window.addEventListener("pp:synced", render);
  render();
  if (location.hash && find(location.hash.slice(1))) open(location.hash.slice(1));
})();
