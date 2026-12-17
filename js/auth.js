/* Puck Play — Coach login, cloud record modal, and automatic sync. */
(function () {
  "use strict";
  const PP = (window.PP = window.PP || {});
  const API = (function () {
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
      return localStorage.getItem("pp_api") || "https://puck-play-api.onrender.com";
    }
    return "https://puck-play-api.onrender.com";
  })();

  const TOKEN_KEY = "pp_token";
  const USER_KEY = "pp_user";

  let token = localStorage.getItem(TOKEN_KEY) || "";
  let user = (function () {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch (e) { return null; }
  })();
  let syncState = token ? "idle" : "guest";
  let lastSyncAt = 0;

  function esc(s) {
    return PP.esc ? PP.esc(s) : String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function saveSession(newToken, newUser) {
    token = newToken || "";
    user = newUser || null;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
    syncState = token ? "synced" : "guest";
    renderNav();
  }

  async function api(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ "Content-Type": "application/json" }, opts.headers || {});
    if (token) headers.Authorization = "Bearer " + token;
    const res = await fetch(API + path, {
      method: opts.method || "GET",
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) {
      saveSession("", null);
      throw new Error(data.error || "Session expired — please sign in again");
    }
    if (!res.ok) throw new Error(data.error || "Request failed (" + res.status + ")");
    return data;
  }

  function mergeList(localList, cloudList) {
    const map = new Map();
    (cloudList || []).forEach((item) => { if (item && item.id) map.set(item.id, item); });
    (localList || []).forEach((item) => {
      if (item && item.id && !map.has(item.id)) map.set(item.id, item);
    });
    return Array.from(map.values());
  }

  function applyCloudRecords(rec) {
    if (!rec) return;
    if (Array.isArray(rec.plays)) PP.store.set("plays", rec.plays);
    if (Array.isArray(rec.rotations)) PP.store.set("rotations", rec.rotations);
    if (Array.isArray(rec.plans)) PP.store.set("plans", rec.plans);
    lastSyncAt = Date.now();
    syncState = "synced";
    window.dispatchEvent(new CustomEvent("pp:synced", { detail: rec }));
    renderNav();
    if (recordModal && recordModal.classList.contains("open")) renderRecordBody();
  }

  async function importAndSync() {
    if (!token) return;
    syncState = "syncing";
    renderNav();
    try {
      const localPlays = PP.store.get("plays", []);
      const localRots = PP.store.get("rotations", []);
      const localPlans = PP.store.get("plans", []);
      const merged = await api("/api/sync/import", {
        method: "POST",
        body: { plays: localPlays, rotations: localRots, plans: localPlans }
      });
      applyCloudRecords(merged);
    } catch (err) {
      syncState = "offline";
      renderNav();
      throw err;
    }
  }

  async function pullRecords() {
    if (!token) return;
    syncState = "syncing";
    renderNav();
    try {
      const me = await api("/api/auth/me");
      if (me && me.user) {
        user = me.user;
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      }
      const rec = await api("/api/records");
      const mergedPlays = mergeList(PP.store.get("plays", []), rec.plays || []);
      const mergedRots = mergeList(PP.store.get("rotations", []), rec.rotations || []);
      const mergedPlans = mergeList(PP.store.get("plans", []), rec.plans || []);
      applyCloudRecords({ plays: mergedPlays, rotations: mergedRots, plans: mergedPlans });
    } catch (err) {
      syncState = "offline";
      renderNav();
    }
  }

  async function pushQuiet(path, method, body) {
    if (!token) return false;
    syncState = "syncing";
    renderNav();
    try {
      await api(path, { method, body });
      syncState = "synced";
      lastSyncAt = Date.now();
      renderNav();
      return true;
    } catch (err) {
      syncState = "offline";
      renderNav();
      return false;
    }
  }

  /* ---- Nav button + Modals ---- */
  let navBtn = null;
  let authModal = null;
  let recordModal = null;
  let authMode = "login";

  function initials(name) {
    const parts = String(name || "C").trim().split(/\s+/);
    return ((parts[0] || "")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase() || "C";
  }

  function renderNav() {
    if (!navBtn) return;
    if (token && user) {
      navBtn.className = "auth-pill" + (syncState === "syncing" ? " syncing" : syncState === "offline" ? " offline" : "");
      navBtn.innerHTML = '<span class="auth-av">' + esc(initials(user.name)) + '</span><span class="auth-name">' + esc(user.name.split(" ")[0]) + '</span><span class="auth-dot" title="Cloud sync status"></span>';
      navBtn.setAttribute("aria-label", "Coach record for " + user.name);
    } else {
      navBtn.className = "auth-btn";
      navBtn.textContent = "Sign in";
      navBtn.setAttribute("aria-label", "Sign in to Puck Play");
    }
  }

  function ensureModals() {
    if (!authModal) {
      authModal = document.createElement("div");
      authModal.className = "modal auth-modal";
      authModal.id = "authModal";
      authModal.setAttribute("role", "dialog");
      authModal.setAttribute("aria-modal", "true");
      authModal.setAttribute("aria-labelledby", "authTitle");
      authModal.innerHTML =
        '<div class="auth-card">' +
          '<div class="auth-head">' +
            '<div><div class="eyebrow">Coach account</div><h2 id="authTitle">Sign in to Puck Play</h2></div>' +
            '<button class="close" type="button" id="authClose" aria-label="Close">×</button>' +
          '</div>' +
          '<div class="auth-tabs" role="tablist">' +
            '<button type="button" class="auth-tab active" data-mode="login">Sign in</button>' +
            '<button type="button" class="auth-tab" data-mode="register">Create account</button>' +
          '</div>' +
          '<form id="authForm" class="auth-form" novalidate>' +
            '<div class="auth-field reg-only" hidden><label for="authName">Coach name</label><input id="authName" type="text" autocomplete="name" maxlength="80" placeholder="e.g. Coach Drew"></div>' +
            '<div class="auth-field reg-only" hidden><label for="authTeam">Team name <small>(optional)</small></label><input id="authTeam" type="text" autocomplete="organization" maxlength="80" placeholder="e.g. U15 Rep"></div>' +
            '<div class="auth-field"><label for="authEmail">Email</label><input id="authEmail" type="email" autocomplete="email" maxlength="160" placeholder="coach@team.com" required></div>' +
            '<div class="auth-field"><label for="authPass">Password</label><input id="authPass" type="password" autocomplete="current-password" minlength="6" placeholder="At least 6 characters" required></div>' +
            '<div class="auth-err" id="authErr" role="alert" hidden></div>' +
            '<button type="submit" class="btn btn-red auth-submit" id="authSubmit">Sign in</button>' +
            '<p class="auth-note">Your plays, line rotations, and practice plans sync automatically across phone and desktop. Guest mode stays saved in this browser.</p>' +
          '</form>' +
        '</div>';
      document.body.appendChild(authModal);

      authModal.addEventListener("click", (e) => { if (e.target === authModal) closeModals(); });
      authModal.querySelector("#authClose").onclick = closeModals;
      authModal.querySelectorAll(".auth-tab").forEach((tab) => {
        tab.onclick = () => setAuthMode(tab.dataset.mode);
      });
      authModal.querySelector("#authForm").addEventListener("submit", onAuthSubmit);
    }

    if (!recordModal) {
      recordModal = document.createElement("div");
      recordModal.className = "modal auth-modal";
      recordModal.id = "recordModal";
      recordModal.setAttribute("role", "dialog");
      recordModal.setAttribute("aria-modal", "true");
      recordModal.setAttribute("aria-labelledby", "recTitle");
      recordModal.innerHTML =
        '<div class="auth-card rec-card">' +
          '<div class="auth-head">' +
            '<div><div class="eyebrow">Coach record</div><h2 id="recTitle">My Cloud Playbook</h2><div class="rec-sub" id="recSub"></div></div>' +
            '<button class="close" type="button" id="recClose" aria-label="Close">×</button>' +
          '</div>' +
          '<div class="rec-body" id="recBody"></div>' +
          '<div class="rec-foot">' +
            '<button type="button" class="btn btn-line btn-sm" id="recSync">Sync now</button>' +
            '<button type="button" class="btn btn-red btn-sm" id="recSignOut">Sign out</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(recordModal);

      recordModal.addEventListener("click", (e) => { if (e.target === recordModal) closeModals(); });
      recordModal.querySelector("#recClose").onclick = closeModals;
      recordModal.querySelector("#recSync").onclick = async () => {
        try {
          await importAndSync();
          PP.toast && PP.toast("Cloud playbook synced");
        } catch (err) {
          PP.toast && PP.toast(err.message || "Sync failed");
        }
      };
      recordModal.querySelector("#recSignOut").onclick = () => {
        saveSession("", null);
        closeModals();
        PP.toast && PP.toast("Signed out — local copies kept in this browser");
      };
    }
  }

  function setAuthMode(mode) {
    authMode = mode === "register" ? "register" : "login";
    if (!authModal) return;
    authModal.querySelectorAll(".auth-tab").forEach((t) => t.classList.toggle("active", t.dataset.mode === authMode));
    authModal.querySelectorAll(".reg-only").forEach((el) => { el.hidden = authMode !== "register"; });
    authModal.querySelector("#authTitle").textContent = authMode === "register" ? "Create coach account" : "Sign in to Puck Play";
    authModal.querySelector("#authSubmit").textContent = authMode === "register" ? "Create account & sync" : "Sign in";
    authModal.querySelector("#authPass").setAttribute("autocomplete", authMode === "register" ? "new-password" : "current-password");
    const err = authModal.querySelector("#authErr");
    err.hidden = true;
    err.textContent = "";
  }

  async function onAuthSubmit(e) {
    e.preventDefault();
    const errEl = authModal.querySelector("#authErr");
    const btn = authModal.querySelector("#authSubmit");
    const email = authModal.querySelector("#authEmail").value.trim();
    const password = authModal.querySelector("#authPass").value;
    const name = authModal.querySelector("#authName").value.trim();
    const teamName = authModal.querySelector("#authTeam").value.trim();

    errEl.hidden = true;
    if (authMode === "register" && !name) {
      errEl.textContent = "Please enter your name.";
      errEl.hidden = false;
      return;
    }
    if (!email || !password) {
      errEl.textContent = "Email and password are required.";
      errEl.hidden = false;
      return;
    }
    btn.disabled = true;
    const prevText = btn.textContent;
    btn.textContent = authMode === "register" ? "Creating account…" : "Signing in…";
    try {
      const path = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload = authMode === "register" ? { name, teamName, email, password } : { email, password };
      const data = await api(path, { method: "POST", body: payload });
      saveSession(data.token, data.user);
      await importAndSync();
      closeModals();
      PP.toast && PP.toast("Welcome, " + data.user.name + " — cloud record synced");
    } catch (err) {
      errEl.textContent = err.message || "Something went wrong";
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = prevText;
    }
  }

  function renderRecordBody() {
    if (!recordModal || !user) return;
    const sub = recordModal.querySelector("#recSub");
    const body = recordModal.querySelector("#recBody");
    const plays = PP.store.get("plays", []);
    const rots = PP.store.get("rotations", []);
    const plans = PP.store.get("plans", []);
    const statusLabel = syncState === "syncing" ? "Syncing…" : syncState === "offline" ? "Offline (saved locally)" : "Cloud synced";
    sub.innerHTML = esc(user.name) + (user.teamName ? " · " + esc(user.teamName) : "") + " · " + esc(user.email) + ' <span class="rec-badge ' + esc(syncState) + '">' + esc(statusLabel) + "</span>";

    const playRows = plays.slice(0, 8).map((p) =>
      '<li><a href="play-creator.html?mine=' + encodeURIComponent(p.id) + '">' + esc(p.name || "Untitled play") + '</a><span>' + esc((PP.CATS && PP.CATS[p.category]) || p.category || "Play") + "</span></li>"
    ).join("") || '<li class="rec-empty">No custom plays yet. <a href="play-creator.html">Draw one</a></li>';

    const rotRows = rots.slice(0, 8).map((r) =>
      '<li><a href="line-rotations.html?rot=' + encodeURIComponent(r.id) + '">' + esc(r.title || "Saved rotation") + '</a><span>' + esc((r.rotation && r.rotation.format) || "Lines") + "</span></li>"
    ).join("") || '<li class="rec-empty">No saved rotations yet. <a href="line-rotations.html">Build lines</a></li>';

    const planRows = plans.slice(0, 8).map((pl) =>
      '<li><a href="practice-planner.html?plan=' + encodeURIComponent(pl.id) + '">' + esc(pl.title || "Practice plan") + '</a><span>' + esc((pl.plan && pl.plan.blocks ? pl.plan.blocks.length + " blocks" : "Plan")) + "</span></li>"
    ).join("") || '<li class="rec-empty">No saved practice plans yet. <a href="practice-planner.html">Plan ice</a></li>';

    body.innerHTML =
      '<div class="rec-stats">' +
        '<div><b>' + plays.length + '</b><span>My Plays</span></div>' +
        '<div><b>' + rots.length + '</b><span>Rotations</span></div>' +
        '<div><b>' + plans.length + '</b><span>Practice Plans</span></div>' +
      '</div>' +
      '<div class="rec-sec"><h4>My Plays <a href="play-library.html">Library →</a></h4><ul class="rec-list">' + playRows + '</ul></div>' +
      '<div class="rec-sec"><h4>Saved Rotations <a href="line-rotations.html">Open →</a></h4><ul class="rec-list">' + rotRows + '</ul></div>' +
      '<div class="rec-sec"><h4>Saved Practice Plans <a href="practice-planner.html">Open →</a></h4><ul class="rec-list">' + planRows + '</ul></div>';
  }

  function closeModals() {
    if (authModal) authModal.classList.remove("open");
    if (recordModal) recordModal.classList.remove("open");
    document.body.style.overflow = "";
  }

  function openAuthModal(mode) {
    ensureModals();
    setAuthMode(mode || "login");
    authModal.classList.add("open");
    document.body.style.overflow = "hidden";
    setTimeout(() => {
      const target = authMode === "register" ? authModal.querySelector("#authName") : authModal.querySelector("#authEmail");
      if (target) target.focus();
    }, 40);
  }

  function openRecordModal() {
    if (!token || !user) return openAuthModal("login");
    ensureModals();
    renderRecordBody();
    recordModal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function mountNav() {
    const nav = document.querySelector(".site-header .nav");
    if (!nav || nav.querySelector(".auth-slot")) return;
    const slot = document.createElement("div");
    slot.className = "auth-slot";
    navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.onclick = () => {
      if (token && user) openRecordModal();
      else openAuthModal("login");
    };
    slot.appendChild(navBtn);
    const toggle = nav.querySelector(".nav-toggle");
    if (toggle) nav.insertBefore(slot, toggle);
    else nav.appendChild(slot);
    renderNav();
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if ((authModal && authModal.classList.contains("open")) || (recordModal && recordModal.classList.contains("open"))) {
        closeModals();
      }
    }
  });

  PP.auth = {
    apiBase: API,
    isSignedIn: () => !!(token && user),
    getUser: () => user,
    openAuthModal,
    openRecordModal,
    syncAll: importAndSync,
    signOut: () => saveSession("", null),
    savePlay: (play) => play && play.id ? pushQuiet("/api/plays/" + encodeURIComponent(play.id), "PUT", play) : Promise.resolve(false),
    deletePlay: (id) => id ? pushQuiet("/api/plays/" + encodeURIComponent(id), "DELETE") : Promise.resolve(false),
    saveRotation: (item) => item && item.id ? pushQuiet("/api/rotations/" + encodeURIComponent(item.id), "PUT", item) : Promise.resolve(false),
    deleteRotation: (id) => id ? pushQuiet("/api/rotations/" + encodeURIComponent(id), "DELETE") : Promise.resolve(false),
    savePlan: (item) => item && item.id ? pushQuiet("/api/plans/" + encodeURIComponent(item.id), "PUT", item) : Promise.resolve(false),
    deletePlan: (id) => id ? pushQuiet("/api/plans/" + encodeURIComponent(id), "DELETE") : Promise.resolve(false)
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => { mountNav(); if (token) pullRecords(); });
  } else {
    mountNav();
    if (token) pullRecords();
  }
})();
