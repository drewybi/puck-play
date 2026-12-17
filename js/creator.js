(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const svg = $("#rink");
  if (!svg || !window.PP) return;
  const OURS = ["LW", "C", "RW", "LD", "RD", "G"];
  const THEIRS = ["X1", "X2", "X3", "X4", "X5", "XG"];

  const blank = () => ({
    name: "Untitled play",
    zone: "oz",
    category: "custom",
    level: "Custom",
    tags: [],
    summary: "",
    points: [],
    players: [],
    puck: null,
    props: [],
    frames: [{ note: "", moves: [], puckPlay: null }]
  });

  let play = blank();
  let cur = 0;
  let tool = "move";
  let undo = [];
  let view = null;
  let ctx = null;
  let drag = null;
  let loopOn = false;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function snap() {
    undo.push(JSON.stringify({ play, cur }));
    if (undo.length > 80) undo.shift();
  }
  function H() { return play.zone === "full" ? 200 : 100; }
  function states() { return PP.statesOf(play); }
  function nextId(team) {
    const list = team === "X" ? THEIRS : OURS;
    return list.find((id) => !play.players.some((p) => p.id === id)) || null;
  }
  function refreshAdd() {
    const o = nextId("O");
    const x = nextId("X");
    const ul = $("#usLabel");
    const tl = $("#themLabel");
    if (ul) ul.textContent = o || "Full";
    if (tl) tl.textContent = x || "Full";
  }
  function pt(e) {
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return [42, 40];
    const q = p.matrixTransform(ctm.inverse());
    return [
      Math.max(1, Math.min(84, q.x)),
      Math.max(1, Math.min(H() - 1, q.y))
    ];
  }
  function hitPlayer(p, st) {
    let best = null;
    let bd = 4.4;
    play.players.forEach((pl) => {
      const q = st.pos[pl.id];
      if (!q) return;
      const d = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (d < bd) { bd = d; best = pl; }
    });
    return best;
  }
  function hitProp(p) {
    let best = null;
    let bd = 3.4;
    (play.props || []).forEach((pr) => {
      const d = Math.hypot(pr.x - p[0], pr.y - p[1]);
      if (d < bd) { bd = d; best = pr; }
    });
    return best;
  }

  function leavePreview(frame) {
    if (!view) return;
    const f = frame == null ? Math.min(play.frames.length - 1, Math.floor(view.t)) : frame;
    view.stop();
    view = null;
    ctx = null;
    cur = Math.max(0, f);
  }

  function render() {
    if (!ctx || ctx.H !== H() || ctx.mode !== (play.zone || "oz")) ctx = PP.drawRink(svg, play.zone || "oz");
    ctx.actions.innerHTML = "";
    ctx.props.innerHTML = "";
    ctx.players.innerHTML = "";
    ctx.overlay.innerHTML = "";
    if (ctx.goals) ctx.goals.innerHTML = "";
    const sts = states();
    const st = sts[Math.min(cur, sts.length - 1)];
    const f = play.frames[cur];
    (play.props || []).forEach((pr) => PP.drawProp(ctx, pr));
    if (cur > 0) {
      const pv = sts[cur - 1];
      play.players.forEach((p) => {
        const q = pv.pos[p.id];
        const r = st.pos[p.id];
        if (q && r && (q[0] !== r[0] || q[1] !== r[1])) {
          PP.el("circle", {
            cx: q[0], cy: q[1], r: 2.1, fill: "none",
            stroke: "rgba(22,24,28,.35)", "stroke-dasharray": "0.8 0.7", "stroke-width": 0.35
          }, ctx.actions);
        }
      });
    }
    (f.moves || []).forEach((m) => {
      if (st.pos[m.p]) PP.drawMove(ctx, m, st.pos[m.p], { handle: tool === "move" });
    });
    if (f.puckPlay && st.pos[f.puckPlay.from]) {
      const nx = sts[cur + 1] || st;
      let to = null;
      if (Array.isArray(f.puckPlay.to)) to = f.puckPlay.to;
      else to = (nx.pos[f.puckPlay.to] || st.pos[f.puckPlay.to]);
      if (to) PP.drawPuckPlay(ctx, f.puckPlay, st.pos[f.puckPlay.from], to, { handle: tool === "move" && Array.isArray(f.puckPlay.to) });
    }
    play.players.forEach((p) => {
      const q = st.pos[p.id];
      if (q) PP.drawPlayer(ctx, p, q[0], q[1]);
    });
    if (st.holder && st.pos[st.holder]) {
      const q = st.pos[st.holder];
      PP.drawPuck(ctx, q[0] + 1.7, q[1] - 1.55);
    } else if (st.loose) PP.drawPuck(ctx, st.loose[0], st.loose[1]);
    const lab = $("#stepLabel");
    if (lab) lab.textContent = "Step " + (cur + 1) + " / " + play.frames.length;
    const scrub = $("#scrub");
    if (scrub) scrub.value = String(Math.round((cur / Math.max(1, play.frames.length)) * 1000));
    const btn = $("#playBtn");
    if (btn) btn.textContent = "Play";
  }

  function renderSteps() {
    const ul = $("#steps");
    if (!ul) return;
    ul.innerHTML = "";
    play.frames.forEach((f, i) => {
      const li = document.createElement("li");
      if (i === cur) li.className = "cur";
      const acts = (f.moves || []).length + (f.puckPlay ? 1 : 0);
      const label = f.note ? PP.esc(f.note) : acts ? acts + " action" + (acts > 1 ? "s" : "") : "Empty step";
      li.innerHTML = '<span class="n">' + (i + 1) + '</span><span class="s">' + label + '</span><button class="iconbtn" title="Delete step" data-del="' + i + '">✕</button>';
      li.addEventListener("click", (e) => {
        if (e.target.dataset && e.target.dataset.del !== undefined) { delStep(+e.target.dataset.del); return; }
        leavePreview(i);
        cur = i;
        fullRender();
      });
      ul.appendChild(li);
    });
    const note = $("#stepNote");
    if (note && document.activeElement !== note) note.value = play.frames[cur].note || "";
    const name = $("#playName");
    if (name && document.activeElement !== name) name.value = play.name;
    const zone = $("#zoneType");
    if (zone) zone.value = play.zone || "oz";
    const cat = $("#playCat");
    if (cat) cat.value = play.category || "custom";
    refreshAdd();
  }
  function fullRender() { render(); renderSteps(); }

  function delStep(i) {
    leavePreview();
    snap();
    if (play.frames.length === 1) play.frames = [{ note: "", moves: [], puckPlay: null }];
    else play.frames.splice(i, 1);
    cur = Math.min(cur, play.frames.length - 1);
    fullRender();
  }
  function doUndo() {
    if (!undo.length) return PP.toast("Nothing to undo");
    leavePreview();
    const s = JSON.parse(undo.pop());
    play = s.play;
    cur = s.cur;
    ctx = null;
    fullRender();
  }

  const hints = {
    move: "Drag skaters to set the opening spots on step 1. On later steps, drag a red handle to change where a route ends.",
    us: "Tap the ice to drop the next skater: LW, C, RW, LD, RD, then G.",
    them: "Tap the ice to drop opposition: X1 through X5, then XG.",
    puck: "Tap a skater to give them the puck to start the play.",
    cone: "Tap to drop a cone. Use Erase to pick it up.",
    net: "Tap to drop a mini-net or screen marker.",
    skate: "Drag from a skater to where they skate. Solid line.",
    carry: "Drag from the puck carrier. Wavy line — they take the puck with them.",
    back: "Drag a backward skating route. Zigzag line.",
    screen: "Drag a skater to the net front. The bar is the screen.",
    pass: "Drag from the puck carrier to a teammate. Dashed line.",
    shot: "Drag from the puck carrier toward the net. Bold double line.",
    dump: "Drag from the puck carrier to a spot or a winger. Dotted rim.",
    erase: "Tap a skater, cone, net, or line to remove it."
  };
  function setTool(t) {
    tool = t;
    document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("on", b.dataset.tool === t));
    const h = $("#toolHint");
    if (h) h.textContent = hints[t] || "";
    if (!view) render();
  }
  document.querySelectorAll("[data-tool]").forEach((b) => b.addEventListener("click", () => {
    leavePreview(view ? Math.min(play.frames.length - 1, Math.floor(view.t)) : cur);
    if (view) fullRender();
    setTool(b.dataset.tool);
  }));

  let gEl = null;
  function ghost(d) {
    if (gEl) gEl.remove();
    gEl = null;
    if (!ctx) return;
    if (d.kind === "pass" || d.kind === "shot" || d.kind === "dump") {
      const pp = { kind: d.kind, from: d.pl.id, to: d.kind === "pass" ? d.to : d.to, via: d.kind === "dump" ? PP.dumpVia(d.from, d.to) : null };
      gEl = PP.drawPuckPlay(ctx, pp, d.from, d.to);
    } else gEl = PP.drawMove(ctx, { p: d.pl.id, to: d.to, type: d.kind }, d.from);
  }

  svg.addEventListener("pointerdown", (e) => {
    if (view) {
      leavePreview();
      fullRender();
      return;
    }
    const p = pt(e);
    const sts = states();
    const st = sts[cur];
    const f = play.frames[cur];
    const hit = hitPlayer(p, st);
    if (tool === "move") {
      const h = e.target.closest && e.target.closest(".handle");
      const ph = e.target.closest && e.target.closest(".phandle");
      if (h) { snap(); drag = { kind: "handle", pid: h.dataset.p }; }
      else if (ph) { snap(); drag = { kind: "phandle" }; }
      else if (hit) {
        if (cur === 0) { snap(); drag = { kind: "player", pl: hit }; }
        else if ((f.moves || []).some((m) => m.p === hit.id)) { snap(); drag = { kind: "handle", pid: hit.id }; }
        else PP.toast("On later steps, draw a skate, carry, or pass. Step 1 sets the opening spots.");
      }
    } else if (tool === "us" || tool === "them") {
      if (hit) return;
      const team = tool === "them" ? "X" : "O";
      const id = nextId(team);
      if (!id) return PP.toast(team === "O" ? "All six skaters are already on the ice" : "All six opposition markers are down");
      snap();
      play.players.push({ id, team, label: id, x: +p[0].toFixed(1), y: +p[1].toFixed(1) });
      if (!play.puck && team === "O") play.puck = id;
      fullRender();
    } else if (tool === "puck") {
      if (hit) { snap(); play.puck = hit.id; fullRender(); }
      else PP.toast("Tap a skater to give them the opening puck");
    } else if (tool === "cone" || tool === "net") {
      snap();
      play.props = play.props || [];
      play.props.push({ id: (tool === "net" ? "n" : "c") + Date.now(), type: tool === "net" ? "net" : "cone", x: +p[0].toFixed(1), y: +p[1].toFixed(1) });
      fullRender();
    } else if (["skate", "carry", "back", "screen", "pass", "shot", "dump"].includes(tool)) {
      if (!hit) return;
      const needsPuck = ["carry", "pass", "shot", "dump"].includes(tool);
      if (needsPuck && st.holder !== hit.id) return PP.toast("That route starts with the puck carrier");
      drag = { kind: tool, pl: hit, from: st.pos[hit.id].slice(), to: p.slice() };
      ghost(drag);
    } else if (tool === "erase") {
      const prop = hitProp(p);
      if (hit) {
        snap();
        play.players = play.players.filter((x) => x !== hit);
        play.frames.forEach((fr) => {
          fr.moves = (fr.moves || []).filter((m) => m.p !== hit.id);
          if (fr.puckPlay && (fr.puckPlay.from === hit.id || fr.puckPlay.to === hit.id)) fr.puckPlay = null;
        });
        if (play.puck === hit.id) play.puck = null;
        fullRender();
      } else if (prop) {
        snap();
        play.props = play.props.filter((x) => x !== prop);
        fullRender();
      } else {
        let done = false;
        (f.moves || []).forEach((m, i) => {
          if (done) return;
          const a = st.pos[m.p];
          if (a && PP.distToMove(m, a, p) < 2.4) { snap(); f.moves.splice(i, 1); done = true; }
        });
        if (!done && f.puckPlay && st.pos[f.puckPlay.from]) {
          const nx = sts[cur + 1] || st;
          const to = Array.isArray(f.puckPlay.to) ? f.puckPlay.to : (nx.pos[f.puckPlay.to] || st.pos[f.puckPlay.to]);
          if (to && PP.distToMove({ to, via: f.puckPlay.via }, st.pos[f.puckPlay.from], p) < 2.6) {
            snap(); f.puckPlay = null; done = true;
          }
        }
        if (done) fullRender();
      }
    }
    if (drag) {
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* pointer already released */ }
    }
    e.preventDefault();
  });

  svg.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const p = pt(e);
    if (drag.kind === "player") {
      drag.pl.x = +p[0].toFixed(1);
      drag.pl.y = +p[1].toFixed(1);
      render();
    } else if (drag.kind === "handle") {
      const m = (play.frames[cur].moves || []).find((mv) => mv.p === drag.pid);
      if (m) { m.to = [+p[0].toFixed(1), +p[1].toFixed(1)]; if (m.type !== "carry") m.via = undefined; render(); }
    } else if (drag.kind === "phandle") {
      const pp = play.frames[cur].puckPlay;
      if (pp && Array.isArray(pp.to)) {
        pp.to = [+p[0].toFixed(1), +p[1].toFixed(1)];
        if (pp.kind === "dump") pp.via = PP.dumpVia(states()[cur].pos[pp.from], pp.to);
        render();
      }
    } else {
      drag.to = p;
      ghost(drag);
    }
  });

  function endDrag() {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (["skate", "carry", "back", "screen", "pass", "shot", "dump"].includes(d.kind)) {
      if (gEl) { gEl.remove(); gEl = null; }
      const f = play.frames[cur];
      if (d.kind === "pass") {
        const st = states()[cur];
        const nx = states()[cur + 1] || st;
        let tgt = hitPlayer(d.to, st);
        if (!tgt) {
          let best = null; let bd = 6;
          play.players.forEach((pl) => {
            const q = (nx.pos && nx.pos[pl.id]) || st.pos[pl.id];
            const dd = Math.hypot(q[0] - d.to[0], q[1] - d.to[1]);
            if (dd < bd) { bd = dd; best = pl; }
          });
          tgt = best;
        }
        if (!tgt || tgt.id === d.pl.id) { PP.toast("Drop the pass on a skater"); return render(); }
        snap();
        f.puckPlay = { kind: "pass", from: d.pl.id, to: tgt.id, early: false };
      } else if (d.kind === "shot" || d.kind === "dump") {
        if (Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1]) < 3) return render();
        snap();
        const to = [+d.to[0].toFixed(1), +d.to[1].toFixed(1)];
        const near = hitPlayer(d.to, states()[cur + 1] || states()[cur]);
        if (d.kind === "dump" && near && near.id !== d.pl.id) {
          f.puckPlay = { kind: "dump", from: d.pl.id, to: near.id, via: PP.dumpVia(d.from, states()[cur].pos[near.id] || to) };
        } else {
          f.puckPlay = { kind: d.kind, from: d.pl.id, to, via: d.kind === "dump" ? PP.dumpVia(d.from, to) : undefined };
        }
      } else {
        if (Math.hypot(d.to[0] - d.from[0], d.to[1] - d.from[1]) < 3) return render();
        snap();
        f.moves = (f.moves || []).filter((m) => m.p !== d.pl.id);
        const mv = { p: d.pl.id, to: [+d.to[0].toFixed(1), +d.to[1].toFixed(1)], type: d.kind };
        if (d.kind === "carry" && (d.from[1] < 24 && d.to[1] < 24)) mv.via = [42.5, 3.2];
        f.moves.push(mv);
      }
      fullRender();
    }
  }
  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", endDrag);

  $("#addStep").onclick = () => {
    leavePreview();
    snap();
    play.frames.splice(cur + 1, 0, { note: "", moves: [], puckPlay: null });
    cur++;
    fullRender();
    PP.toast("New step — draw the next routes");
  };
  $("#stepNote").addEventListener("input", (e) => {
    play.frames[cur].note = e.target.value;
    const li = $("#steps").children[cur];
    if (li) {
      const s = li.querySelector(".s");
      const acts = (play.frames[cur].moves || []).length + (play.frames[cur].puckPlay ? 1 : 0);
      s.textContent = e.target.value || (acts ? acts + " action" + (acts > 1 ? "s" : "") : "Empty step");
    }
  });
  $("#playName").addEventListener("input", (e) => { play.name = e.target.value; });
  if ($("#playCat")) $("#playCat").addEventListener("change", (e) => { play.category = e.target.value; });
  $("#zoneType").addEventListener("change", (e) => {
    leavePreview();
    snap();
    play.zone = e.target.value;
    const h = H();
    play.players.forEach((p) => { p.y = Math.min(p.y, h - 2); });
    (play.props || []).forEach((p) => { p.y = Math.min(p.y, h - 2); });
    play.frames.forEach((f) => {
      (f.moves || []).forEach((m) => { m.to[1] = Math.min(m.to[1], h - 2); });
      if (f.puckPlay && Array.isArray(f.puckPlay.to)) f.puckPlay.to[1] = Math.min(f.puckPlay.to[1], h - 2);
    });
    ctx = null;
    fullRender();
  });
  $("#undo").onclick = doUndo;
  document.addEventListener("keydown", (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !typing) { e.preventDefault(); doUndo(); }
    if (typing) return;
    if (e.key === " " || e.code === "Space") { e.preventDefault(); $("#playBtn").click(); }
    if (e.key === "ArrowRight") { e.preventDefault(); $("#nextBtn").click(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); $("#prevBtn").click(); }
  });
  $("#clear").onclick = () => {
    if (!confirm("Clear the rink and start a new play?")) return;
    leavePreview();
    snap();
    play = blank();
    cur = 0;
    ctx = null;
    fullRender();
    history.replaceState(null, "", location.pathname);
  };

  function setPlayLabel() {
    const b = $("#playBtn");
    if (!b) return;
    b.textContent = view && view.playing ? "Pause" : "Play";
  }
  function hookView(v) {
    const prev = v.onframe;
    v.onframe = function (frame, u, done) {
      if (prev) prev(frame, u, done);
      const n = play.frames.length;
      const lab = $("#stepLabel");
      if (lab) lab.textContent = done ? "Finished" : "Step " + (frame + 1) + " / " + n;
      const scrub = $("#scrub");
      if (scrub) scrub.value = String(Math.round(((done ? n : frame + u) / Math.max(1, n)) * 1000));
      document.querySelectorAll("#steps li").forEach((li, i) => li.classList.toggle("cur", !done && i === frame));
      document.querySelectorAll("#mSteps li").forEach(() => {});
      setPlayLabel();
    };
    v.onend = function () { setPlayLabel(); };
  }
  function ensureView(start) {
    if (view) return view;
    view = new PP.PlayView(svg, play, { loop: loopOn, speed: +($("#speed").value || 1), startAt: start == null ? cur : start });
    hookView(view);
    ctx = null;
    return view;
  }
  $("#playBtn").onclick = () => {
    if (!play.frames.some((f) => (f.moves && f.moves.length) || f.puckPlay)) return PP.toast("Draw a route first");
    if (view && view.playing) { view.pause(); setPlayLabel(); return; }
    const v = ensureView(view ? undefined : cur);
    v.loop = loopOn;
    v.setSpeed(+( $("#speed").value || 1));
    if (v.t >= play.frames.length) v.renderAt(0);
    v.play();
    setPlayLabel();
  };
  $("#prevBtn").onclick = () => {
    if (view) view.stepBack();
    else if (cur > 0) { cur--; fullRender(); }
  };
  $("#nextBtn").onclick = () => {
    if (view) view.stepForward();
    else if (cur < play.frames.length - 1) { cur++; fullRender(); }
    else PP.toast("Last step — add a step to keep drawing");
  };
  $("#loopBtn").onclick = () => {
    loopOn = !loopOn;
    $("#loopBtn").classList.toggle("on", loopOn);
    $("#loopBtn").setAttribute("aria-pressed", loopOn ? "true" : "false");
    if (view) view.loop = loopOn;
  };
  $("#speed").addEventListener("input", (e) => {
    if (view) view.setSpeed(+e.target.value || 1);
    const lab = $("#speedLab");
    if (lab) lab.textContent = (+e.target.value).toFixed(2).replace(/0$/, "").replace(/\.0$/, "") + "×";
  });
  $("#scrub").addEventListener("input", (e) => {
    const n = play.frames.length;
    const t = (+e.target.value / 1000) * n;
    const v = ensureView(0);
    v.pause();
    v.loop = loopOn;
    v.setSpeed(+($("#speed").value || 1));
    v.renderAt(t);
    setPlayLabel();
  });

  function editable() {
    const copy = clone(play);
    copy.app = "puck-play";
    copy.v = 1;
    return copy;
  }
  function refreshMine() {
    const s = $("#myPlays");
    if (!s) return;
    const list = PP.myPlays();
    s.innerHTML = '<option value="">My plays (' + list.length + ")</option>" +
      list.map((p) => '<option value="' + PP.esc(p.id) + '">' + PP.esc(p.name) + "</option>").join("");
  }
  function rememberId() {
    if (!play.id || PP.isLibrary(play.id)) play.id = "c" + Date.now();
  }
  $("#save").onclick = () => {
    rememberId();
    const list = PP.myPlays();
    const copy = editable();
    copy.savedAt = Date.now();
    if (!copy.summary) copy.summary = (copy.frames[0] && copy.frames[0].note) || "Custom play";
    const i = list.findIndex((p) => p.id === copy.id);
    if (i >= 0) list[i] = copy;
    else list.unshift(copy);
    if (PP.store.set("plays", list)) {
      refreshMine();
  window.addEventListener("pp:synced", refreshMine);
      if (PP.auth && PP.auth.isSignedIn()) {
        PP.auth.savePlay(copy);
        PP.toast("Saved & synced: " + play.name);
      } else {
        PP.toast("Saved to this browser: " + play.name);
      }
    }
  };
  $("#dup").onclick = () => {
    leavePreview();
    snap();
    play = clone(play);
    play.id = "c" + Date.now();
    play.name = (play.name || "Play") + " copy";
    cur = 0;
    ctx = null;
    $("#save").click();
    fullRender();
  };
  $("#delPlay").onclick = () => {
    if (!play.id || PP.isLibrary(play.id)) return PP.toast("This play isn't in My plays yet");
    if (!confirm('Delete "' + play.name + '" from this browser?')) return;
    const delId = play.id;
    const list = PP.myPlays().filter((p) => p.id !== delId);
    PP.store.set("plays", list);
    if (PP.auth && PP.auth.isSignedIn()) PP.auth.deletePlay(delId);
    refreshMine();
    PP.toast("Deleted from My plays");
  };
  $("#myPlays").onchange = (e) => {
    const id = e.target.value;
    e.target.value = "";
    if (!id) return;
    const p = PP.myPlays().find((x) => x.id === id);
    if (p) load(clone(p), true);
  };
  $("#libPick").innerHTML = '<option value="">Load a supplied play…</option>' +
    PP.PLAYS.map((p) => '<option value="' + p.id + '">' + PP.esc(p.name) + "</option>").join("");
  $("#libPick").onchange = (e) => {
    const p = PP.findPlay(e.target.value);
    if (p) load(fromLib(p), false);
    e.target.value = "";
  };
  function fromLib(p) {
    return {
      name: p.name,
      zone: p.zone || "oz",
      category: p.category || "custom",
      level: p.level || "Custom",
      tags: p.tags || [],
      summary: p.summary || "",
      points: p.points || [],
      players: clone(p.players || []),
      puck: p.puck || null,
      props: clone(p.props || []),
      frames: clone(p.frames || [{ note: "", moves: [], puckPlay: null }])
    };
  }
  function load(p, keepId) {
    leavePreview();
    snap();
    play = p;
    if (!keepId) delete play.id;
    play.frames = play.frames && play.frames.length ? play.frames : [{ note: "", moves: [], puckPlay: null }];
    play.frames.forEach((f) => { f.moves = f.moves || []; f.puckPlay = f.puckPlay || null; });
    play.props = play.props || [];
    play.players = play.players || [];
    cur = 0;
    ctx = null;
    fullRender();
    PP.toast("Loaded: " + play.name);
  }

  $("#exportPng").onclick = async () => {
    const was = view;
    if (was) was.pause();
    try {
      await PP.exportPNG(svg, PP.slug(play.name) + "-step" + (cur + 1) + ".png", play.name);
      PP.toast("PNG downloaded");
    } catch (err) {
      PP.toast("Could not export the PNG");
    }
  };
  $("#exportJson").onclick = () => {
    PP.download(JSON.stringify(editable(), null, 2), PP.slug(play.name) + ".json");
    PP.toast("JSON downloaded");
  };
  $("#importJson").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const p = JSON.parse(r.result);
        if (!p.players || !p.frames) throw new Error("Not a Puck Play file");
        load({
          name: p.name || "Imported play",
          zone: p.zone || "oz",
          category: p.category || "custom",
          level: p.level || "Custom",
          tags: p.tags || [],
          summary: p.summary || "",
          points: p.points || [],
          players: p.players,
          puck: p.puck || null,
          props: p.props || [],
          frames: p.frames
        }, false);
      } catch (err) { PP.toast("Import failed: " + err.message); }
    };
    r.readAsText(f);
    e.target.value = "";
  });
  $("#share").onclick = async () => {
    const url = location.origin + location.pathname + "#p=" + PP.b64e(JSON.stringify(editable()));
    history.replaceState(null, "", url);
    try {
      await navigator.clipboard.writeText(url);
      PP.toast("Share link copied");
    } catch (err) {
      prompt("Copy this link:", url);
    }
  };
  $("#printBtn").onclick = () => window.print();

  const qs = new URLSearchParams(location.search);
  if (location.hash.startsWith("#p=")) {
    try { load(JSON.parse(PP.b64d(location.hash.slice(3))), false); }
    catch (e) { PP.toast("That share link could not be read"); play = fromLib(PP.findPlay("high-low-cycle")); }
  } else if (qs.get("play") && PP.findPlay(qs.get("play"))) {
    load(fromLib(PP.findPlay(qs.get("play"))), false);
  } else if (qs.get("mine")) {
    const mine = PP.myPlays().find((p) => p.id === qs.get("mine"));
    if (mine) load(clone(mine), true);
    else play = fromLib(PP.findPlay("high-low-cycle"));
  } else play = fromLib(PP.findPlay("high-low-cycle"));

  refreshMine();
  setTool("move");
  if (!view) fullRender();
})();
