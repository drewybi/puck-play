(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  if (!$("#blocks") || !window.PP) return;

  const TYPES = {
    warmup: ["Warm-up", "#8E99A4"],
    skate: ["Skating", "#1A1D22"],
    skills: ["Puck skills", "#C8102E"],
    shooting: ["Shooting", "#8E1018"],
    defence: ["Defence", "#3A4148"],
    systems: ["Systems", "#9B1B28"],
    special: ["Special teams", "#5C1018"],
    small: ["Small area", "#5C6770"],
    scrimmage: ["Scrimmage", "#141618"],
    goalie: ["Goaltending", "#3E6F93"],
    water: ["Water / talk", "#C5CCD3"]
  };
  const ZONES = {
    full: "Full ice",
    oz: "Offensive zone",
    dz: "Defensive zone",
    nz: "Neutral zone",
    net: "Net front"
  };
  const TEMPLATES = {
    u10: {
      title: "U10 house — Saturday ice",
      duration: 60,
      team: "U10 House",
      start: "08:00",
      blocks: [
        ["warmup", "Skate with a puck, both directions", 8, "full", "Heads up. No races until everyone is on the ice."],
        ["skate", "Edges and stops, whistle turns", 8, "full", "Outside edge, inside edge, two-foot stop facing the coach."],
        ["skills", "Station: forehand / backhand control", 10, "nz", "Head up every third stickhandle. Keep the feet moving."],
        ["water", "Water", 2, "full", ""],
        ["small", "Cross-ice 3-on-3", 15, "oz", "Change on the whistle. Must make one pass before a shot."],
        ["shooting", "Two-shot game from the dots", 10, "net", "Goalies in. Shooters follow the rebound."],
        ["water", "Team word and pick-up", 7, "full", "One thing we did well. One thing next time."]
      ]
    },
    u15: {
      title: "U15 rep — systems night",
      duration: 90,
      team: "U15 Rep",
      start: "18:30",
      blocks: [
        ["warmup", "Flow skate, pucks in the neutral zone", 8, "full", "Stretch in the glide. No standing on the boards."],
        ["skills", "Forwards cycle, defence retrievals", 12, "dz", "D-to-D reverse on one end, strong-side up on the other."],
        ["shooting", "One-timers off the pass, both dots", 10, "oz", "Passer slides. Shooter does not wind up."],
        ["water", "Water and whiteboard", 3, "full", "Show the 1-2-2 angles before we skate them."],
        ["systems", "D-to-D reverse, five-on-zero then live", 12, "dz", "Walk it once. Then a forechecker."],
        ["systems", "1-2-2 torpedo forecheck", 12, "oz", "F1 inside-out. Second wave reads the D-to-D."],
        ["special", "Umbrella power play, walk to live", 12, "oz", "Point, flanks, bumper, net front. Bumper shot on the seam."],
        ["small", "Small-area games, change on the whistle", 14, "nz", "Winners stay. Quick benches."],
        ["goalie", "Slot shots and rebounds", 5, "net", "Goalies call for the second shot."],
        ["water", "Close", 2, "full", ""]
      ]
    },
    gameday: {
      title: "Game-day skate",
      duration: 45,
      team: "Game roster",
      start: "16:00",
      blocks: [
        ["warmup", "Easy skate, pucks on the second lap", 8, "full", "Legs only. Save the sprint."],
        ["shooting", "Warm-up shooting, both wings", 8, "oz", "Catch and release. Goalies see pucks, not a scrimmage."],
        ["special", "Power-play walk-through, both units", 10, "oz", "Entries and the first look only."],
        ["systems", "Breakout reminders, both sides", 8, "dz", "Strong-side up, then one reverse."],
        ["goalie", "Five shots from the slot, each goalie", 6, "net", "No tips. Let them see it."],
        ["water", "Final word", 5, "full", "Three keys. Then off the ice."]
      ]
    }
  };

  function tpl(key) {
    const t = TEMPLATES[key];
    return {
      title: t.title,
      date: new Date().toISOString().slice(0, 10),
      start: t.start,
      team: t.team,
      duration: t.duration,
      blocks: t.blocks.map((b) => ({ type: b[0], title: b[1], min: b[2], zone: b[3], notes: b[4], play: "" }))
    };
  }
  let plan = PP.store.get("plan", null) || tpl("u15");
  let currentPlanId = PP.store.get("planId", null);
  if (!plan.blocks) plan = tpl("u15");
  plan.blocks.forEach((b) => { if (!b.zone) b.zone = "full"; });

  function save() { PP.store.set("plan", plan); }
  function addMin(t, m) {
    const parts = String(t || "0:00").split(":").map(Number);
    const d = (parts[0] || 0) * 60 + (parts[1] || 0) + m;
    const wrapped = ((d % (24 * 60)) + 24 * 60) % (24 * 60);
    return String(Math.floor(wrapped / 60)).padStart(2, "0") + ":" + String(wrapped % 60).padStart(2, "0");
  }
  function fmt12(t) {
    let [h, m] = String(t).split(":").map(Number);
    const ap = h >= 12 ? "pm" : "am";
    h = h % 12 || 12;
    return h + ":" + String(m || 0).padStart(2, "0") + ap;
  }
  function playOptions() {
    const lib = PP.PLAYS.map((p) => "<option value='" + p.id + "'>" + PP.esc(p.name) + "</option>").join("");
    const mine = PP.myPlays().map((p) => "<option value='" + PP.esc(p.id) + "'>" + PP.esc(p.name) + " (saved)</option>").join("");
    return "<option value=''>— no linked play —</option><optgroup label='Supplied'>" + lib + "</optgroup>" +
      (mine ? "<optgroup label='My plays'>" + mine + "</optgroup>" : "");
  }
  function typeInk(hex) { return hex.toLowerCase() === "#c5ccd3" ? "#3A4148" : hex; }

  function render() {
    $("#pTitle").value = plan.title || "";
    $("#pDate").value = plan.date || "";
    $("#pStart").value = plan.start || "18:00";
    $("#pTeam").value = plan.team || "";
    $("#pDuration").value = plan.duration || 60;
    const total = plan.blocks.reduce((a, b) => a + (+b.min || 0), 0);
    let t = plan.start || "18:00";
    $("#blocks").innerHTML = plan.blocks.map((b, i) => {
      const s = t;
      t = addMin(t, +b.min || 0);
      const ty = TYPES[b.type] || TYPES.skills;
      const pl = b.play ? PP.findPlay(b.play) : null;
      const href = pl ? (PP.isLibrary(pl.id) ? "play-creator.html?play=" + encodeURIComponent(pl.id) : "play-creator.html?mine=" + encodeURIComponent(pl.id)) : "";
      return "<div class='block' data-i='" + i + "'><div class='stripe' style='background:" + ty[1] + "'></div>" +
        "<div class='time'>" + fmt12(s) + "<small>" + b.min + " min</small></div><div>" +
        "<div class='k' style='color:" + typeInk(ty[1]) + "'>" + ty[0] + (b.zone ? " · " + (ZONES[b.zone] || "") : "") + "</div>" +
        "<div class='t'>" + PP.esc(b.title) + "</div>" +
        (b.notes ? "<div class='notes'>" + PP.esc(b.notes) + "</div>" : "") +
        (pl ? "<div class='linked'>Play: <a href='" + href + "'>" + PP.esc(pl.name) + "</a></div>" : "") +
        "</div><div class='ctrl no-print'><button class='iconbtn' data-a='up' title='Move up'>▲</button><button class='iconbtn' data-a='down' title='Move down'>▼</button><button class='iconbtn' data-a='edit' title='Edit'>✎</button><button class='iconbtn' data-a='dup' title='Duplicate'>⧉</button><button class='iconbtn' data-a='del' title='Delete'>✕</button></div></div>";
    }).join("") || "<p class='hint'>No blocks yet — add the first drill on the right.</p>";
    $("#tline").innerHTML = plan.blocks.map((b) => "<div title='" + PP.esc(b.title) + "' style='flex:" + (+b.min || 0) + ";background:" + (TYPES[b.type] || TYPES.skills)[1] + "'></div>").join("");
    $("#sTotal").textContent = total + " min";
    $("#sEnd").textContent = fmt12(addMin(plan.start || "18:00", total));
    $("#sBlocks").textContent = String(plan.blocks.length);
    const booked = +plan.duration || 0;
    const over = booked && total > booked;
    $("#sBooked").textContent = booked ? booked + " min" : "—";
    $("#sTotal").closest("div").classList.toggle("hot", over);
    const sys = plan.blocks.filter((b) => ["systems", "special", "scrimmage", "small"].includes(b.type)).reduce((a, b) => a + (+b.min || 0), 0);
    $("#sGame").textContent = total ? Math.round(sys / total * 100) + "%" : "0%";
    const when = plan.date ? new Date(plan.date + "T00:00").toLocaleDateString("en-CA", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "";
    $("#printTitle").textContent = plan.title || "Practice";
    $("#printMeta").textContent = [plan.team, when, fmt12(plan.start || "18:00") + "–" + fmt12(addMin(plan.start || "18:00", total)), total + " minutes on the ice"].filter(Boolean).join(" · ");
    save();
  }

  $("#legend").innerHTML = Object.keys(TYPES).map((k) => "<span><i style='background:" + TYPES[k][1] + "'></i>" + TYPES[k][0] + "</span>").join("");
  $("#bType").innerHTML = Object.keys(TYPES).map((k) => "<option value='" + k + "'>" + TYPES[k][0] + "</option>").join("");
  $("#bZone").innerHTML = Object.keys(ZONES).map((k) => "<option value='" + k + "'>" + ZONES[k] + "</option>").join("");
  $("#bPlay").innerHTML = playOptions();

  let editing = -1;
  function resetForm() {
    editing = -1;
    $("#bTitle").value = "";
    $("#bMin").value = 10;
    $("#bNotes").value = "";
    $("#bPlay").value = "";
    $("#bZone").value = "full";
    $("#bAdd").textContent = "Add to plan";
    $("#formHead").textContent = "Add a block";
  }
  $("#bAdd").onclick = () => {
    const b = {
      type: $("#bType").value,
      title: $("#bTitle").value.trim() || TYPES[$("#bType").value][0],
      min: Math.max(1, Math.min(180, +$("#bMin").value || 5)),
      zone: $("#bZone").value,
      notes: $("#bNotes").value.trim(),
      play: $("#bPlay").value
    };
    if (editing >= 0) { plan.blocks[editing] = b; PP.toast("Block updated"); }
    else { plan.blocks.push(b); PP.toast("Added: " + b.title); }
    resetForm();
    render();
  };
  $("#bCancel").onclick = resetForm;
  $("#blocks").addEventListener("click", (e) => {
    const a = e.target.dataset && e.target.dataset.a;
    if (!a) return;
    const i = +e.target.closest(".block").dataset.i;
    const B = plan.blocks;
    if (a === "up" && i > 0) [B[i - 1], B[i]] = [B[i], B[i - 1]];
    if (a === "down" && i < B.length - 1) [B[i + 1], B[i]] = [B[i], B[i + 1]];
    if (a === "del") B.splice(i, 1);
    if (a === "dup") B.splice(i + 1, 0, Object.assign({}, B[i]));
    if (a === "edit") {
      const b = B[i];
      editing = i;
      $("#bType").value = b.type;
      $("#bTitle").value = b.title;
      $("#bMin").value = b.min;
      $("#bNotes").value = b.notes || "";
      $("#bZone").value = b.zone || "full";
      $("#bPlay").innerHTML = playOptions();
      $("#bPlay").value = b.play || "";
      $("#bAdd").textContent = "Save changes";
      $("#formHead").textContent = "Edit block";
      $("#bTitle").focus();
      return;
    }
    render();
  });
  ["pTitle", "pDate", "pStart", "pTeam", "pDuration"].forEach((id) => {
    $("#" + id).addEventListener("input", (e) => {
      const key = { pTitle: "title", pDate: "date", pStart: "start", pTeam: "team", pDuration: "duration" }[id];
      plan[key] = key === "duration" ? +e.target.value || 0 : e.target.value;
      render();
    });
  });
  document.querySelectorAll("[data-tpl]").forEach((b) => {
    b.onclick = () => {
      if (plan.blocks.length && !confirm("Replace the current plan with this template?")) return;
      plan = tpl(b.dataset.tpl);
      render();
      PP.toast("Template loaded");
    };
  });
  $("#pClear").onclick = () => { if (!confirm("Clear every block?")) return; plan.blocks = []; render(); };
  $("#pPrint").onclick = () => window.print();
  $("#pExport").onclick = () => PP.download(JSON.stringify({ app: "puck-play", kind: "plan", v: 1, plan }, null, 2), "puck-play-practice.json");
  $("#pImport").addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const data = JSON.parse(r.result);
        const p = data.plan || data;
        if (!Array.isArray(p.blocks)) throw new Error("no");
        plan = p;
        plan.blocks.forEach((b) => { if (!b.zone) b.zone = "full"; });
        render();
        PP.toast("Plan imported");
      } catch (err) { PP.toast("That file is not a practice plan"); }
    };
    r.readAsText(f);
    e.target.value = "";
  });
  function refreshSavedPlans() {
    const sel = $("#pMine");
    if (!sel) return;
    const list = PP.store.get("plans", []);
    sel.innerHTML = '<option value="">Saved plans (' + list.length + ")</option>" +
      list.map((it) => '<option value="' + PP.esc(it.id) + '"' + (it.id === currentPlanId ? " selected" : "") + ">" + PP.esc(it.title || "Practice plan") + "</option>").join("");
  }
  if ($("#pSave")) {
    $("#pSave").onclick = () => {
      const title = (plan.title || "").trim() || "Practice plan";
      if (!currentPlanId) currentPlanId = "pl" + Date.now();
      const list = PP.store.get("plans", []);
      const item = { id: currentPlanId, title, plan: JSON.parse(JSON.stringify(plan)), savedAt: Date.now() };
      const i = list.findIndex((x) => x.id === currentPlanId);
      if (i >= 0) list[i] = item;
      else list.unshift(item);
      PP.store.set("plans", list);
      PP.store.set("planId", currentPlanId);
      if (PP.auth && PP.auth.isSignedIn()) PP.auth.savePlan(item);
      refreshSavedPlans();
      PP.toast((PP.auth && PP.auth.isSignedIn() ? "Saved & synced: " : "Saved: ") + title);
    };
  }
  if ($("#pMine")) {
    $("#pMine").addEventListener("change", (e) => {
      const id = e.target.value;
      if (!id) return;
      const item = PP.store.get("plans", []).find((x) => x.id === id);
      if (!item || !item.plan) return;
      plan = JSON.parse(JSON.stringify(item.plan));
      plan.blocks.forEach((b) => { if (!b.zone) b.zone = "full"; });
      currentPlanId = item.id;
      PP.store.set("planId", currentPlanId);
      render();
      PP.toast("Loaded: " + item.title);
    });
  }
  if ($("#pDel")) {
    $("#pDel").onclick = () => {
      if (!currentPlanId) return PP.toast("Save a plan first, or pick one from the list");
      if (!confirm("Delete this saved practice plan?")) return;
      const delId = currentPlanId;
      const list = PP.store.get("plans", []).filter((x) => x.id !== delId);
      PP.store.set("plans", list);
      if (PP.auth && PP.auth.isSignedIn()) PP.auth.deletePlan(delId);
      currentPlanId = null;
      PP.store.set("planId", null);
      refreshSavedPlans();
      PP.toast("Deleted");
    };
  }
  function loadPlanParam() {
    const pid = new URLSearchParams(location.search).get("plan");
    if (!pid) return;
    const item = PP.store.get("plans", []).find((x) => x.id === pid);
    if (!item || !item.plan) return;
    plan = JSON.parse(JSON.stringify(item.plan));
    plan.blocks.forEach((b) => { if (!b.zone) b.zone = "full"; });
    currentPlanId = item.id;
    PP.store.set("planId", currentPlanId);
    render();
    refreshSavedPlans();
  }
  window.addEventListener("pp:synced", () => { refreshSavedPlans(); loadPlanParam(); });
  resetForm();
  loadPlanParam();
  render();
  refreshSavedPlans();
})();
