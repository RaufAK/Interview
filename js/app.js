/*
 * Rounds: front-end application
 * ==============================
 * This one file is the whole user interface. It is a "single-page app": the
 * browser loads index.html once, and this script redraws the <main id="app">
 * element whenever the part of the URL after "#" changes (e.g. #/schools).
 *
 * How it is organised (search for the "----------" headings):
 *   Setup          constants and lookups built from the data files
 *   Storage        settings in localStorage + the `api` helper for the server
 *   Schools        the chosen school and helpers that draw school badges
 *   Utilities      small helpers (HTML escaping, time formatting, toasts...)
 *   Speech         live transcript using the browser's speech recogniser
 *   Analysis       pace / filler-word / talking-point feedback (no AI)
 *   Router         reads location.hash and calls the matching render function
 *   Views          one render function per page (home, schools, bank, ...)
 *   Station        the interview itself: ask -> think -> answer -> follow-up,
 *                  including the interviewer's voice (natural or built-in)
 *   Review         the page shown after an answer, including AI feedback
 *   Processing     saving, transcribing and getting feedback after each answer
 *   Interview      multi-question mock interviews that can be paused/resumed,
 *                  and their results page (with PDF downloads)
 *   History        the progress page
 *   Offline queue  telling you when feedback queued while offline is ready
 *
 * Data comes from the scripts loaded before this one in index.html:
 *   questions.js (window.QUESTIONS), schools.js (window.SCHOOLS ...),
 *   schoolQuestions.js (window.buildSchoolQuestions ...).
 *
 * Everything is wrapped in an arrow function that runs immediately (an "IIFE")
 * so none of these names leak into the global scope.
 */
(() => {
  "use strict";

  // ---------- Setup ----------
  // Short names for the data the other scripts put on `window`.
  const CATS = window.CATEGORIES;
  const QS = window.QUESTIONS;
  const SCHOOLS = window.SCHOOLS;
  const STATES = window.STATES;
  const FOCUS = window.FOCUS;
  const app = document.getElementById("app");
  // The general categories plus a synthetic "school" category used for
  // school-specific questions in the progress charts.
  const ALL_CATS = [...CATS, { id: "school", name: "School-specific", desc: "Built around one school's mission and community." }];
  const catName = (id) => (ALL_CATS.find((c) => c.id === id) || {}).name || id;
  const schoolById = (id) => SCHOOLS.find((s) => s.id === id);
  const stateName = (code) => STATES[code]?.n || code;
  // AI-written school questions loaded from the server, keyed by id ("ai:<n>").
  const aiCache = new Map();
  const qById = (id) => QS.find((q) => q.id === id) || window.resolveSchoolQuestion(id) || aiCache.get(id) || null;

  // The five scoring dimensions used for both self-assessment and AI feedback.
  // The ids must match the rubric keys in server.js's FeedbackSchema.
  const RUBRIC = [
    { id: "structure", name: "Structure & clarity", desc: "Clear opening, logical flow, concise close" },
    { id: "content", name: "Content & insight", desc: "Depth, specifics, relevant knowledge" },
    { id: "empathy", name: "Empathy & perspective", desc: "Considers all stakeholders' views" },
    { id: "judgment", name: "Judgment & ethics", desc: "Sound reasoning, balanced, safe" },
    { id: "delivery", name: "Delivery & confidence", desc: "Pace, tone, few filler words" },
  ];

  // Words counted as "filler" in the delivery analysis.
  const FILLERS = ["um", "uh", "like", "you know", "basically", "actually", "literally", "sort of", "kind of", "i mean", "so yeah"];

  // Settings the user can change. Saved settings are merged over these, so a
  // new setting added here automatically gets its default for existing users.
  //   recMode     "off" | "audio" | "video"   what to record during an answer
  //   transcript  use the browser's speech recogniser for a live transcript
  //   prep        thinking time before answering, in seconds
  //   station     total time for the answer and any follow-ups, in seconds
  //   timers      show countdowns (false = count up, never cut you off)
  //   speak       the interviewer reads questions aloud
  //   smallTalk   friendly greetings, and a short reaction before each follow-up
//   (Follow-up questions are always on: up to MAX_FOLLOW_UPS per question.)
//   voiceName / voiceVolume / voiceRate   the interviewer's voice ("" = automatic:
//                                         the natural voice when it's ready;
//                                         "kokoro:<id>" = a natural voice; else a browser voice)
  //   activeSchool / mySchools   the school you're preparing for + recent picks
  const DEFAULT_SETTINGS = {
    recMode: "audio", transcript: true,
    prep: 60, station: 480, timers: true, speak: true, smallTalk: true,
    voiceName: "", voiceVolume: 0.9, voiceRate: 1,
    activeSchool: null, mySchools: [],
  };

  // ---------- Storage ----------
  // Small wrapper around localStorage. Keys are prefixed with "rounds:" and
  // values are stored as JSON. Used for settings, starred questions and the
  // in-progress interview. Answers themselves live on the server.
  const store = {
    get(k, d) {
      try { const v = JSON.parse(localStorage.getItem("rounds:" + k)); return v ?? d; } catch { return d; }
    },
    set(k, v) { localStorage.setItem("rounds:" + k, JSON.stringify(v)); },
  };
  const getSettings = () => ({ ...DEFAULT_SETTINGS, ...store.get("settings", {}) });
  const saveSettings = (patch) => store.set("settings", { ...getSettings(), ...patch });
  // Starred questions are a Set of question ids.
  const getFavs = () => new Set(store.get("favorites", []));
  const toggleFav = (id) => {
    const f = getFavs();
    f.has(id) ? f.delete(id) : f.add(id);
    store.set("favorites", [...f]);
    return f.has(id);
  };

  // Sessions, recordings and AI feedback live in the server's SQLite database.
  // `api.req` wraps fetch(): it sends JSON (or a raw Blob for recordings),
  // parses the JSON reply, and turns failures into readable error messages that
  // the UI can show in a toast.
  // ApiError.status is the HTTP status (0 = couldn't reach the server).
  class ApiError extends Error {}
  const api = {
    async req(method, url, body, headers = {}) {
      let res;
      try {
        res = await fetch(url, {
          method,
          headers: body instanceof Blob ? headers : { "Content-Type": "application/json", ...headers },
          body: body == null ? undefined : body instanceof Blob ? body : JSON.stringify(body),
        });
      } catch {
        throw Object.assign(new ApiError("Can't reach the Rounds server. Start it with `npm start` and reload."), { status: 0 });
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new ApiError(data.error || (res.status === 404 && url.startsWith("/api") && !data.error ? "The Rounds server isn't running. Start it with `npm start`." : `Request failed (${res.status})`)), { status: res.status, data });
      return data;
    },
    list: () => api.req("GET", "/api/sessions"),
    get: (id) => api.req("GET", `/api/sessions/${id}`),
    save: (s) => api.req("PUT", `/api/sessions/${s.id}`, s),
    clear: () => api.req("DELETE", "/api/sessions"),
    putRecording: (id, blob) => api.req("PUT", `/api/sessions/${id}/recording`, blob, { "Content-Type": blob.type || "application/octet-stream" }),
    feedback: (id) => api.req("POST", `/api/sessions/${id}/feedback`),
    transcribe: (id, pcm, source) => api.req("POST", `/api/sessions/${id}/transcribe${source === "upload" ? "?source=upload" : ""}`, new Blob([pcm.buffer]), { "Content-Type": "application/octet-stream" }),
  };
  const getHistory = () => api.list();
  const saveSession = (s) => api.save(s).catch((e) => toast(e.message));

  // Move any sessions saved in the browser by the earlier version into the database.
  async function migrateLocalHistory() {
    const old = store.get("history", []);
    if (!old.length) return;
    try { await api.req("POST", "/api/import", old); localStorage.removeItem("rounds:history"); } catch { /* server offline; retry next load */ }
  }

  // ---------- Schools ----------
  // The school the user is preparing for (or undefined).
  const activeSchool = () => schoolById(getSettings().activeSchool);
  // Choose a school: remembers it, keeps a short "recent schools" list and
  // refreshes the chip in the top bar.
  function setActiveSchool(id) {
    const s = getSettings();
    saveSettings({ activeSchool: id || null, mySchools: id ? [id, ...(s.mySchools || []).filter((x) => x !== id)].slice(0, 6) : s.mySchools });
    updateSchoolChip();
  }
  // The pill in the top-right that shows which school you're preparing for.
  function updateSchoolChip() {
    const chip = document.getElementById("schoolChip");
    const s = activeSchool();
    chip.classList.toggle("unset", !s);
    chip.href = s ? `#/school/${s.id}` : "#/schools";
    chip.innerHTML = s ? `<span>Preparing for ${esc(s.short)}</span>` : `<span>Choose your school</span>`;
    chip.title = s ? s.name : "Choose the school you're preparing for";
  }
  // Fetch any AI-written questions saved for a school and cache them so qById
  // can find them. Fails quietly (returns []) when the server is unreachable.
  async function loadAiQuestions(schoolId) {
    try {
      const list = await api.req("GET", `/api/schools/${schoolId}/questions`);
      list.forEach((q) => aiCache.set(q.id, q));
      return list;
    } catch { return []; }
  }
  // All questions for a school: the template-built ones plus AI-written ones.
  const schoolQuestions = (school) => (school ? [...window.buildSchoolQuestions(school), ...[...aiCache.values()].filter((q) => q.school === school.id)] : []);
  // "Random question": with a school chosen, about 65% of picks come from
  // that school's questions and the rest from the general bank.
  async function pickRandom() {
    const school = activeSchool();
    if (school) {
      await loadAiQuestions(school.id);
      if (Math.random() < 0.65) return shuffle(schoolQuestions(school))[0];
    }
    return shuffle(QS)[0];
  }
  // Little HTML builders for badges and question cards, reused across pages.
  // Every piece of text goes through esc() so it can't inject HTML.
  const typeBadges = (s) => `<span class="badge ${s.type === "DO" ? "do" : "md"}">${s.type}</span><span class="badge ${s.public ? "pub" : ""}">${s.public ? "Public" : "Private"}</span>`;
  const focusChips = (s, n = 99) => `<div class="focus-chips">${s.tags.slice(0, n).map((t) => `<span class="focus-chip">${esc(FOCUS[t]?.label || t)}</span>`).join("")}</div>`;
  function questionBadges(q) {
    const school = q.school && schoolById(q.school);
    return `<span class="badge ${q.type}">${q.type === "mmi" ? "MMI" : "Traditional"}</span>`
      + (school ? `<span class="badge school">${esc(school.short)}</span><span class="badge">${esc(window.focusLabel(q.focus))}</span>` : `<span class="badge">${esc(catName(q.category))}</span>`)
      + (q.ai ? `<span class="badge ai">AI-written</span>` : "");
  }
  const questionCard = (q, counts = {}, favs = getFavs()) => `
    <div class="card q-item">
      <div style="flex:1">
        <div class="row" style="gap:.35rem">${questionBadges(q)}${counts[q.id] ? `<span class="badge">Practiced ×${counts[q.id]}</span>` : ""}</div>
        <p class="q-text">${esc(q.text)}</p>
      </div>
      <div class="row" style="flex:none">
        <button class="star ${favs.has(q.id) ? "on" : ""}" data-star="${esc(q.id)}" aria-label="Star question">★</button>
        <a class="btn sm primary" href="#/practice/${encodeURIComponent(q.id)}">Practice</a>
      </div>
    </div>`;

  // Placeholder content while a page is fetching data, and an error card.
  const loading = () => { app.innerHTML = `<div class="empty">Loading…</div>`; };
  const serverError = (e) => { app.innerHTML = `<div class="card empty"><h3>Couldn't load your data</h3><p>${esc(e.message)}</p></div>`; };

  // ---------- Utilities ----------
  // esc: escape text before putting it inside HTML (prevents broken markup and XSS)
  // fmt: seconds -> "m:ss"   uid: short unique id for new sessions
  // shuffle: returns a shuffled copy (Fisher-Yates)   avg: mean of a number array
  // sessionScore: the average of a session's self-assessment scores, or null
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (sec) => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const sessionScore = (s) => { const v = Object.values(s.scores || {}).filter(Boolean); return v.length ? avg(v) : null; };
  const fmtDate = (ts) => new Date(ts).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

  // Toast: the small message that slides up at the bottom of the screen.
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3200);
  }

  // Short beep made with the Web Audio API to mark the start/end of a phase.
  let audioCtx;
  function beep(freq = 880, ms = 180) {
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = freq; o.connect(g); g.connect(audioCtx.destination);
      // Fade in over 15 ms and out to silence: starting or stopping a tone
      // abruptly makes an audible click. 0.08 keeps it quieter than the voice.
      const t0 = audioCtx.currentTime;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
      o.start(); o.stop(audioCtx.currentTime + ms / 1000);
    } catch { /* audio not available */ }
  }

  // Everything started by a view (timers, streams, recognisers) registers a
  // teardown so navigating away always releases the camera/mic.
  let teardowns = [];
  const onTeardown = (fn) => teardowns.push(fn);
  function cleanup() { teardowns.forEach((f) => { try { f(); } catch { /* ignore */ } }); teardowns = []; }

  // The circular timer ("ring"). C is the circle's circumference; the SVG
  // stroke-dashoffset trick hides part of the circle to show time remaining.
  const C = 2 * Math.PI * 54;
  const ringHTML = (sub) => `<div class="ring"><svg viewBox="0 0 120 120"><circle class="ring-bg" cx="60" cy="60" r="54"/><circle class="ring-fg" cx="60" cy="60" r="54"/></svg><div class="ring-label"><div class="ring-time">0:00</div><div class="ring-sub">${esc(sub)}</div></div></div>`;
  function setRing(el, left, total) {
    el.querySelector(".ring-fg").style.strokeDashoffset = C * (1 - left / total);
    el.querySelector(".ring-time").textContent = fmt(left);
    el.classList.toggle("warn", left <= 30 && left > 10);
    el.classList.toggle("danger", left <= 10);
  }

  // ---------- Speech recognition ----------
  // Chrome and Edge provide speech recognition (Firefox/Safari may not, in which
  // case SR is undefined and the transcript option is disabled).
  // startTranscriber() keeps recognition running until stop() is called, calling
  // onUpdate(finalText, interimText) as words come in. stop() resolves with
  // the final transcript once the recogniser has flushed its last words.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function startTranscriber(onUpdate) {
    if (!SR) return null;
    const r = new SR();
    r.continuous = true; r.interimResults = true; r.lang = "en-US";
    let finalText = "", running = true, endResolve = null;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalText += res[0].transcript.trim() + " ";
        else interim += res[0].transcript;
      }
      onUpdate(finalText, interim);
    };
    r.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { running = false; toast("Speech recognition blocked — you can type your transcript after."); } };
    r.onend = () => {
      if (running) { try { r.start(); } catch { /* already started */ } }
      else if (endResolve) endResolve();
    };
    try { r.start(); } catch { return null; }
    const api = {
      stop() {
        running = false;
        return new Promise((res) => {
          endResolve = () => res(finalText.trim());
          try { r.stop(); } catch { res(finalText.trim()); }
          setTimeout(() => res(finalText.trim()), 1500);
        });
      },
      abort() { running = false; try { r.abort(); } catch { /* ignore */ } },
    };
    onTeardown(() => api.abort());
    return api;
  }

  // ---------- Transcribing recordings ----------
  // After each answer the recording is turned into text by Whisper on the
  // server (Claude reads text, not audio). The browser first decodes the
  // recording (webm, mp4, m4a, mp3, wav...) and converts it to 16 kHz mono
  // 16-bit samples, the format Whisper expects. Doing this here means the
  // server doesn't need extra audio software such as ffmpeg.
  async function decodeToPcm16(blob) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    let audio;
    try { audio = await ctx.decodeAudioData(await blob.arrayBuffer()); }
    catch { throw new ApiError("That file couldn't be read as audio. Try an mp3, m4a, wav, webm or mp4 file."); }
    finally { ctx.close(); }
    // An OfflineAudioContext renders as fast as possible; with 1 channel at
    // 16 kHz it mixes stereo down to mono and resamples for us.
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(audio.duration * 16000)), 16000);
    const src = off.createBufferSource();
    src.buffer = audio; src.connect(off.destination); src.start();
    const samples = (await off.startRendering()).getChannelData(0);
    let sumSq = 0;
    const pcm = new Int16Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const v = Math.max(-1, Math.min(1, samples[i]));
      sumSq += v * v;
      pcm[i] = v * 32767;
    }
    return { pcm, seconds: audio.duration, rms: Math.sqrt(sumSq / (samples.length || 1)) };
  }

  // Transcribe a recording for a session; resolves with the updated session.
  // source "upload" = a clip the user picked, which replaces the whole transcript.
  async function transcribeRecording(session, blob, source = "station") {
    const { pcm, seconds, rms } = await decodeToPcm16(blob);
    if (seconds < 0.5) throw new ApiError("The recording is too short to transcribe.");
    if (rms < 0.0015) throw new ApiError("No speech was detected in the recording. Check your microphone, or upload a clip.");
    return api.transcribe(session.id, pcm, source);
  }
  const countWords = (t) => (t || "").trim().split(/\s+/).filter(Boolean).length;

  // ---------- Analysis ----------
  // Instant, offline feedback on an answer (separate from the AI feedback):
  // word count, words per minute, filler words, which of the question's key
  // talking points were mentioned (by keyword), and a list of tips.
  function analyze(text, seconds, q, target) {
    const clean = (text || "").trim();
    const words = clean ? clean.split(/\s+/).length : 0;
    const minutes = seconds / 60;
    const wpm = minutes > 0 ? Math.round(words / minutes) : 0;
    const lower = " " + clean.toLowerCase().replace(/[^a-z0-9'\-\/\s]/g, " ").replace(/\s+/g, " ") + " ";
    const fillers = {};
    let fillerTotal = 0;
    FILLERS.forEach((f) => {
      const m = lower.match(new RegExp(`(?<=\\s)${f.replace(/ /g, "\\s")}(?=\\s)`, "g"));
      if (m) { fillers[f] = m.length; fillerTotal += m.length; }
    });
    const coverage = (q?.points || []).map((p) => ({ text: p.t, hit: p.k.some((k) => lower.includes(k)) }));
    const covered = coverage.filter((c) => c.hit).length;

    const tips = [];
    if (!words) {
      tips.push("No transcript captured. Type or paste what you said in the transcript box to get automatic feedback.");
    } else {
      if (wpm > 170) tips.push(`You spoke at ${wpm} words/min, which is fast. Aim for 130–160 and use deliberate pauses.`);
      else if (wpm < 105 && seconds > 30) tips.push(`Your pace was ${wpm} words/min. That's a little slow, so try to keep momentum with a clear structure.`);
      else tips.push(`Good pace (${wpm} words/min).`);
      const fpm = minutes > 0 ? fillerTotal / minutes : 0;
      if (fpm > 4) tips.push(`About ${fpm.toFixed(1)} filler words per minute. Replace "um"/"like" with a brief pause.`);
      if (target && seconds < target * 0.5) tips.push(`You used ${Math.round((seconds / target) * 100)}% of the available time. Consider adding another perspective, an example, or a stronger conclusion.`);
      if (coverage.length) {
        const pct = covered / coverage.length;
        if (pct < 0.5) tips.push("Several key talking points weren't detected. Review the checklist and the follow-up questions.");
        else if (pct >= 0.8) tips.push("Strong coverage of the key talking points.");
      }
      if (q?.type === "mmi" && !/(on the other hand|however|alternatively|perspective)/.test(lower)) tips.push("Explicitly weigh more than one perspective (e.g. \"On the other hand…\"). Interviewers look for balance.");
      if (!/(in summary|to summarize|overall|in conclusion|ultimately|so in short)/.test(lower)) tips.push("Close with a brief summary of your position so your answer lands cleanly.");
    }
    return { words, wpm, fillers, fillerTotal, coverage, covered, tips };
  }

  // ---------- Router ----------
  // route() runs on every URL change. It tears down the previous page (timers,
  // mic, camera), highlights the matching nav link and calls the right render
  // function. Async pages compare `routeToken` before drawing so a slow
  // response can't overwrite a page the user has already left.
  let routeToken = 0;
  function route() {
    routeToken++;
    cleanup();
    window.scrollTo(0, 0);
    const parts = (location.hash.slice(1) || "/").split("/").filter(Boolean);
    const [view, rawArg] = parts;
    const arg = rawArg && decodeURIComponent(rawArg);
    const navFor = { review: "history", school: "schools", mock: "interview", results: "interview" };
    document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("active", a.dataset.nav === (navFor[view] || view || "home")));
    if (!view) return renderHome();
    if (view === "schools") return renderSchools();
    if (view === "school") return renderSchoolDetail(arg);
    if (view === "questions") return renderBank(arg);
    if (view === "practice") return openPractice(arg);
    if (view === "interview" || view === "mock") return renderInterviewSetup();
    if (view === "results") return renderInterviewResults(arg);
    if (view === "history") return renderHistory();
    if (view === "review") return renderSavedReview(arg);
    renderNotFound();
  }
  window.addEventListener("hashchange", route);
  // Links to the current hash (e.g. "Try again", "Next random") don't fire
  // hashchange, so re-route manually.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && !a.hasAttribute("download") && a.getAttribute("href") === (location.hash || "#/")) { e.preventDefault(); route(); }
  });

  // #/practice/<id>: find the question ("random" picks one) and show the station.
  // AI-written questions might not be cached yet, so ask the server for them.
  async function openPractice(id) {
    const t = routeToken;
    let q = id === "random" ? await pickRandom() : qById(id);
    if (!q && id?.startsWith("ai:")) {
      try { q = await api.req("GET", `/api/questions/${encodeURIComponent(id)}`); aiCache.set(q.id, q); } catch { /* not found */ }
    }
    if (t !== routeToken) return;
    return q ? renderPractice(q) : renderNotFound();
  }

  function renderNotFound() {
    app.innerHTML = `<div class="empty"><h2>Not found</h2><p>That page doesn't exist.</p><a class="btn" href="#/">Go home</a></div>`;
  }

  // ---------- Home ----------
  // ---- Home page ----
  // Number of consecutive days (ending today or yesterday) with at least one answer.
  function streakDays(h) {
    const days = new Set(h.map((s) => new Date(s.date).toDateString()));
    let n = 0; const d = new Date();
    if (!days.has(d.toDateString())) d.setDate(d.getDate() - 1);
    while (days.has(d.toDateString())) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  // Cards describing a school's values (from its focus tags) and the health
  // issues of its state. Used on the home page and the school profile.
  const valuesCard = (school) => `<div class="card"><span class="eyebrow">What ${esc(school.short)} values</span>
    <div class="grid" style="gap:.6rem">${school.tags.map((t) => `<div class="value-card"><b>${esc(FOCUS[t].label)}</b><span>${esc(FOCUS[t].desc)}</span></div>`).join("")}</div></div>`;
  const communityCard = (school) => {
    const st = STATES[school.state];
    return `<div class="card"><span class="eyebrow">Know the community · ${esc(st.n)}</span>
      <ul class="issue-list">${st.issues.map((i) => `<li>${esc(i[0].toUpperCase() + i.slice(1))}</li>`).join("")}</ul>
      <p class="small muted" style="margin:.75rem 0 0">Interviewers often expect you to understand the health challenges of the communities their school serves.</p></div>`;
  };
  const howItWorks = `<section class="section">
      <div class="section-head"><div><span class="eyebrow">How it works</span><h2>A practice rep, start to finish</h2></div></div>
      <div class="grid grid-4 steps">
        <div class="card"><h3>Choose your school</h3><p class="muted small" style="margin:0">Questions adapt to its mission, MD/DO identity and community.</p></div>
        <div class="card"><h3>Prep on the clock</h3><p class="muted small" style="margin:0">Read the prompt and jot notes, just like at the station door.</p></div>
        <div class="card"><h3>Answer out loud</h3><p class="muted small" style="margin:0">Record audio or video while a live transcript captures what you say.</p></div>
        <div class="card"><h3>Get feedback</h3><p class="muted small" style="margin:0">AI feedback, pace, filler words and talking points, all saved to look back on.</p></div>
      </div>
    </section>`;

  // #/ : the home page. Shows the school you're preparing for (or a school
  // search), your stats, the three ways to prepare and topic progress.
  async function renderHome() {
    const t = routeToken;
    let h = [];
    try { h = await getHistory(); } catch (e) { toast(e.message); }
    const school = activeSchool();
    if (school) await loadAiQuestions(school.id);
    if (t !== routeToken) return;
    const practiced = new Set(h.map((s) => s.qid));
    const aiScored = h.filter((s) => s.aiScore != null);
    const sq = schoolQuestions(school);
    const schoolDone = sq.filter((q) => practiced.has(q.id)).length;
    const link = 'style="color:#f1cf7e"';

    const heroLeft = school ? `
        <span class="eyebrow">Preparing for</span>
        <h1>${esc(school.name)}</h1>
        <div class="hero-school-meta">${esc(school.city)}, ${esc(stateName(school.state))}</div>
        <div class="hero-chips">${typeBadges(school)}${school.tags.slice(0, 4).map((tag) => `<span class="badge">${esc(FOCUS[tag].label)}</span>`).join("")}</div>
        <p>${esc(school.mission)}</p>
        <div class="row" style="margin-top:1.25rem">
          <a class="btn primary big" href="#/practice/random">Practice a question</a>
          <a class="btn ghost big" href="#/interview">Start a mock interview</a>
        </div>
        <p class="small" style="margin:1rem 0 0"><a href="#/school/${school.id}" ${link}>View ${esc(school.short)}'s profile</a> · <a href="#/schools" ${link}>Change school</a></p>`
      : `
        <span class="eyebrow">Medical school interview practice</span>
        <h1>Practice for <em>your</em> school's interview.</h1>
        <p>Every medical school serves a different community. Choose yours to practice MMI scenarios and interview questions shaped by its mission, its patients and its state, plus the classics every school asks.</p>
        <div class="school-search">
          <input type="search" id="heroSchool" placeholder="Search ${SCHOOLS.length} MD &amp; DO schools by name, city or state…" autocomplete="off" aria-label="Search medical schools" />
          <div class="search-drop" id="heroDrop" hidden></div>
        </div>
        <p class="small" style="margin:.9rem 0 0"><a href="#/schools" ${link}>Browse all schools</a> · <a href="#/practice/random" ${link}>Skip and practice general questions</a></p>`;

    app.innerHTML = `
      ${resumeBanner()}
      <section class="hero">
        <div>${heroLeft}</div>
        <div class="hero-stats">
          <div class="hero-stat"><div class="num">${h.length}</div><div class="lbl">Answers recorded</div></div>
          <div class="hero-stat"><div class="num">${aiScored.length ? avg(aiScored.map((s) => s.aiScore)).toFixed(1) : "–"}</div><div class="lbl">Average AI score / 5</div></div>
          <div class="hero-stat"><div class="num">${school ? `${schoolDone}/${sq.length}` : practiced.size}</div><div class="lbl">${school ? `${esc(school.short)} questions done` : "Questions practiced"}</div></div>
          <div class="hero-stat"><div class="num">${streakDays(h)}</div><div class="lbl">Day streak</div></div>
        </div>
      </section>

      <section class="section">
        <div class="section-head"><div><span class="eyebrow">Your plan</span><h2>Three ways to prepare</h2></div></div>
        <div class="grid grid-3">
          <a class="card plan-card" href="${school ? `#/school/${school.id}` : "#/schools"}">
            <span class="phase-label">School-specific</span>
            <div class="big-num">${school ? sq.length : SCHOOLS.length}</div>
            <p class="muted small" style="margin:0">${school ? `Questions built around ${esc(school.short)}'s mission and the communities of ${esc(stateName(school.state))}.` : "MD and DO schools, each with tailored questions. Choose yours to unlock them."}</p>
            <span class="go">${school ? "Open school questions →" : "Choose a school →"}</span>
          </a>
          <a class="card plan-card" href="#/questions">
            <span class="phase-label">Interview essentials</span>
            <div class="big-num">${QS.length}</div>
            <p class="muted small" style="margin:0">Questions every school asks: why medicine, ethics, teamwork, health policy and more.</p>
            <span class="go">Browse the question bank →</span>
          </a>
          <a class="card plan-card" href="#/history">
            <span class="phase-label">Look back</span>
            <div class="big-num">${h.length}</div>
            <p class="muted small" style="margin:0">Every answer, recording and piece of AI feedback is saved so you can see how you've grown.</p>
            <span class="go">See your progress →</span>
          </a>
        </div>
      </section>

      ${school ? `<section class="section"><div class="grid grid-2">${valuesCard(school)}${communityCard(school)}</div></section>` : ""}

      <section class="section">
        <div class="section-head"><div><span class="eyebrow">Essentials</span><h2>Practice by topic</h2></div><a href="#/questions">All questions →</a></div>
        <div class="grid grid-3">
          ${CATS.map((c) => {
            const qs = QS.filter((q) => q.category === c.id);
            const done = qs.filter((q) => practiced.has(q.id)).length;
            return `<a class="card cat-card" href="#/questions/${c.id}">
              <h3>${esc(c.name)}</h3>
              <p class="muted small">${esc(c.desc)}</p>
              <div class="count">${done} of ${qs.length} practiced</div>
              <div class="progress"><span style="width:${(done / qs.length) * 100}%"></span></div>
            </a>`;
          }).join("")}
        </div>
      </section>
      ${howItWorks}`;

    bindResumeBanner(app);
    if (!school) bindSchoolSearch(document.getElementById("heroSchool"), document.getElementById("heroDrop"), (s) => { setActiveSchool(s.id); location.hash = `#/school/${s.id}`; });
  }

  // ---------- School search ----------
  // Every word typed must appear somewhere in the school's name, short name,
  // city, state or degree type. Returns at most 12 matches.
  function searchSchools(term) {
    const words = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return SCHOOLS.filter((s) => {
      const hay = `${s.name} ${s.short} ${s.city} ${s.state} ${stateName(s.state)} ${s.type}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    }).slice(0, 12);
  }

  // Wire up a search box + dropdown with keyboard support (arrows, Enter, Esc).
  function bindSchoolSearch(input, drop, onPick) {
    let results = [], hl = 0;
    const draw = () => {
      drop.hidden = !input.value.trim();
      drop.innerHTML = results.length
        ? results.map((s, i) => `<button type="button" data-i="${i}" class="${i === hl ? "hl" : ""}"><span><span class="sd-name">${esc(s.name)}</span><br><span class="sd-meta">${esc(s.city)}, ${esc(stateName(s.state))}</span></span><span class="badge ${s.type === "DO" ? "do" : "md"}">${s.type}</span></button>`).join("")
        : `<div class="empty" style="padding:1rem">No schools match "${esc(input.value)}".</div>`;
    };
    input.addEventListener("input", () => { results = searchSchools(input.value); hl = 0; draw(); });
    input.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { hl = Math.min(hl + 1, results.length - 1); draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { hl = Math.max(hl - 1, 0); draw(); e.preventDefault(); }
      else if (e.key === "Enter" && results[hl]) { e.preventDefault(); onPick(results[hl]); }
      else if (e.key === "Escape") drop.hidden = true;
    });
    drop.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) onPick(results[+b.dataset.i]); });
    const outside = (e) => { if (!drop.contains(e.target) && e.target !== input) drop.hidden = true; };
    document.addEventListener("click", outside);
    onTeardown(() => document.removeEventListener("click", outside));
    input.focus();
  }

  // ---------- Schools directory ----------
  // #/schools: the directory, with search and filters for state, MD/DO and
  // mission focus. `st` holds the current filters; draw() re-renders the grid.
  function renderSchools() {
    const st = { q: "", state: "all", type: "all", focus: "all" };
    const states = [...new Set(SCHOOLS.map((s) => s.state))].sort((a, b) => stateName(a).localeCompare(stateName(b)));
    app.innerHTML = `
      <div class="section-head"><div><span class="eyebrow">${SCHOOLS.length} U.S. medical schools</span><h1>Find your school</h1>
        <p class="muted" style="margin:0;max-width:680px">Choose the school you're interviewing at. Its mission, MD or DO identity and the communities of its state shape the questions you'll practice.</p></div></div>
      <div class="card">
        <div class="school-filters">
          <input type="search" id="sq" placeholder="Search by name, city or state…" aria-label="Search schools" />
          <select id="sstate" aria-label="State"><option value="all">All states</option>${states.map((c) => `<option value="${c}">${esc(stateName(c))} (${SCHOOLS.filter((s) => s.state === c).length})</option>`).join("")}</select>
          <select id="stype" aria-label="Degree"><option value="all">MD &amp; DO</option><option value="MD">MD only</option><option value="DO">DO only</option></select>
          <select id="sfocus" aria-label="Mission focus"><option value="all">Any mission focus</option>${Object.entries(FOCUS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join("")}</select>
        </div>
      </div>
      <div class="result-count" id="scount"></div>
      <div class="school-grid" id="sgrid"></div>
      <p class="disclaimer">School profiles are short summaries written for interview practice. Missions, programs and interview formats change, so always check the school's own website and your interview invitation.</p>`;

    const grid = document.getElementById("sgrid");
    function draw() {
      const active = getSettings().activeSchool;
      const words = st.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const list = SCHOOLS.filter((s) => (st.state === "all" || s.state === st.state)
        && (st.type === "all" || s.type === st.type)
        && (st.focus === "all" || s.tags.includes(st.focus))
        && words.every((w) => `${s.name} ${s.short} ${s.city} ${stateName(s.state)}`.toLowerCase().includes(w)))
        .sort((a, b) => (b.id === active) - (a.id === active) || stateName(a.state).localeCompare(stateName(b.state)) || a.name.localeCompare(b.name));
      document.getElementById("scount").textContent = `${list.length} school${list.length === 1 ? "" : "s"} · ${list.filter((s) => s.type === "MD").length} MD, ${list.filter((s) => s.type === "DO").length} DO`;
      grid.innerHTML = list.length ? list.map((s) => `
        <article class="card school-card ${s.id === active ? "active" : ""}">
          <div class="row" style="gap:.35rem">${typeBadges(s)}${s.id === active ? `<span class="badge school">Your school</span>` : ""}</div>
          <h3>${esc(s.name)}</h3>
          <div class="loc">${esc(s.city)}, ${esc(stateName(s.state))}</div>
          <p class="mission">${esc(s.mission)}</p>
          ${focusChips(s, 4)}
          <div class="actions">
            <button class="btn sm ${s.id === active ? "accent" : "primary"}" data-pick="${s.id}">${s.id === active ? "Open" : "Prepare for this school"}</button>
            <a class="btn sm" href="#/school/${s.id}">Profile</a>
          </div>
        </article>`).join("") : `<div class="card empty" style="grid-column:1/-1">No schools match these filters.</div>`;
    }
    grid.addEventListener("click", (e) => {
      const b = e.target.closest("[data-pick]");
      if (b) { setActiveSchool(b.dataset.pick); location.hash = `#/school/${b.dataset.pick}`; }
    });
    const bind = (id, key, ev = "change") => document.getElementById(id).addEventListener(ev, (e) => { st[key] = e.target.value; draw(); });
    bind("sq", "q", "input"); bind("sstate", "state"); bind("stype", "type"); bind("sfocus", "focus");
    draw();
  }

  // ---------- School profile ----------
  // #/school/<id>: one school's profile, its values, its state's community
  // issues and its practice questions grouped by theme. The "Generate 5 more
  // with AI" button asks the server to write new questions for this school.
  async function renderSchoolDetail(id) {
    const school = schoolById(id);
    if (!school) return renderNotFound();
    const t = routeToken;
    loading();
    const [hist] = await Promise.all([getHistory().catch(() => []), loadAiQuestions(school.id)]);
    if (t !== routeToken) return;
    const counts = {};
    hist.forEach((s) => (counts[s.qid] = (counts[s.qid] || 0) + 1));
    const isActive = getSettings().activeSchool === school.id;
    const st = STATES[school.state];

    app.innerHTML = `
      <a href="#/schools" class="small">← All schools</a>
      <section class="card school-hero ${school.type === "DO" ? "do" : ""}" style="margin-top:.75rem">
        <div>
          <div class="row" style="gap:.35rem">${typeBadges(school)}</div>
          <h1 style="margin:.6rem 0 .2rem">${esc(school.name)}</h1>
          <div class="muted">${esc(school.city)}, ${esc(st.n)}</div>
          <p style="margin:.9rem 0 0;font-size:1.05rem;max-width:720px">${esc(school.mission)}</p>
          <p class="disclaimer">This is a short summary for practice. Check ${esc(school.short)}'s website for its current mission, programs and interview format.</p>
        </div>
        <div class="hero-actions">
          ${isActive ? `<span class="badge school" style="justify-content:center;padding:.55rem;font-size:.85rem">✓ This is your school</span>` : `<button class="btn accent" id="setSchool">Make this my school</button>`}
          <button class="btn primary" id="practiceSchool">Practice a ${esc(school.short)} question</button>
          <button class="btn" id="mockSchool">Mock interview for ${esc(school.short)}</button>
        </div>
      </section>
      <div class="grid grid-2 section" style="margin-top:1.5rem">${valuesCard(school)}${communityCard(school)}</div>
      <section class="section">
        <div class="section-head">
          <div><span class="eyebrow">Practice</span><h2>${esc(school.short)} questions</h2></div>
          <button class="btn clay" id="genAi">Generate 5 more with AI</button>
        </div>
        <div id="qgroups"></div>
      </section>`;

    const groupsEl = document.getElementById("qgroups");
    function draw() {
      const all = schoolQuestions(school);
      const favs = getFavs();
      const groups = [
        { title: `Why ${school.short}? Fit and motivation`, items: all.filter((q) => !q.ai && ["general", "osteo"].includes(q.focus)) },
        { title: `${st.n} and its communities`, items: all.filter((q) => !q.ai && q.focus === "state") },
        { title: "Scenarios from the school's mission", items: all.filter((q) => !q.ai && !["general", "osteo", "state"].includes(q.focus)) },
        { title: `Written by AI for ${school.short}`, items: all.filter((q) => q.ai), ai: true },
        { title: "Asked at every school", items: ["m1", "m3", "p1", "p2", "m6"].map(qById).filter(Boolean), note: "Classic questions you should be ready for anywhere." },
      ];
      groupsEl.innerHTML = groups.map((g) => (g.items.length || g.ai) ? `
        <div class="q-group">
          <h3>${esc(g.title)} <span class="badge">${g.items.length}</span></h3>
          ${g.note ? `<p class="muted small">${esc(g.note)}</p>` : ""}
          ${g.ai && !g.items.length ? `<p class="muted small">None yet. Click <b>Generate 5 more with AI</b> to get fresh scenarios written for ${esc(school.short)}'s mission and community.</p>` : ""}
          <div class="q-list">${g.items.map((q) => questionCard(q, counts, favs)).join("")}</div>
        </div>` : "").join("");
    }
    draw();
    groupsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-star]"); if (b) { toggleFav(b.dataset.star); draw(); } });

    const makeActive = () => { if (getSettings().activeSchool !== school.id) { setActiveSchool(school.id); toast(`${school.short} is now your school.`); } };
    document.getElementById("setSchool")?.addEventListener("click", () => { makeActive(); route(); });
    document.getElementById("practiceSchool").onclick = () => { makeActive(); location.hash = `#/practice/${encodeURIComponent(shuffle(schoolQuestions(school))[0].id)}`; };
    document.getElementById("mockSchool").onclick = () => { makeActive(); location.hash = "#/interview"; };
    const gen = document.getElementById("genAi");
    gen.onclick = async () => {
      gen.disabled = true;
      gen.innerHTML = `<span class="spinner"></span> Writing questions…`;
      try {
        const list = await api.req("POST", `/api/schools/${school.id}/questions`);
        list.forEach((q) => aiCache.set(q.id, q));
        if (document.body.contains(groupsEl)) { draw(); toast(`Added ${list.length} new ${school.short} questions.`); }
      } catch (e) {
        toast(e.message);
      } finally {
        gen.disabled = false; gen.textContent = "Generate 5 more with AI";
      }
    };
  }

  // ---------- Question bank ----------
  // #/questions(/<category>): the searchable question bank. With a school chosen
  // its questions appear first under their own tab.
  async function renderBank(initialCat) {
    const school = activeSchool();
    const state = { q: "", cat: initialCat || (school ? "school" : "all"), type: "all", favs: false };
    const counts = {};
    const t = routeToken;
    const [hist] = await Promise.all([getHistory().catch(() => []), school ? loadAiQuestions(school.id) : null]);
    if (t !== routeToken) return;
    hist.forEach((s) => (counts[s.qid] = (counts[s.qid] || 0) + 1));
    const pool = () => [...schoolQuestions(school), ...QS];

    app.innerHTML = `
      <div class="section-head">
        <div><span class="eyebrow">Question bank</span><h1>Questions</h1>
          <p class="muted" style="margin:0">${QS.length} essential questions${school ? ` plus ${schoolQuestions(school).length} written for ${esc(school.short)}` : ""}.</p></div>
        <a class="btn primary" href="#/practice/random">Random question</a>
      </div>
      <div class="card">
        <div class="filters">
          <input type="search" id="search" placeholder="Search questions…" aria-label="Search questions" />
          <select id="type" aria-label="Question type"><option value="all">All formats</option><option value="mmi">MMI</option><option value="traditional">Traditional</option></select>
          <label class="row small" style="gap:.4rem"><input type="checkbox" id="favs" /> Starred only</label>
          <button class="btn sm" id="randFiltered">Random from filter</button>
        </div>
        <div class="chips" id="chips"></div>
        ${school ? "" : `<p class="small muted" style="margin:.9rem 0 0"><a href="#/schools">Choose your school</a> to add questions tailored to its mission and community.</p>`}
      </div>
      <div class="q-list section" id="list" style="margin-top:1.25rem"></div>`;

    const chips = document.getElementById("chips");
    const list = document.getElementById("list");
    const filtered = () => {
      const favs = getFavs();
      const term = state.q.toLowerCase();
      return pool().filter((q) => (state.cat === "all" || q.category === state.cat)
        && (state.type === "all" || q.type === state.type)
        && (!state.favs || favs.has(q.id))
        && (!term || q.text.toLowerCase().includes(term)));
    };
    function draw() {
      const tabs = [...(school ? [{ id: "school", name: `${school.short} questions`, cls: "school-tab" }] : []), { id: "all", name: "All" }, ...CATS];
      chips.innerHTML = tabs.map((c) => `<button class="chip ${c.cls || ""} ${state.cat === c.id ? "active" : ""}" data-cat="${c.id}">${esc(c.name)}</button>`).join("");
      const favs = getFavs();
      const items = filtered();
      list.innerHTML = items.length ? items.map((q) => questionCard(q, counts, favs)).join("") : `<div class="card empty">No questions match these filters.</div>`;
    }
    chips.addEventListener("click", (e) => { const b = e.target.closest("[data-cat]"); if (b) { state.cat = b.dataset.cat; draw(); } });
    list.addEventListener("click", (e) => { const b = e.target.closest("[data-star]"); if (b) { toggleFav(b.dataset.star); draw(); } });
    document.getElementById("search").addEventListener("input", (e) => { state.q = e.target.value; draw(); });
    document.getElementById("type").addEventListener("change", (e) => { state.type = e.target.value; draw(); });
    document.getElementById("favs").addEventListener("change", (e) => { state.favs = e.target.checked; draw(); });
    document.getElementById("randFiltered").addEventListener("click", () => {
      const items = filtered();
      if (!items.length) return toast("No questions match the current filters.");
      location.hash = `#/practice/${encodeURIComponent(shuffle(items)[0].id)}`;
    });
    draw();
  }

  // ---------- Practice & interview station ----------
  // A station runs like a real interview: the interviewer asks (aloud and then on screen),
  // you get thinking time, you answer, and the interviewer may ask follow-ups based on what you said.
  // Helpers for the station settings form.
  const timeOptions = (vals, cur) => vals.map((v) => `<option value="${v}" ${v === cur ? "selected" : ""}>${v === 0 ? "None" : fmt(v)}</option>`).join("");
  const MAX_FOLLOW_UPS = 2;
  const canSpeak = "speechSynthesis" in window;

  // Build the settings a station runs with. Speech features are switched off
  // automatically when the browser doesn't support them.
  const stationCfgFromSettings = () => {
    const s = getSettings();
    return { prep: s.prep, station: s.station, timers: s.timers, speak: s.speak && canSpeak, smallTalk: s.smallTalk, voiceName: s.voiceName, voiceVolume: s.voiceVolume, voiceRate: s.voiceRate, recMode: s.recMode, transcript: s.transcript && !!SR };
  };

  // The settings form, shared by single practice and the interview setup page.
  // Each input has data-cfg="<setting name>" so bindSettingsControls can save
  // any change without a handler per input.
  function settingsControls(cfg) {
    return `
      <label class="field">Thinking time<select data-cfg="prep">${timeOptions([0, 30, 60, 90, 120], cfg.prep)}</select></label>
      <label class="field">Time per question<select data-cfg="station">${timeOptions([180, 300, 360, 420, 480, 600], cfg.station)}</select></label>
      <label class="field">Recording<select data-cfg="recMode">
        <option value="off" ${cfg.recMode === "off" ? "selected" : ""}>Off</option>
        <option value="audio" ${cfg.recMode === "audio" ? "selected" : ""}>Audio</option>
        <option value="video" ${cfg.recMode === "video" ? "selected" : ""}>Video + audio</option>
      </select></label>
      <label class="row small" style="gap:.45rem"><input type="checkbox" data-cfg="timers" ${cfg.timers ? "checked" : ""} /> Show timers</label>
      <label class="row small" style="gap:.45rem"><input type="checkbox" data-cfg="speak" ${cfg.speak ? "checked" : ""} ${canSpeak ? "" : "disabled"} /> Interviewer reads questions aloud${canSpeak ? "" : " (not supported)"}</label>
      ${canSpeak ? `<div class="voice-settings">
        <label class="field">Interviewer voice<select data-cfg="voiceName" data-voice-list><option value="">Automatic (natural voice)</option></select></label>
        <div class="voice-row">
          <label class="field">Volume <span class="small muted" data-vol-label>${Math.round((cfg.voiceVolume ?? 0.9) * 100)}%</span><input type="range" min="0.2" max="1" step="0.05" value="${cfg.voiceVolume ?? 0.9}" data-cfg="voiceVolume" /></label>
          <label class="field">Speed<select data-cfg="voiceRate">${[[0.85, "Slower"], [0.95, "Relaxed"], [1, "Normal"], [1.1, "Brisk"]].map(([v, l]) => `<option value="${v}" ${+cfg.voiceRate === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        </div>
        <button type="button" class="btn sm" data-test-voice>▶ Test voice</button>
      </div>` : ""}
      <label class="row small" style="gap:.45rem"><input type="checkbox" data-cfg="smallTalk" ${cfg.smallTalk ? "checked" : ""} /> Interviewer small talk (greetings and a short reaction before each follow-up)</label>
      <label class="row small" style="gap:.45rem"><input type="checkbox" data-cfg="transcript" ${cfg.transcript ? "checked" : ""} ${SR ? "" : "disabled"} /> Show live transcript while you speak${SR ? "" : " (use Chrome or Edge)"}</label>
      <p class="small muted" style="margin:0">With recording on, each answer is transcribed from the recording and reviewed by AI right after you finish.</p>`;
  }
  const NUMERIC_SETTINGS = new Set(["prep", "station", "voiceVolume", "voiceRate"]);
  function bindSettingsControls(root, cfg, persist = true) {
    // Fill the voice list once the browser has loaded its voices.
    const voiceSel = root.querySelector("[data-voice-list]");
    // Natural voices first, then the browser's own voices.
    if (voiceSel) Promise.all([natural.voices.length ? natural : checkNaturalVoices(), loadVoices()]).then(([nat, all]) => {
      const opt = (value, label) => `<option value="${esc(value)}" ${value === cfg.voiceName ? "selected" : ""}>${esc(label)}</option>`;
      voiceSel.insertAdjacentHTML("beforeend",
        (nat.voices.length ? `<optgroup label="Natural voices${nat.ready ? "" : " (loading…)"}">${nat.voices.map((v) => opt(NATURAL + v.id, `${v.name}: ${v.desc}`)).join("")}</optgroup>` : "")
        + `<optgroup label="Computer voices (more robotic)">${englishVoices(all).map((v) => opt(v.name, `${v.name} (${v.lang})${v.localService ? "" : " · online"}`)).join("")}</optgroup>`);
    });
    root.querySelector("[data-test-voice]")?.addEventListener("click", () =>
      speakText("Hello, and thanks for coming in today. Let's begin with your first question.", { ...cfg, speak: true }));
    root.querySelectorAll('input[type="range"][data-cfg]').forEach((el) => el.addEventListener("input", () => {
      root.querySelector("[data-vol-label]").textContent = `${Math.round(+el.value * 100)}%`;
    }));
    root.querySelectorAll("[data-cfg]").forEach((el) => el.addEventListener("change", () => {
      const k = el.dataset.cfg;
      // Checkboxes give true/false; number settings are converted from text.
      cfg[k] = el.type === "checkbox" ? el.checked : NUMERIC_SETTINGS.has(k) ? +el.value : el.value;
      if (k === "voiceVolume") root.querySelector("[data-vol-label]").textContent = `${Math.round(cfg[k] * 100)}%`;
      if (persist) saveSettings({ [k]: cfg[k] });
    }));
  }

  // The page for one question. Used both for single practice and as one step
  // of a mock interview (ctx.interview is set then, and the settings are fixed
  // for the whole interview). Clicking the start button runs the station.
  function renderPractice(q, ctx = {}) {
    const iv = ctx.interview;
    const cfg = ctx.cfg ? { ...ctx.cfg } : stationCfgFromSettings();
    const school = schoolById(q.school || ctx.schoolId) || (iv ? null : activeSchool());
    const backHref = q.school ? `#/school/${q.school}` : `#/questions/${q.category}`;
    const header = iv
      ? `<div class="section-head"><div><span class="eyebrow">Interview${school ? ` · ${esc(school.short)}` : ""}</span><h1>Question ${iv.index + 1} <span class="muted" style="font-size:1.2rem">of ${iv.total}</span></h1></div>
           <button class="btn danger" id="stopInterview">Stop interview</button></div>`
      : `<div class="section-head"><div><a href="${backHref}" class="small">← ${esc(q.school ? schoolById(q.school)?.short || "School" : catName(q.category))}</a><h1 style="margin-top:.25rem">Practice</h1></div></div>`;

    app.innerHTML = `${header}
      <div class="practice">
        <aside class="card practice-side stack">
          <div class="row" style="gap:.35rem">${questionBadges(q)}</div>
          ${school ? `<div class="school-context"><b>${esc(school.short)}</b><div>${esc(school.mission)}</div><div class="muted" style="margin-top:.35rem">Where it fits, connect your answer to this mission.</div></div>` : ""}
          ${iv ? `<p class="small muted" style="margin:0">Thinking ${cfg.prep ? fmt(cfg.prep) : "off"} · ${fmt(cfg.station)} per question · up to ${MAX_FOLLOW_UPS} follow-ups</p>` : settingsControls(cfg)}
        </aside>
        <section class="card stack" id="stage">
          <div class="interviewer">
            <div class="avatar" aria-hidden="true">${INTERVIEWER_SVG}</div>
            <div class="bubble">${iv && iv.index > 0 ? "Ready for the next question?" : "Hello, and thanks for coming in today. When you're ready, I'll ask you a question."}
              <div class="small muted" style="margin-top:.35rem">${cfg.speak ? "I'll read it aloud, and it'll appear on screen once I've asked it." : "The question will appear on screen."} ${cfg.prep ? `You'll have ${fmt(cfg.prep)} to think, then ` : "Then "}${cfg.timers ? `${fmt(cfg.station)} for your answer and any follow-ups.` : "you can take as long as you need."}</div>
            </div>
          </div>
          <button class="btn primary big" id="begin">${iv ? "Ask me the question" : "Start the question"}</button>
        </section>
      </div>`;

    if (!iv) bindSettingsControls(app.querySelector(".practice-side"), cfg);
    else document.getElementById("stopInterview").onclick = () => iv.onStop();
    // Get the interviewer's first lines ready while you read this page, so
    // speaking starts right away when you click.
    const leadIn = leadInFor(ctx);
    if (cfg.smallTalk) prefetchSpeech(leadIn, cfg);
    prefetchSpeech(q.text, cfg);
    document.getElementById("begin").onclick = async () => {
      app.querySelectorAll(".practice-side [data-cfg], .practice-side [data-test-voice]").forEach((el) => (el.disabled = true));
      const result = await runStation(q, cfg, { ...ctx, leadIn }, school);
      if (!result) return; // stopped or navigated away
      if (iv) iv.onComplete(result.session, result.blob);
      else renderProcessing(result.session, result.blob, {
        onDone: (r) => renderReview(r.session, r.blob, q, { feedback: r.feedback ? [r.feedback] : [] }),
        doneLabel: "Continue to review",
      });
    };
  }

  // The interviewer's avatar, drawn inline so no image file is needed.
  const INTERVIEWER_SVG = `<svg viewBox="0 0 64 64" width="56" height="56"><circle cx="32" cy="32" r="32" fill="#e6eddb"/><circle cx="32" cy="26" r="11" fill="#a35f38"/><path d="M12 56c3-11 11-16 20-16s17 5 20 16" fill="#4a6b3a"/><path d="M26 44l6 7 6-7" fill="none" stroke="#f8ecca" stroke-width="2.5" stroke-linecap="round"/></svg>`;

  // ---- Interviewer personality ----
  // Short human touches so the interviewer feels less like a machine. The
  // reaction to each answer normally comes from Claude (it refers to what you
  // said); these canned lines are used when AI isn't available.
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const LEAD_INS = {
    first: [
      "It's nice to meet you, and thanks for making the trip in today. Let's dive right in.",
      "Thanks for coming in. I always enjoy these conversations, so let's get started.",
      "Welcome! Make yourself comfortable. I'll start with this one.",
    ],
    next: [
      "Alright, let's switch gears a little.",
      "Okay, here's something a bit different.",
      "Thank you. I'd like to ask you about something else now.",
      "Let's move on. I'm curious how you'll approach this next one.",
    ],
    single: ["Okay, here's your question.", "Alright, let's begin. Here's the question.", "Whenever you're ready. Here it is."],
  };
  // Used before a prepared follow-up when the AI isn't available.
  const FALLBACK_REACTIONS = [
    "Thank you. I'd like to dig into that a little more.",
    "Okay, let me build on that.",
    "Thanks. I have a follow-up for you.",
    "Interesting. Let me ask you something related.",
  ];
  const leadInFor = (ctx) => pick(!ctx.interview ? LEAD_INS.single : ctx.interview.index === 0 ? LEAD_INS.first : LEAD_INS.next);
  // Show a line in the speech bubble and say it (or pause briefly so it can be read).
  async function interviewerSays(bubble, text, cfg) {
    bubble(esc(text));
    if (cfg.speak) await speakText(text, cfg);
    else await new Promise((r) => setTimeout(r, Math.min(3500, 900 + text.length * 25)));
  }

  // ---- Interviewer voice ----
  // Two kinds of voice:
  //  * Natural voices (default): the server generates speech with Kokoro, a
  //    neural voice model running on this computer, and the browser plays it.
  //    It sounds far more human than the built-in voices and works offline.
  //  * The browser's built-in voices (speech synthesis): used when you pick one,
  //    or automatically while the natural voice is loading or if it fails.
  //
  // Notes on the built-in voices, which could sound choppy or uneven:
  //  * Voices load late, so the first line could use a different voice (and
  //    loudness) than later ones. We wait for the voice list, choose ONE voice and
  //    reuse it for every line.
  //  * "Google ..." voices in Chrome stream over the network and stutter. Voices
  //    installed on the computer (localService) are preferred.
  //  * Chrome cuts off or stalls single utterances longer than ~15 seconds, so
  //    long scenarios are split into sentence-sized chunks and queued.
  //  * Lines were cancelled mid-sentence when a fixed timer guessed they had
  //    finished. Now we watch speechSynthesis.speaking to know when speech ends.
  // Settings: voiceName ("" = automatic), voiceVolume (0-1), voiceRate (speed).

  // Novelty voices bundled with macOS that shouldn't play an interviewer.
  const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|junior|ralph|fred|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i;
  let voicesReady = null;
  // Resolves with the list of voices once the browser has loaded them (max 1.5 s).
  function loadVoices() {
    if (!canSpeak) return Promise.resolve([]);
    voicesReady = voicesReady || new Promise((resolve) => {
      const done = () => { const v = speechSynthesis.getVoices(); if (v.length) { resolve(v); return true; } return false; };
      if (done()) return;
      speechSynthesis.addEventListener("voiceschanged", done, { once: true });
      setTimeout(() => resolve(speechSynthesis.getVoices()), 1500);
    });
    return voicesReady;
  }
  // English voices suitable for the interviewer, best first.
  function englishVoices(all) {
    const score = (v) => (v.localService ? 4 : 0) + (/en-US/i.test(v.lang) ? 2 : 0)
      + (/premium|enhanced|natural|neural/i.test(v.name) ? 3 : 0)
      + (/samantha|ava|allison|aria|jenny|guy|zira|daniel|karen|moira|tessa|serena/i.test(v.name) ? 1 : 0)
      - (/google/i.test(v.name) ? 2 : 0);
    return all.filter((v) => /^en/i.test(v.lang) && !NOVELTY.test(v.name)).sort((a, b) => score(b) - score(a));
  }
  async function chooseVoice(cfg) {
    const list = englishVoices(await loadVoices());
    return list.find((v) => v.name === cfg.voiceName) || list[0] || null; // a natural-voice name just falls back to the best
  }
  // Split text into chunks of whole sentences, each at most ~180 characters.
  function speechChunks(text) {
    const sentences = String(text).replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]*["')\]]*\s*/g) || [];
    const chunks = [];
    for (const sentence of sentences) {
      const last = chunks[chunks.length - 1];
      if (last && (last + sentence).length <= 180) chunks[chunks.length - 1] = last + sentence;
      else if (sentence.length <= 180) chunks.push(sentence);
      else chunks.push(...(sentence.match(/.{1,180}(\s|$)/g) || [sentence])); // very long sentence: split at spaces
    }
    return chunks.map((c) => c.trim()).filter(Boolean);
  }

  // ---- Natural voices (Kokoro, generated by the server) ----
  const NATURAL = "kokoro:";
  const DEFAULT_NATURAL = "af_heart";
  // What the server offers: { ready, voices: [{ id, name, desc }] }. Checked at
  // start-up and every 10 seconds until the voice model has loaded.
  let natural = { ready: false, voices: [] };
  async function checkNaturalVoices() {
    try { natural = await api.req("GET", "/api/tts/voices"); } catch { /* server too old or not running */ }
    if (!natural.ready && natural.voices.length) setTimeout(checkNaturalVoices, 10000);
    return natural;
  }

  // Which voice to use for these settings. Synchronous on purpose: speakText
  // must start its audio requests before its first await, so lines asked for
  // one after another are generated (and played) in that order.
  function voiceEngine(cfg) {
    const name = cfg.voiceName || "";
    const wanted = name.startsWith(NATURAL) ? name.slice(NATURAL.length) : name === "" ? DEFAULT_NATURAL : null;
    if (wanted && natural.ready && natural.voices.some((v) => v.id === wanted)) return { natural: wanted };
    return { natural: null }; // a browser voice (the named one, or the best available)
  }

  // Audio plays through one shared AudioContext. Browsers only let it start
  // after a click, so it's created/resumed on the first click anywhere.
  // (audioCtx is shared with beep(), defined near the top.)
  const getAudioCtx = () => (audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)());
  document.addEventListener("pointerdown", () => { const c = getAudioCtx(); if (c.state === "suspended") c.resume(); }, true);

  // Split text for the natural voice: whole sentences, long ones split at
  // commas, and a short first piece so speaking starts quickly.
  function naturalChunks(text) {
    const sentences = (String(text).replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]*["')\]]*\s*/g) || [])
      .flatMap((x) => (x.length <= 160 ? [x] : x.match(/[^,;:]+[,;:]?\s*/g) || [x]))
      .map((x) => x.trim()).filter(Boolean);
    const chunks = [];
    for (const x of sentences) {
      const last = chunks[chunks.length - 1];
      if (chunks.length > 1 && (last + " " + x).length <= 160) chunks[chunks.length - 1] = last + " " + x;
      else chunks.push(x);
    }
    return chunks;
  }

  // Generated audio, kept so a line asked for early (prefetched) plays at once.
  const speechCache = new Map();
  function fetchSpeech(chunk, voice, speed) {
    const key = `${voice}|${speed}|${chunk}`;
    if (speechCache.has(key)) return speechCache.get(key);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000); // don't wait forever (e.g. the model is still downloading)
    const job = fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: chunk, voice, speed }), signal: ctrl.signal })
      .then((r) => (r.ok ? r.arrayBuffer() : r.json().catch(() => ({})).then((d) => Promise.reject(new Error(d.error || `Voice request failed (${r.status})`)))))
      .then((buf) => getAudioCtx().decodeAudioData(buf))
      .finally(() => clearTimeout(timer));
    job.catch(() => speechCache.delete(key));
    speechCache.set(key, job);
    if (speechCache.size > 80) speechCache.delete(speechCache.keys().next().value);
    return job;
  }
  // Start generating a line now so it's ready when it's needed.
  function prefetchSpeech(text, cfg) {
    const { natural: voice } = voiceEngine(cfg);
    if (!cfg.speak || !voice || !text) return;
    naturalChunks(text).forEach((c) => fetchSpeech(c, voice, cfg.voiceRate || 1).catch(() => {}));
  }

  // The line currently being spoken by the natural voice, so it can be stopped.
  let nowSpeaking = null;
  function stopSpeaking() {
    nowSpeaking?.stop();
    if (canSpeak && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  }
  // Play `text` with a natural voice, piece by piece (each piece is generated
  // while the one before it plays). Resolves with the text that couldn't be
  // spoken if something failed (so it can be read by a browser voice), or "".
  async function speakNatural(text, voice, cfg) {
    const chunks = naturalChunks(text);
    const speed = cfg.voiceRate || 1;
    const audio = chunks.map((c) => fetchSpeech(c, voice, speed)); // ask for every piece now, in order
    audio.forEach((p) => p.catch(() => {}));
    const ctx = getAudioCtx();
    if (ctx.state !== "running") await Promise.race([ctx.resume(), sleepMs(600)]);
    if (ctx.state !== "running") return text; // the browser won't play audio yet
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1, Math.max(0, cfg.voiceVolume ?? 0.9));
    gain.connect(ctx.destination);
    let stopped = false, source = null, wake = null;
    const me = { stop() { stopped = true; try { source?.stop(); } catch { /* already stopped */ } wake?.(); } };
    nowSpeaking = me;
    try {
      for (let i = 0; i < chunks.length; i++) {
        let buffer;
        try { buffer = await audio[i]; } catch (e) { console.warn("Natural voice failed:", e.message); return stopped ? "" : chunks.slice(i).join(" "); }
        if (stopped) return "";
        await new Promise((resolve) => {
          wake = resolve;
          source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(gain);
          source.onended = resolve;
          source.start();
          setTimeout(resolve, buffer.duration * 1000 + 1500); // safety net if "ended" never fires
        });
        if (stopped) return "";
      }
      return "";
    } finally {
      if (nowSpeaking === me) nowSpeaking = null;
      gain.disconnect();
    }
  }

  // Read text aloud. Resolves when the whole text has been spoken (or straight
  // away if speaking is off) so the caller can await it. Uses the natural voice
  // when it's selected and ready; otherwise (or if it fails) a browser voice.
  async function speakText(text, cfg) {
    if (!cfg.speak || !text) return;
    stopSpeaking(); // never talk over ourselves
    const { natural: naturalVoice } = voiceEngine(cfg);
    if (naturalVoice) {
      text = await speakNatural(text, naturalVoice, cfg);
      if (!text) return;
    }
    if (!canSpeak) return;
    const voice = await chooseVoice(cfg);
    // Only cancel if something is still talking (e.g. after leaving a page).
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    if (speechSynthesis.paused) speechSynthesis.resume();
    const chunks = speechChunks(text);
    await new Promise((resolve) => {
      let finished = false, quietSince = 0;
      const finish = () => { if (!finished) { finished = true; clearInterval(watch); resolve(); } };
      chunks.forEach((chunk, i) => {
        const u = new SpeechSynthesisUtterance(chunk);
        if (voice) { u.voice = voice; u.lang = voice.lang; }
        u.volume = Math.min(1, Math.max(0, cfg.voiceVolume ?? 0.9));
        u.rate = cfg.voiceRate || 1;
        u.pitch = 1;
        if (i === chunks.length - 1) u.onend = finish;
        u.onerror = (e) => { if (e.error !== "interrupted" && e.error !== "canceled") console.warn("Speech error:", e.error); if (i === chunks.length - 1) finish(); };
        speechSynthesis.speak(u);
      });
      // Safety net for browsers that never fire onend: finish once nothing has
      // been speaking for a moment, or after a generous maximum.
      const started = Date.now();
      const maxMs = 8000 + text.length * 120 / (cfg.voiceRate || 1);
      const watch = setInterval(() => {
        const busy = speechSynthesis.speaking || speechSynthesis.pending;
        if (busy) quietSince = 0; else quietSince = quietSince || Date.now();
        if ((quietSince && Date.now() - quietSince > 600 && Date.now() - started > 1000) || Date.now() - started > maxMs) finish();
      }, 200);
    });
  }

  // A pausable countdown that can switch to a count-up display when timers are turned off.
  // A clock that can start, pause and resume, keeping track of time used.
  // With timers on it counts down and calls onExpire at zero; with timers off it
  // shows time elapsed and never expires. Only the active clock draws on the ring.
  function makeClock(total, view) {
    let used = 0, startedAt = null, timer = null;
    const self = {
      total, onExpire: null,
      elapsed: () => used + (startedAt ? (Date.now() - startedAt) / 1000 : 0),
      remaining: () => total - self.elapsed(),
      render() {
        if (view.active !== self) return;
        if (view.cfg.timers) setRing(view.ring, Math.ceil(Math.max(0, self.remaining())), total);
        else setRingElapsed(view.ring, self.elapsed());
      },
      tick() {
        self.render();
        if (view.cfg.timers && startedAt && self.remaining() <= 0) { self.pause(); self.onExpire?.(); }
      },
      start() { view.active = self; if (startedAt) return; startedAt = Date.now(); timer = setInterval(self.tick, 250); self.tick(); },
      pause() { if (!startedAt) return; used += (Date.now() - startedAt) / 1000; startedAt = null; clearInterval(timer); self.render(); },
      get running() { return !!startedAt; },
    };
    onTeardown(() => clearInterval(timer));
    return self;
  }
  // Count-up display used when timers are off.
  function setRingElapsed(el, sec) {
    el.querySelector(".ring-fg").style.strokeDashoffset = 0;
    el.querySelector(".ring-time").textContent = fmt(sec);
    el.classList.remove("warn", "danger");
    el.classList.add("off");
  }

  // runStation runs one question from start to finish and returns
  // { session, blob } (blob = the recording), or null if the user left.
  //   0. get mic/camera permission (optional)
  //   1. the interviewer asks; the question then appears on screen
  //   2. thinking time with a notes box
  //   3. the answer, with live transcript and recording
  //   4. ask the server whether a follow-up is warranted; if so, go back to 3
  //   5. wrap up: save the session and upload the recording
  // `alive` turns false if the user navigates away, so every await is followed
  // by a check that stops the function cleanly.
  async function runStation(q, cfg, ctx, school) {
    const stage = document.getElementById("stage");
    let alive = true;
    onTeardown(() => { alive = false; stopSpeaking(); });

    let stream = null;
    if (cfg.recMode !== "off") {
      stage.innerHTML = `<p class="muted">Requesting microphone${cfg.recMode === "video" ? " and camera" : ""} access…</p>`;
      try {
        // Echo cancellation is off because on some systems (notably macOS) it
        // turns down other audio, making the interviewer's voice quiet or
        // choppy. Recording is paused while the interviewer talks, so the
        // voice isn't recorded anyway.
        const audio = { echoCancellation: false, noiseSuppression: true, autoGainControl: true };
        stream = await navigator.mediaDevices.getUserMedia({ audio, video: cfg.recMode === "video" ? { width: 640, height: 480 } : false });
        onTeardown(() => stream.getTracks().forEach((t) => t.stop()));
      } catch {
        toast("Couldn't access your mic/camera, so continuing without recording.");
        cfg.recMode = "off";
      }
      if (!alive) return null;
    }

    const session = {
      id: uid(), qid: q.id, category: q.category, type: q.type, question: q.text, date: Date.now(),
      prepTime: cfg.prep, answerTime: cfg.station, prepNotes: "", transcript: "", duration: 0, scores: {}, reflection: "",
      recType: null, mockId: ctx.interview?.id || null, schoolId: school?.id || null, exchanges: [],
    };

    stage.innerHTML = `
      <div class="row spread">
        <div class="phase-label" id="phase">Interviewer</div>
        <div class="row" style="gap:.6rem"><span class="rec-dot" id="recDot" hidden>REC</span>
          <button class="btn sm" id="timerToggle" aria-pressed="${cfg.timers}">${cfg.timers ? "Timer on" : "Timer off"}</button></div>
      </div>
      <div class="interviewer"><div class="avatar" aria-hidden="true">${INTERVIEWER_SVG}</div><div class="bubble" id="bubble"></div></div>
      <div id="asked" class="asked"></div>
      <div id="ringSlot" hidden>${ringHTML("")}</div>
      ${stream && stream.getVideoTracks().length ? `<video class="preview" id="preview" autoplay muted playsinline></video>` : ""}
      <div id="work" class="stack"></div>`;
    const preview = document.getElementById("preview");
    if (preview) preview.srcObject = stream;
    const $id = (id) => document.getElementById(id);
    const view = { ring: stage.querySelector(".ring"), cfg, active: null };
    const prepClock = makeClock(cfg.prep || 1, view);
    const stationClock = makeClock(cfg.station, view);
    const setPhase = (label, ringLabel) => { $id("phase").textContent = label; view.ring.querySelector(".ring-sub").textContent = cfg.timers ? ringLabel : `${ringLabel} · timer off`; };
    const bubble = (html) => { $id("bubble").innerHTML = html; };
    const addAsked = (label, text) => {
      $id("asked").insertAdjacentHTML("beforeend", `<div class="asked-item"><span class="phase-label">${esc(label)}</span><div class="prompt-box">${esc(text)}</div></div>`);
    };
    $id("timerToggle").onclick = (e) => {
      cfg.timers = !cfg.timers;
      if (!ctx.interview) saveSettings({ timers: cfg.timers });
      e.currentTarget.textContent = cfg.timers ? "Timer on" : "Timer off";
      e.currentTarget.setAttribute("aria-pressed", cfg.timers);
      view.ring.classList.toggle("off", !cfg.timers);
      const sub = view.ring.querySelector(".ring-sub");
      sub.textContent = sub.textContent.replace(" · timer off", "") + (cfg.timers ? "" : " · timer off");
      view.active?.tick();
    };

    // Recording runs across the whole station and pauses while the interviewer talks.
    let recorder = null; const chunks = [];
    const recordOn = () => {
      if (!stream || !window.MediaRecorder) return;
      try {
        if (!recorder) { recorder = new MediaRecorder(stream); recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data); recorder.start(1000); }
        else if (recorder.state === "paused") recorder.resume();
        $id("recDot").hidden = false;
      } catch { recorder = null; }
    };
    const recordOff = () => { if (recorder?.state === "recording") recorder.pause(); const d = $id("recDot"); if (d) d.hidden = true; };

    // ----- 1. The interviewer asks -----
    if (cfg.smallTalk) {
      await interviewerSays(bubble, ctx.leadIn || leadInFor(ctx), cfg);
      if (!alive) return null;
    }
    bubble(`<span class="typing"><i></i><i></i><i></i></span>`);
    setPhase("Interviewer is asking", "");
    await speakText(q.text, cfg);
    if (!alive) return null;
    bubble(cfg.speak ? "Here's the question so you can read it again." : "Here's your question.");
    addAsked(q.type === "mmi" ? "Scenario" : "Question", q.text);
    beep(660);

    // ----- 2. Thinking time -----
    if (cfg.prep > 0) {
      $id("ringSlot").hidden = false;
      setPhase("Thinking time", "Think");
      $id("work").innerHTML = `
        <label class="field">Notes (you'll see these while you answer)<textarea id="notes" placeholder="Key issues, stakeholders, how you'll structure your answer…"></textarea></label>
        <button class="btn primary big" id="ready">I'm ready to answer</button>`;
      $id("notes").focus();
      await new Promise((resolve) => { prepClock.onExpire = resolve; $id("ready").onclick = resolve; prepClock.start(); onTeardown(resolve); });
      prepClock.pause();
      if (!alive) return null;
      session.prepNotes = $id("notes").value;
    }

    // ----- 3. Answer, then follow-ups -----
    let current = { kind: "main", text: q.text };
    const askedFollowUps = [];
    let timeUp = false, aiWarned = false;
    let aiOffline = !navigator.onLine; // offline: go straight to prepared follow-ups
    for (;;) {
      $id("ringSlot").hidden = false;
      setPhase(current.kind === "main" ? "Your answer" : `Follow-up ${askedFollowUps.length}`, "Remaining");
      bubble(current.kind === "main" ? "Take it away. I'm listening." : "Go ahead.");
      $id("work").innerHTML = `
        ${session.prepNotes ? `<details><summary>Your notes</summary><p class="small" style="white-space:pre-wrap;margin:0">${esc(session.prepNotes)}</p></details>` : ""}
        ${cfg.transcript ? `<div><div class="phase-label" style="margin-bottom:.4rem">Live transcript</div><div class="card transcript-live" id="live"><span class="muted">Start speaking…</span></div></div>` : `<p class="small muted" style="margin:0">Speak your answer out loud. You can type or paste a transcript afterwards for feedback.</p>`}
        <button class="btn primary big" id="done">I'm finished answering</button>`;
      beep(880);
      if (current.kind === "main") ["That's time. Thank you.", "Thank you, that's all for this question."].forEach((line) => prefetchSpeech(line, cfg));
      recordOn();
      const tr = cfg.transcript ? startTranscriber((fin, interim) => {
        const live = $id("live"); if (!live) return;
        live.innerHTML = `${esc(fin)}<span class="interim">${esc(interim)}</span>`;
        live.scrollTop = live.scrollHeight;
      }) : null;
      const t0 = Date.now();
      const how = await new Promise((resolve) => { stationClock.onExpire = () => resolve("time"); $id("done").onclick = () => resolve("done"); stationClock.start(); onTeardown(() => resolve("gone")); });
      stationClock.pause();
      const doneBtn = $id("done"); if (doneBtn) { doneBtn.disabled = true; doneBtn.textContent = "Saving…"; }
      const answer = tr ? await tr.stop() : "";
      recordOff();
      if (!alive) return null;
      session.exchanges.push({ kind: current.kind, question: current.text, answer, seconds: Math.round((Date.now() - t0) / 1000) });
      if (how === "time") { timeUp = true; break; }
      // Follow-ups are always asked (up to MAX_FOLLOW_UPS) while there's time.
      const canFollowUp = askedFollowUps.length < MAX_FOLLOW_UPS && !(cfg.timers && stationClock.remaining() < 45);
      if (!canFollowUp) break;

      // ----- 4. The interviewer asks a follow-up -----
      // Claude writes one that builds on the answer; if it can't (no credentials,
      // network, etc.), the question's prepared follow-ups are used instead.
      setPhase("Interviewer", "Paused");
      bubble(`<span class="typing"><i></i><i></i><i></i></span> <span class="small muted">Considering your answer…</span>`);
      $id("work").innerHTML = "";
      let followUp = null, reaction = null;
      try {
        if (aiOffline || !navigator.onLine) throw Object.assign(new Error("offline"), { data: { offline: true } });
        const r = await api.req("POST", "/api/followup", {
          qid: q.id, question: q.text, type: q.type, schoolId: school?.id || null, allowFollowUp: true,
          exchanges: session.exchanges, remainingSeconds: cfg.timers ? Math.round(stationClock.remaining()) : null,
        });
        followUp = r.followUp || null;
        reaction = r.reaction || null;
      } catch (e) {
        if (e.data?.offline) aiOffline = true; // don't keep trying for the rest of this question
        if (!aiWarned) {
          aiWarned = true;
          toast(aiOffline ? "You're offline, so the interviewer is using prepared follow-ups." : "The AI interviewer isn't available right now, so using prepared follow-ups instead.");
        }
      }
      // No AI follow-up: use the next prepared follow-up that hasn't been asked.
      if (!followUp) {
        followUp = (q.followUps || []).find((f) => !askedFollowUps.includes(f)) || null;
        reaction = followUp ? pick(FALLBACK_REACTIONS) : null;
      }
      if (!alive) return null;
      if (!followUp) break; // nothing left to ask: move on without a reaction
      // The interviewer only reacts when it's leading into a follow-up.
      if (cfg.smallTalk && reaction) {
        session.exchanges[session.exchanges.length - 1].reaction = reaction;
        const saying = interviewerSays(bubble, reaction, cfg);
        prefetchSpeech(followUp, cfg); // generated while the reaction plays
        await saying;
        if (!alive) return null;
      }
      askedFollowUps.push(followUp);
      bubble(`<span class="typing"><i></i><i></i><i></i></span>`);
      setPhase("Interviewer is asking", "Paused");
      await speakText(followUp, cfg);
      if (!alive) return null;
      addAsked(`Follow-up ${askedFollowUps.length}`, followUp);
      current = { kind: "followup", text: followUp };
    }

    // ----- 5. Wrap up -----
    const closing = timeUp ? "That's time. Thank you." : "Thank you, that's all for this question.";
    bubble(closing);
    setPhase("Complete", "Done");
    $id("work").innerHTML = "";
    await speakText(closing, cfg); // finish speaking before the beep and before the mic shuts off
    beep(520, 300);

    const blob = recorder && recorder.state !== "inactive"
      ? await new Promise((res) => { recorder.onstop = () => res(new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || "" })); recorder.stop(); })
      : null;
    if (stream) stream.getTracks().forEach((t) => t.stop());
    session.transcript = session.exchanges.map((x) => x.answer).filter(Boolean).join("\n\n");
    session.duration = session.exchanges.reduce((n, x) => n + x.seconds, 0);
    // Saving, uploading, transcribing and feedback happen on the processing
    // screen. If the user already left the page, still do them in the background.
    if (!alive) { processAnswer(session, blob, () => {}); return null; }
    return { session, blob };
  }

  // ---------- Processing an answer ----------
  // After every answer a processing screen runs four steps in order:
  //   1. save      store the answer in the database
  //   2. upload    upload the recording so you can play it back later
  //   3. transcribe  turn the recording into text with Whisper
  //   4. feedback  ask Claude for feedback on the transcript
  // Temporary problems (network blips, server busy) are retried automatically.
  // Only if transcription really fails, and there's no live transcript to fall
  // back on, does the screen offer to upload a clip instead.
  const PROCESS_STEPS = [
    ["save", "Saving your answer"],
    ["upload", "Uploading your recording"],
    ["transcribe", "Transcribing what you said"],
    ["feedback", "Writing your feedback"],
  ];
  const sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
  // Retry `fn` when the failure looks temporary (no connection or a server error).
  async function withRetry(fn, attempts = 3) {
    for (let i = 1; ; i++) {
      try { return await fn(); } catch (e) {
        const temporary = (e.status === 0 || e.status >= 500) && !e.data?.queued;
        if (!temporary || i >= attempts) throw e;
        await sleepMs(800 * i);
      }
    }
  }
  // File extension for a recording, from its MIME type (for downloads).
  const recordingExt = (b) => { const t = (b && b.type) || ""; return /mp4/.test(t) ? "mp4" : /mpeg|mp3/.test(t) ? "mp3" : /wav/.test(t) ? "wav" : /m4a|aac/.test(t) ? "m4a" : /matroska/.test(t) ? "mkv" : "webm"; };
  const fmtBytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

  // Runs the steps, calling report(step, state, detail) as it goes.
  // state: "active" | "done" | "warn" | "skip" | "fail".
  // Resolves with { session, blob, feedback?, feedbackQueued?, saveError?, transcribeFailed?, feedbackError? }.
  // feedbackQueued = offline: the server will write the feedback once you're back online.
  // `opts.upload` = true when the recording is a clip the user picked.
  async function processAnswer(session, blob, report, opts = {}) {
    const result = { session, blob };
    // 1. Save. Everything else needs the answer to exist on the server.
    report("save", "active");
    try { await withRetry(() => api.save(session)); report("save", "done"); }
    catch (e) { report("save", "fail", e.message); result.saveError = e.message; return result; }

    // 2. Upload the recording (for playback). Not fatal if it fails:
    //    transcription below works from the copy still in the browser.
    const hasRecording = blob && blob.size > 0;
    if (hasRecording) {
      report("upload", "active", fmtBytes(blob.size));
      try {
        await withRetry(() => api.putRecording(session.id, blob));
        session.recType = (blob.type || "").startsWith("video") ? "video" : "audio";
        await withRetry(() => api.save(session));
        report("upload", "done", fmtBytes(blob.size));
      } catch (e) {
        report("upload", "warn", `Couldn't upload the recording (${e.message}). You can still download it from the review page.`);
      }
    } else {
      report("upload", "skip", "Recording was turned off");
    }

    // 3. Transcribe. Falls back to the live browser transcript if needed.
    const liveWords = countWords(session.transcript);
    if (hasRecording) {
      report("transcribe", "active", "Usually a few seconds per minute of speaking");
      try {
        const updated = await withRetry(() => transcribeRecording(session, blob, opts.upload ? "upload" : "station"), 2);
        Object.assign(session, { transcript: updated.transcript, exchanges: updated.exchanges, duration: updated.duration });
        report("transcribe", "done", `${countWords(session.transcript)} words`);
      } catch (e) {
        if (liveWords && !opts.upload) report("transcribe", "warn", `${e.message} Used the live transcript instead (${liveWords} words).`);
        else { report("transcribe", "fail", e.message); result.transcribeFailed = true; }
      }
    } else if (liveWords) {
      report("transcribe", "done", `Live transcript (${liveWords} words)`);
    } else {
      report("transcribe", "fail", "There's no recording or live transcript for this answer.");
      result.transcribeFailed = true;
    }

    // 4. Feedback from Claude (needs at least 15 words to be useful).
    if (countWords(session.transcript) < 15) {
      report("feedback", "skip", "Needs a transcript of at least 15 words");
      return result;
    }
    report("feedback", "active", "Usually 20–60 seconds");
    try {
      result.feedback = await withRetry(() => api.feedback(session.id), 2);
      report("feedback", "done", `${result.feedback.overall_score}/5 · ${result.feedback.pass_likelihood ?? "–"}% likely to pass`);
    } catch (e) {
      if (e.data?.queued) {
        report("feedback", "warn", "You're offline. Your feedback is queued and will be written automatically once you're back online.");
        result.feedbackQueued = true;
        session.feedbackQueued = true;
        watchQueue();
      } else {
        report("feedback", "fail", e.message);
        result.feedbackError = e.message;
      }
    }
    return result;
  }

  // The processing screen. When every step succeeds it moves on by itself
  // (opts.onDone(result)); otherwise it explains what failed and offers fixes:
  // try again, upload a clip (only when transcription failed), or continue.
  function renderProcessing(session, blob, opts) {
    app.innerHTML = `
      <div class="card stack processing">
        <span class="eyebrow">${esc(opts.eyebrow || "Answer complete")}</span>
        <h2>Processing your answer</h2>
        <p class="muted" style="margin:0">Hang tight: your answer is being saved, transcribed and reviewed.</p>
        <ol class="proc-steps">${PROCESS_STEPS.map(([k, label]) => `<li data-step="${k}" class="pending"><span class="proc-icon"></span><div><b>${label}</b><div class="small muted" data-detail></div></div></li>`).join("")}</ol>
        <div id="procActions" class="row" style="gap:.5rem"></div>
        <input type="file" id="procUpload" accept="audio/*,video/*" hidden />
        ${blob && blob.size ? `<p class="small muted" style="margin:0">Your recording is kept in this tab while it's processed. <a id="procDownload" download>Download a copy</a> any time.</p>` : ""}
      </div>`;
    // A link to download the recording straight from the browser, so it can be
    // saved (and uploaded again) even if the upload or transcription failed.
    let downloadUrl = null;
    const setDownload = (b) => {
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      downloadUrl = b && b.size ? URL.createObjectURL(b) : null;
      app.querySelectorAll("#procDownload, #procDownloadBtn").forEach((a) => { a.href = downloadUrl; a.download = `rounds-answer-${session.id}.${recordingExt(b)}`; });
    };
    onTeardown(() => downloadUrl && URL.revokeObjectURL(downloadUrl));
    const box = app.querySelector(".processing");
    const report = (step, state, detail = "") => {
      const li = box.querySelector(`[data-step="${step}"]`);
      if (!li) return;
      li.className = state;
      li.querySelector("[data-detail]").textContent = detail;
    };
    const actions = document.getElementById("procActions");
    const upload = document.getElementById("procUpload");
    let current = blob, isUpload = false;

    async function run() {
      actions.innerHTML = "";
      box.querySelectorAll("[data-step]").forEach((li) => { li.className = "pending"; li.querySelector("[data-detail]").textContent = ""; });
      const r = await processAnswer(session, current, report, { upload: isUpload });
      if (!document.body.contains(box)) return; // user moved on; work is saved anyway
      const ok = !r.saveError && !r.transcribeFailed && !r.feedbackError;
      if (ok && (r.feedback || r.feedbackQueued)) { await sleepMs(r.feedback ? 700 : 3000); if (document.body.contains(box)) opts.onDone(r); return; }
      // Something needs attention: offer the right fixes.
      const btn = (id, label, cls = "") => `<button class="btn ${cls}" id="${id}">${label}</button>`;
      actions.innerHTML = [
        btn("procRetry", "Try again", "primary"),
        current && current.size ? `<a class="btn" id="procDownloadBtn">Download recording</a>` : "",
        r.transcribeFailed ? `<label class="btn" for="procUpload">Upload a recording instead</label>` : "",
        btn("procContinue", r.saveError ? "Continue without saving" : opts.doneLabel || "Continue", r.saveError ? "ghost" : ""),
      ].join("");
      setDownload(current);
      if (r.transcribeFailed) actions.insertAdjacentHTML("beforeend", `<p class="small muted" style="flex-basis:100%;margin:.25rem 0 0">${current && current.size ? "Download the recording to keep a copy, then upload it (or any audio or video file of your answer) to have it transcribed and reviewed." : "Upload an audio or video file of your answer to have it transcribed and reviewed."} Or continue and type what you said on the review page.</p>`);
      document.getElementById("procRetry").onclick = run;
      document.getElementById("procContinue").onclick = () => opts.onDone(r);
    }
    setDownload(current);
    upload.onchange = () => {
      const file = upload.files[0];
      upload.value = "";
      if (!file) return;
      if (file.size > 300 * 1024 * 1024) return toast("That file is larger than 300 MB. Try a shorter clip.");
      current = file; isUpload = true;
      run();
    };
    run();
  }

  // ---------- Review ----------
  // #/review/<id>: load a saved session (with all its AI feedback) from the server.
  async function renderSavedReview(id) {
    loading();
    const t = routeToken;
    let data;
    try { data = await api.get(id); } catch (e) { if (t === routeToken) /not found/i.test(e.message) ? renderNotFound() : serverError(e); return; }
    if (t !== routeToken) return;
    const { feedback, aiScore, ...session } = data;
    const q = qById(session.qid) || { text: session.question, points: [], followUps: [], type: session.type, category: session.category };
    renderReview(session, null, q, { saved: true, feedback });
  }

  // Pass likelihood (0-100) -> a label and colour class. This is the AI's
  // estimate of how likely a typical interviewer would rate the answer as passing.
  function passInfo(p) {
    if (p == null) return null;
    if (p >= 75) return { label: "Likely to pass", cls: "good" };
    if (p >= 55) return { label: "Leaning pass", cls: "mid" };
    if (p >= 40) return { label: "Borderline", cls: "mid" };
    return { label: "Unlikely to pass", cls: "low" };
  }
  const passMeter = (p, big = false) => {
    const info = passInfo(p);
    return info ? `<div class="pass-meter ${info.cls} ${big ? "big" : ""}">
      <div class="pass-top"><span class="pass-num">${p}%</span><span class="pass-label">${info.label}</span></div>
      <div class="pass-bar"><span style="width:${p}%"></span></div>
      <div class="small muted">Estimated chance of a passing rating</div></div>` : "";
  };

  // Turn one AI feedback object (see FeedbackSchema in server.js) into HTML.
  // `stale` shows a notice when the transcript has been edited since.
  function feedbackHTML(f, stale) {
    const scoreClass = (n) => (n >= 4 ? "good" : n <= 2 ? "low" : "mid");
    const list = (items) => `<ul class="tips">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    return `
      <div class="ai-stale small" ${stale ? "" : "hidden"}>Your transcript has changed since this feedback was written. Click Regenerate to update it.</div>
      <div class="ai-head">
        <div class="ai-score ${scoreClass(f.overall_score)}"><span>${f.overall_score}</span><small>/5</small></div>
        <p style="margin:0">${esc(f.summary)}</p>
      </div>
      ${passMeter(f.pass_likelihood)}
      ${f.strengths?.length ? `<div><h4>What worked</h4>${list(f.strengths)}</div>` : ""}
      ${f.improvements?.length ? `<div><h4>How to improve</h4><ul class="tips">${f.improvements.map((i) => `<li><b>${esc(i.issue)}</b> ${esc(i.suggestion)}</li>`).join("")}</ul></div>` : ""}
      <div><h4>Rubric</h4>
        ${RUBRIC.map((r) => { const d = f.rubric?.[r.id]; return d ? `<div class="ai-dim"><span class="ai-pill ${scoreClass(d.score)}">${d.score}</span><div><b>${esc(r.name)}</b><div class="small muted">${esc(d.comment)}</div></div></div>` : ""; }).join("")}
      </div>
      ${f.missed_points?.length ? `<div><h4>What you missed</h4>${list(f.missed_points)}</div>` : ""}
      ${f.stronger_answer_outline?.length ? `<details><summary>Outline of a stronger answer</summary>${list(f.stronger_answer_outline)}</details>` : ""}
      ${f.follow_up_question ? `<div class="ai-follow"><span class="phase-label">Interviewer follow-up</span><p style="margin:.25rem 0 0">${esc(f.follow_up_question)}</p></div>` : ""}
      <p class="small muted" style="margin:0">Written by ${esc(f.model || "Claude")} on ${fmtDate(f.createdAt)}. AI feedback can be wrong, so use it alongside your own judgment.</p>`;
  }

  // The review page: question, recording, conversation, editable transcript,
  // AI feedback, notes and reflection on the left; delivery stats, talking
  // points and self-assessment on the right. Edits are auto-saved (debounced
  // 500 ms) and saved once more on leaving the page.
  function renderReview(session, blob, q, ctx = {}) {
    let url = null;
    const setRecording = (b) => {
      if (b) { url = URL.createObjectURL(b); onTeardown(() => URL.revokeObjectURL(url)); }
      else if (session.recType) url = `/api/sessions/${session.id}/recording`;
    };
    setRecording(blob);
    // Small pieces of the page that are redrawn when a transcript or upload arrives.
    function recordingHTML() {
      if (!url) return "";
      const ext = blob && /mp4/.test(blob.type) ? "mp4" : blob && /mpeg|mp3/.test(blob.type) ? "mp3" : blob && /wav/.test(blob.type) ? "wav" : blob && /m4a|aac/.test(blob.type) ? "m4a" : "webm";
      return `<div class="card stack">
        <div class="row spread"><h3>Recording</h3><a class="btn sm" href="${url}" download="rounds-${session.id}.${ext}">Download</a></div>
        ${session.recType === "video" ? `<video class="playback" controls src="${url}"></video>` : `<audio controls src="${url}"></audio>`}
      </div>`;
    }
    function conversationHTML() {
      const ex = session.exchanges || [];
      if (!(ex.length > 1 || ex[0]?.reaction)) return "";
      return `<div class="card stack"><h3>The conversation</h3>
        ${ex.map((x, i) => `<div class="exchange"><div class="phase-label">${x.kind === "main" ? "Question" : "Follow-up " + i}</div><p style="margin:.2rem 0 .4rem;font-weight:600">${esc(x.question)}</p><p class="small" style="margin:0;white-space:pre-wrap">${x.answer ? esc(x.answer) : '<span class="muted">(no transcript)</span>'}</p><div class="small muted">${fmt(x.seconds)}</div>${x.reaction ? `<p class="reaction-line">Interviewer: "${esc(x.reaction)}"</p>` : ""}</div>`).join("")}
      </div>`;
    }

    app.innerHTML = `
      <div class="row spread">
        <div>
          ${ctx.saved ? `<a href="#/history" class="small">← Progress</a>` : `<div class="phase-label">Answer complete</div>`}
          <h1 style="margin-top:.25rem">Review your answer</h1>
          <p class="muted small">${fmtDate(session.date)} · ${schoolById(session.schoolId) ? esc(schoolById(session.schoolId).short) + " · " : ""}${esc(catName(session.category))} · ${session.type === "mmi" ? "MMI" : "Traditional"}</p>
        </div>
        <div class="row">
          <a class="btn" href="#/practice/${encodeURIComponent(session.qid)}">Try again</a><a class="btn primary" href="#/practice/random">Next question</a>
        </div>
      </div>

      <div class="review" style="margin-top:1rem">
        <div class="stack">
          <div class="card">
            <div class="phase-label">Question</div>
            <p class="prompt-box" style="margin:.4rem 0 0">${esc(session.question)}</p>
          </div>
          <div id="recSlot">${recordingHTML()}</div>
          <div id="convoSlot">${conversationHTML()}</div>
          <div class="card stack">
            <div class="row spread"><h3>Transcript</h3><span class="small muted">Edit to fix recognition errors. Feedback updates live.</span></div>
            <div id="trStatus" class="tr-status" hidden></div>
            <textarea id="transcript" rows="9" placeholder="No transcript was captured. Upload a recording below, or type what you said, to get feedback.">${esc(session.transcript)}</textarea>
            <div class="row" style="gap:.5rem">
              <button class="btn sm" id="trRecording" ${url ? "" : "hidden"}>Transcribe recording again</button>
              <label class="btn sm" for="trUpload">Upload a recording</label>
              <input type="file" id="trUpload" accept="audio/*,video/*" hidden />
              <span class="small muted">Audio or video of your answer. It's transcribed, then the AI gives feedback.</span>
            </div>
          </div>
          <div class="card stack" id="aiCard">
            <div class="row spread">
              <h3 style="margin:0">AI feedback</h3>
              <div class="row" style="gap:.5rem"><select id="aiVersion" class="sm-select" hidden aria-label="Feedback version"></select><button class="btn sm primary" id="aiBtn">Get AI feedback</button></div>
            </div>
            <div id="aiBody"><p class="muted small" style="margin:0">Get detailed, interviewer-style feedback on your transcript. Every version is saved so you can look back later.</p></div>
          </div>
          ${session.prepNotes ? `<div class="card"><h3>Prep notes</h3><p class="small" style="white-space:pre-wrap;margin:0">${esc(session.prepNotes)}</p></div>` : ""}
          <div class="card stack">
            <h3>Reflection</h3>
            <textarea id="reflection" placeholder="What would you do differently next time?">${esc(session.reflection)}</textarea>
          </div>
        </div>

        <div class="stack">
          <div class="grid grid-2" id="stats"></div>
          <div class="card"><h3>Delivery tips</h3><ul class="tips" id="tips"></ul></div>
          <div class="card"><h3>Key talking points <span class="small muted" id="covCount"></span></h3><ul class="checklist" id="coverage"></ul>
            <p class="small muted" style="margin:.75rem 0 0">Detected by keyword matching, so treat it as a guide, not a grade.</p></div>
          <div class="card">
            <div class="row spread"><h3>Self-assessment</h3><span class="small muted" id="scoreAvg"></span></div>
            ${RUBRIC.map((r) => `<div class="rubric-row"><div><div style="font-weight:600;font-size:.92rem">${r.name}</div><div class="desc">${r.desc}</div></div>
              <div class="scale" data-dim="${r.id}">${[1, 2, 3, 4, 5].map((n) => `<button data-v="${n}" class="${session.scores[r.id] === n ? "on" : ""}" aria-label="${r.name} ${n}">${n}</button>`).join("")}</div></div>`).join("")}
          </div>
          ${q.followUps?.length ? `<div class="card"><details><summary>Likely follow-up questions</summary><ul class="tips">${q.followUps.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></details></div>` : ""}
        </div>
      </div>`;

    const tEl = document.getElementById("transcript");
    // Re-run the offline analysis; called on load and whenever the transcript changes.
    function drawAnalysis() {
      const a = analyze(tEl.value, session.duration, q, session.answerTime);
      document.getElementById("stats").innerHTML = `
        <div class="stat"><div class="num">${fmt(session.duration)}</div><div class="lbl">Time used / ${fmt(session.answerTime)}</div></div>
        <div class="stat"><div class="num">${a.words}</div><div class="lbl">Words</div></div>
        <div class="stat ${a.words ? (a.wpm > 170 || a.wpm < 105 ? "warn" : "good") : ""}"><div class="num">${a.words ? a.wpm : "–"}</div><div class="lbl">Words / min</div></div>
        <div class="stat ${a.fillerTotal > 8 ? "warn" : a.words ? "good" : ""}" title="${esc(Object.entries(a.fillers).map(([k, v]) => `${k}: ${v}`).join(", "))}"><div class="num">${a.fillerTotal}</div><div class="lbl">Filler words${a.fillerTotal ? ` (top: ${esc(Object.entries(a.fillers).sort((x, y) => y[1] - x[1])[0][0])})` : ""}</div></div>`;
      document.getElementById("tips").innerHTML = a.tips.map((t) => `<li>${esc(t)}</li>`).join("");
      document.getElementById("covCount").textContent = a.coverage.length ? `${a.covered}/${a.coverage.length}` : "";
      document.getElementById("coverage").innerHTML = a.coverage.map((c) => `<li class="${c.hit ? "hit" : "miss"}"><span class="mark">${c.hit ? "✓" : "–"}</span><span>${esc(c.text)}</span></li>`).join("") || `<li class="miss">No talking points for this question.</li>`;
    }
    function drawScore() {
      const sc = sessionScore(session);
      document.getElementById("scoreAvg").textContent = sc != null ? `Average ${sc.toFixed(1)} / 5` : "Rate each dimension 1–5";
    }
    drawAnalysis(); drawScore();

    let saveT, dirty = false;
    const persist = () => { dirty = true; clearTimeout(saveT); saveT = setTimeout(() => { dirty = false; saveSession(session); }, 500); };
    onTeardown(() => { clearTimeout(saveT); if (dirty) saveSession(session); });

    // ----- AI feedback -----
    // feedbackList holds every feedback version, newest first. `shown` is the
    // index currently displayed. requestFeedback() saves the latest transcript,
    // then asks the server to write new feedback (this calls Claude).
    const feedbackList = ctx.feedback ? [...ctx.feedback] : [];
    let shown = 0, aiBusy = false;
    const aiBody = document.getElementById("aiBody");
    const aiBtn = document.getElementById("aiBtn");
    const aiVersion = document.getElementById("aiVersion");
    function drawAi() {
      aiBtn.textContent = feedbackList.length ? "Regenerate" : "Get AI feedback";
      aiVersion.hidden = feedbackList.length < 2;
      aiVersion.innerHTML = feedbackList.map((f, i) => `<option value="${i}" ${i === shown ? "selected" : ""}>${i === 0 ? "Latest" : "Version " + (feedbackList.length - i)} · ${fmtDate(f.createdAt)}</option>`).join("");
      const f = feedbackList[shown];
      if (f) aiBody.innerHTML = feedbackHTML(f, f.transcript !== tEl.value);
    }
    async function requestFeedback() {
      if (aiBusy) return;
      aiBusy = true; aiBtn.disabled = true;
      aiBody.innerHTML = `<div class="ai-loading"><span class="spinner"></span>Reviewing your answer. This usually takes 20–60 seconds…</div>`;
      try {
        clearTimeout(saveT); dirty = false;
        await api.save(session);
        const f = await api.feedback(session.id);
        if (!document.body.contains(aiBody)) return; // navigated away; it's saved anyway
        feedbackList.unshift(f); shown = 0; drawAi();
      } catch (e) {
        if (!document.body.contains(aiBody)) return;
        if (e.data?.queued) { session.feedbackQueued = true; watchQueue(); }
        aiBody.innerHTML = `<div class="${e.data?.queued ? "tr-status warn" : "ai-error"}">${esc(e.message)}</div>` + (feedbackList[shown] ? feedbackHTML(feedbackList[shown], true) : "");
      } finally {
        aiBusy = false; aiBtn.disabled = false;
      }
    }
    aiBtn.onclick = requestFeedback;
    aiVersion.onchange = () => { shown = +aiVersion.value; drawAi(); };
    drawAi();
    if (session.feedbackQueued && !feedbackList.length) aiBody.innerHTML = `<div class="tr-status warn">You were offline when you finished this answer, so its feedback is queued. It will be written automatically once you're back online. Reopen this page to see it.</div>`;

    // ----- Transcribing the recording -----
    const trStatus = document.getElementById("trStatus");
    const status = (html, kind = "") => { trStatus.hidden = !html; trStatus.className = `tr-status ${kind}`; trStatus.innerHTML = html || ""; };
    const noTranscriptHTML = `<p class="muted small" style="margin:0">No transcript was captured, so there's nothing for the AI to review yet. <label for="trUpload" class="link-like">Upload a recording of your answer</label> (audio or video) and it will be transcribed and reviewed, or type what you said above and click <b>Get AI feedback</b>.</p>`;
    // Transcribe a recording, put the text in the transcript box, then (optionally) get feedback.
    async function transcribeAndReview(recording, source, thenFeedback = true) {
      status(`<span class="spinner"></span> Transcribing your recording… The first time can take a minute while the speech model downloads.`);
      try {
        const updated = await transcribeRecording(session, recording, source);
        if (!document.body.contains(tEl)) return;
        session.transcript = updated.transcript;
        session.exchanges = updated.exchanges;
        session.duration = updated.duration; // changes when a clip is uploaded
        tEl.value = session.transcript;
        document.getElementById("convoSlot").innerHTML = conversationHTML();
        drawAnalysis();
        status(`✓ Transcribed from your recording (${countWords(session.transcript)} words). Edit it if anything was misheard.`, "ok");
      } catch (e) {
        if (!document.body.contains(tEl)) return;
        status(`${esc(e.message)}${countWords(tEl.value) ? " Using the live transcript instead." : ""}`, "warn");
      }
      if (!thenFeedback) return;
      if (countWords(tEl.value) >= 15) requestFeedback();
      else aiBody.innerHTML = noTranscriptHTML;
    }
    // The processing screen has already transcribed the answer and fetched
    // feedback; if there's still no transcript, explain how to add one.
    if (!countWords(session.transcript) && !feedbackList.length) aiBody.innerHTML = noTranscriptHTML;
    // Re-transcribe the saved recording (e.g. if the first attempt failed).
    document.getElementById("trRecording").onclick = async (e) => {
      e.currentTarget.disabled = true;
      try {
        const rec = blob || await fetch(`/api/sessions/${session.id}/recording`).then((r) => { if (!r.ok) throw new ApiError("Couldn't load the recording."); return r.blob(); });
        await transcribeAndReview(rec, "station");
      } catch (err) { status(esc(err.message), "warn"); }
      if (document.body.contains(tEl)) document.getElementById("trRecording").disabled = false;
    };
    // Upload a clip: save it as this answer's recording, transcribe it, then get feedback.
    document.getElementById("trUpload").onchange = async (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      if (file.size > 300 * 1024 * 1024) return status("That file is larger than 300 MB. Try a shorter clip.", "warn");
      status(`<span class="spinner"></span> Uploading ${esc(file.name)}…`);
      try {
        await api.putRecording(session.id, file);
        session.recType = file.type.startsWith("video") ? "video" : "audio";
        await api.save(session);
        blob = file;
        setRecording(file);
        document.getElementById("recSlot").innerHTML = recordingHTML();
        document.getElementById("trRecording").hidden = false;
      } catch (err) { return status(esc(err.message), "warn"); }
      await transcribeAndReview(file, "upload");
    };
    tEl.addEventListener("input", () => {
      session.transcript = tEl.value; drawAnalysis(); persist();
      const stale = aiBody.querySelector(".ai-stale");
      if (stale) stale.hidden = feedbackList[shown]?.transcript === tEl.value;
    });
    document.getElementById("reflection").addEventListener("input", (e) => { session.reflection = e.target.value; persist(); });
    document.querySelectorAll(".scale").forEach((sc) => sc.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      const dim = sc.dataset.dim, v = +b.dataset.v;
      session.scores[dim] = session.scores[dim] === v ? undefined : v;
      sc.querySelectorAll("button").forEach((x) => x.classList.toggle("on", +x.dataset.v === session.scores[dim]));
      drawScore(); persist();
    }));
  }

  // ---------- Full interview (several questions, resumable) ----------
  // The in-progress interview is kept in localStorage:
  //   { id, schoolId, qids: [question ids], index: next question, cfg, sessionIds }
  // so the user can stop at any point and continue later, even after closing
  // the browser.
  const getSavedInterview = () => store.get("interview", null);
  const saveInterview = (st) => store.set("interview", { ...st, updatedAt: Date.now() });
  const clearInterview = () => localStorage.removeItem("rounds:interview");

  // "Interview in progress" banner shown on the home and interview pages.
  function resumeBanner() {
    const st = getSavedInterview();
    if (!st || st.index >= st.qids.length) return "";
    const school = schoolById(st.schoolId);
    return `<div class="card resume-card">
      <div><span class="eyebrow">Interview in progress</span>
        <div><b>${school ? esc(school.short) + " interview" : "General interview"}</b> · question ${st.index + 1} of ${st.qids.length} · last practiced ${fmtDate(st.updatedAt)}</div></div>
      <div class="row"><button class="btn primary" data-resume>Continue where you left off</button><button class="btn sm ghost" data-discard>Discard</button></div>
    </div>`;
  }
  function bindResumeBanner(root) {
    root.querySelector("[data-resume]")?.addEventListener("click", () => {
      if (location.hash !== "#/interview") { sessionStorage.setItem("rounds:autoResume", "1"); location.hash = "#/interview"; }
      else runInterview(getSavedInterview());
    });
    root.querySelector("[data-discard]")?.addEventListener("click", () => {
      if (!confirm("Discard this interview? Answers you already gave stay in your progress.")) return;
      clearInterview(); route();
    });
  }

  // #/interview: choose how many questions, where they come from and the
  // settings, then start. A mixed interview is ~60% school questions and opens
  // with a "why this school" question when one exists.
  async function renderInterviewSetup() {
    if (sessionStorage.getItem("rounds:autoResume")) {
      sessionStorage.removeItem("rounds:autoResume");
      const st = getSavedInterview();
      if (st) return runInterview(st);
    }
    const cfg = stationCfgFromSettings();
    const school = activeSchool();
    const t = routeToken;
    if (school) await loadAiQuestions(school.id);
    if (t !== routeToken) return;
    app.innerHTML = `
      <div class="section-head"><div><span class="eyebrow">Mock interview</span><h1>${school ? `Interview for ${esc(school.short)}` : "Mock interview"}</h1>
        <p class="muted" style="margin:0;max-width:680px">Your interviewer asks each question aloud, gives you time to think, listens to your answer and follows up on what you said. Stop whenever you like; your place is saved so you can pick up where you left off.</p></div></div>
      ${resumeBanner()}
      <div class="grid grid-2" style="margin-top:1rem;align-items:start">
        <div class="card stack">
          <h3>Questions</h3>
          <label class="field">Number of questions<select id="ivCount">${[3, 4, 5, 6, 8, 10].map((n) => `<option ${n === 5 ? "selected" : ""}>${n}</option>`).join("")}</select></label>
          <label class="field">Questions from<select id="ivSource">
            ${school ? `<option value="mix" selected>${esc(school.short)} + general questions</option><option value="school">${esc(school.short)} questions only</option>` : ""}
            <option value="general">General question bank</option></select></label>
          <label class="field">Format<select id="ivFormat"><option value="mixed">MMI and traditional</option><option value="mmi">MMI scenarios only</option><option value="traditional">Traditional questions only</option></select></label>
          ${school ? "" : `<p class="small muted" style="margin:0"><a href="#/schools">Choose your school</a> to get questions built around its mission and community.</p>`}
        </div>
        <div class="card stack" id="ivSettings">
          <h3>Interview settings</h3>
          ${settingsControls(cfg)}
        </div>
      </div>
      <button class="btn primary big" id="ivStart" style="margin-top:1.25rem">Start interview</button>`;
    bindResumeBanner(app);
    bindSettingsControls(document.getElementById("ivSettings"), cfg);

    document.getElementById("ivStart").onclick = () => {
      const n = +document.getElementById("ivCount").value;
      const source = document.getElementById("ivSource").value;
      const format = document.getElementById("ivFormat").value;
      const fit = (q) => format === "mixed" || q.type === format;
      const gen = shuffle(QS.filter(fit));
      const sch = shuffle(schoolQuestions(school).filter(fit));
      let picked;
      if (source === "general" || !school) picked = gen.slice(0, n);
      else if (source === "school") picked = [...sch, ...gen].slice(0, n);
      else {
        const nSchool = Math.min(sch.length, Math.ceil(n * 0.6));
        // Open with a "why this school" question when there is one, like a real interview.
        const opener = sch.find((q) => q.focus === "general");
        const schoolPart = opener ? [opener, ...sch.filter((q) => q !== opener).slice(0, nSchool - 1)] : sch.slice(0, nSchool);
        picked = [schoolPart[0], ...shuffle([...schoolPart.slice(1), ...gen.slice(0, n - schoolPart.length)])].filter(Boolean);
      }
      if (!picked.length) return toast("No questions match those settings.");
      const st = { id: uid(), schoolId: source === "general" ? null : school?.id || null, qids: picked.map((q) => q.id), index: 0, cfg: { ...cfg }, sessionIds: [], startedAt: Date.now() };
      saveInterview(st);
      runInterview(st);
    };
  }

  // Show question number st.index. When it finishes, save progress and show the
  // between-questions screen (or, after the last question, the results page);
  // Stop saves the place and returns to the setup page.
  async function runInterview(st) {
    cleanup();
    window.scrollTo(0, 0);
    if (st.index >= st.qids.length) return finishInterview(st);
    if (st.schoolId) await loadAiQuestions(st.schoolId);
    const q = qById(st.qids[st.index]);
    if (!q) { st.index++; saveInterview(st); return runInterview(st); } // question no longer exists
    renderPractice(q, {
      cfg: st.cfg, schoolId: st.schoolId,
      interview: {
        id: st.id, index: st.index, total: st.qids.length,
        onStop: () => {
          if (!confirm(`Stop the interview? Your place is saved, and you can continue from question ${st.index + 1} later.`)) return;
          cleanup();
          location.hash = "#/interview";
          route();
          toast("Interview saved. Continue any time from the Interview page.");
        },
        onComplete: (session, blob) => {
          st.sessionIds.push(session.id);
          st.index++;
          const last = st.index >= st.qids.length;
          // After the last answer the interview is over: forget the saved place
          // right away (so it can't be resumed into a repeat of the last
          // question) and go straight to the results once it's processed.
          if (last) clearInterview(); else saveInterview(st);
          renderProcessing(session, blob, {
            onDone: (r) => (last ? finishInterview(st) : betweenQuestions(st, r.session, r.feedback, r.feedbackQueued)),
            doneLabel: last ? "See interview results" : "Continue to the next question",
            eyebrow: `Question ${st.index} of ${st.qids.length}${last ? " · last question" : ""}`,
          });
        },
      },
    });
  }

  // The short break screen between interview questions, showing the feedback
  // that the processing screen just produced for the answer you gave. (After
  // the last question, the results page opens instead.)
  function betweenQuestions(st, session, feedback, queued) {
    const fu = session.exchanges.filter((x) => x.kind === "followup").length;
    app.innerHTML = `
      <div class="card stack" style="max-width:640px;margin:2rem auto;text-align:center">
        <span class="eyebrow">Question ${st.index} of ${st.qids.length} complete</span>
        <h2>Nice work. Take a breath.</h2>
        <p class="muted">You spoke for ${fmt(session.duration)}${fu ? ` and answered ${fu} follow-up${fu === 1 ? "" : "s"}` : ""}. Your answer is saved.</p>
        <div id="ivFeedback" class="iv-feedback">${feedback ? compactFeedbackHTML(feedback, session.id)
          : queued ? `<p class="small muted" style="margin:0">You're offline, so feedback for this answer is queued. It will be written automatically once you're back online, and shows up in your results.</p>`
          : `<p class="small muted" style="margin:0">No feedback for this answer yet. <a href="#/review/${session.id}">Open the review</a> to add a transcript and get feedback.</p>`}</div>
        <div class="row" style="justify-content:center">
          <button class="btn primary big" id="ivNext">Next question</button>
          <button class="btn" id="ivPause">Stop for now</button>
          <a class="btn ghost" href="#/review/${session.id}">Review this answer</a>
        </div>
      </div>`;
    document.getElementById("ivNext").addEventListener("click", () => runInterview(st));
    document.getElementById("ivPause")?.addEventListener("click", () => { location.hash = "#/interview"; route(); toast("Interview saved. Continue any time."); });
  }

  // A short version of the feedback: score, pass likelihood, top 2 improvements.
  function compactFeedbackHTML(f, sessionId) {
    const scoreClass = f.overall_score >= 4 ? "good" : f.overall_score <= 2 ? "low" : "mid";
    return `<div class="ai-head"><div class="ai-score ${scoreClass}"><span>${f.overall_score}</span><small>/5</small></div><p style="margin:0">${esc(f.summary)}</p></div>
      ${passMeter(f.pass_likelihood)}
      ${f.improvements?.length ? `<div><h4>Try next time</h4><ul class="tips">${f.improvements.slice(0, 2).map((i) => `<li><b>${esc(i.issue)}</b> ${esc(i.suggestion)}</li>`).join("")}</ul></div>` : ""}
      <a class="small" href="#/review/${sessionId}">See the full feedback →</a>`;
  }

  // The interview is over: forget the saved place and open its results page.
  function finishInterview(st) {
    clearInterview();
    location.hash = `#/results/${st.id}`;
  }

  // #/results/<interview id>: every answer in a mock interview, plus Claude's
  // overall assessment of how likely you'd be to pass. The assessment is
  // written automatically the first time the page opens and saved for later.
  async function renderInterviewResults(mockId) {
    loading();
    const t = routeToken;
    let all;
    try { all = await getHistory(); } catch (e) { if (t === routeToken) serverError(e); return; }
    if (t !== routeToken) return;
    const sessions = all.filter((s) => s.mockId === mockId).reverse();
    if (!sessions.length) return renderNotFound();
    const school = schoolById(sessions[0].schoolId);
    const ai = sessions.filter((s) => s.aiScore != null);
    app.innerHTML = `
      <div class="section-head"><div><a href="#/history" class="small">← Progress</a><span class="eyebrow" style="display:block;margin-top:.5rem">Interview results · ${fmtDate(sessions[0].date)}</span><h1>${school ? `${esc(school.short)} interview` : "Mock interview"}</h1>
        <p class="muted" style="margin:0">${sessions.length} question${sessions.length === 1 ? "" : "s"} answered${ai.length ? ` · average AI score ${avg(ai.map((s) => s.aiScore)).toFixed(1)} / 5` : ""}.</p></div>
        <div class="row" style="gap:.5rem">
          <a class="btn" href="/api/interviews/${encodeURIComponent(mockId)}/report.pdf" download>Download PDF</a>
          <a class="btn ghost" href="/api/interviews/report.pdf" download title="Every mock interview you've done, in one PDF">All interviews (PDF)</a>
        </div></div>
      <div class="card stack" id="assess">
        <div class="row spread"><h3 style="margin:0">Overall assessment</h3><button class="btn sm" id="reassess" hidden>Regenerate</button></div>
        <div id="assessBody"></div>
      </div>
      <div class="card section">
        <h3>Your answers</h3>
        <div style="overflow-x:auto"><table><thead><tr><th>#</th><th>Question</th><th>Time</th><th>AI score</th><th>Pass</th></tr></thead><tbody>
          ${sessions.map((s, i) => `<tr class="clickable" data-id="${s.id}"><td>${i + 1}</td><td>${esc(s.question)}</td><td>${fmt(s.duration)}</td><td>${s.aiScore ?? (s.feedbackQueued ? `<span class="badge">Queued</span>` : "…")}</td><td>${s.aiPass != null ? s.aiPass + "%" : "…"}</td></tr>`).join("")}
        </tbody></table></div>
        <p class="small muted" style="margin:.75rem 0 0">${sessions.some((s) => s.feedbackQueued) ? "Answers marked Queued get their feedback automatically once you're back online. This page updates by itself." : "Feedback that's still being written appears when you open each answer."}</p>
      </div>
      <div class="row" style="margin-top:1rem"><a class="btn primary" href="#/interview">Start another interview</a><a class="btn" href="#/history">View all progress</a></div>`;
    app.querySelectorAll("tr[data-id]").forEach((tr) => (tr.onclick = () => (location.hash = `#/review/${tr.dataset.id}`)));

    const body = document.getElementById("assessBody");
    const again = document.getElementById("reassess");
    const list = (items) => `<ul class="tips">${(items || []).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
    const draw = (a) => {
      body.innerHTML = `
        <div class="assess-head">${passMeter(a.pass_likelihood, true)}<p style="margin:0">${esc(a.summary)}</p></div>
        <div class="grid grid-2">
          ${a.strengths?.length ? `<div><h4>In your favour</h4>${list(a.strengths)}</div>` : ""}
          ${a.concerns?.length ? `<div><h4>Concerns</h4>${list(a.concerns)}</div>` : ""}
        </div>
        ${a.priorities?.length ? `<div><h4>Practise next</h4>${list(a.priorities)}</div>` : ""}
        ${a.per_question?.length ? `<div><h4>Question by question</h4>${a.per_question.map((p) => `<div class="ai-dim"><span class="ai-pill ${passInfo(p.pass_likelihood).cls}">${p.pass_likelihood}%</span><div><b>Question ${p.number}</b><div class="small muted">${esc(p.comment)}</div></div></div>`).join("")}</div>` : ""}
        <p class="small muted" style="margin:0">Written by ${esc(a.model || "Claude")} on ${fmtDate(a.createdAt)}. This is an estimate for practice, not a prediction of any school's decision.</p>`;
      again.hidden = false;
    };
    // If AI isn't available, fall back to the average of per-answer estimates.
    const fallback = () => {
      const p = sessions.map((s) => s.aiPass).filter((x) => x != null);
      return p.length ? `<p class="small muted">Average of the per-answer estimates so far:</p>${passMeter(Math.round(avg(p)))}` : "";
    };
    async function generate() {
      again.hidden = true;
      body.innerHTML = `<div class="ai-loading"><span class="spinner"></span>Your interviewer is writing their overall assessment. This usually takes 20–60 seconds…</div>`;
      try {
        const a = await api.req("POST", `/api/interviews/${encodeURIComponent(mockId)}/assessment`);
        if (document.body.contains(body)) draw(a);
      } catch (e) {
        if (!document.body.contains(body)) return;
        if (e.data?.queued) return waitForConnection();
        body.innerHTML = `<div class="ai-error">${esc(e.message)}</div>${fallback()}`;
        again.hidden = false; again.textContent = "Try again";
      }
    }
    // Offline: the server writes queued feedback and the assessment once the
    // connection is back. While anything for this interview is waiting, check
    // every 15 seconds and redraw the page as soon as some of it is ready.
    let pending = sessions.filter((s) => s.feedbackQueued).length, assessmentWaiting = false;
    const ids = new Set(sessions.map((s) => s.id));
    const poll = setInterval(async () => {
      if (t !== routeToken) return clearInterval(poll);
      if (!pending && !assessmentWaiting) return;
      let q;
      try { q = await api.req("GET", "/api/queue"); } catch { return; }
      const nowPending = q.items.filter((i) => i.kind === "feedback" && ids.has(i.ref)).length;
      const nowAssessment = q.items.some((i) => i.kind === "assessment" && i.ref === mockId);
      if (nowPending < pending || (assessmentWaiting && !nowAssessment)) { clearInterval(poll); route(); }
    }, 15000);
    onTeardown(() => clearInterval(poll));
    function waitForConnection() {
      assessmentWaiting = true;
      body.innerHTML = `<div class="tr-status warn">You're offline, so the overall assessment is queued. It will be written automatically once you're back online, and this page will update by itself.</div>${fallback()}`;
    }
    again.onclick = generate;
    try { draw(await api.req("GET", `/api/interviews/${encodeURIComponent(mockId)}/assessment`)); }
    catch (e) { if (t === routeToken) (e.data?.queued && !navigator.onLine ? waitForConnection() : generate()); }
  }

  // ---------- History / progress ----------
  // Mock interviews you've done (sessions grouped by interview id), each linking
  // to its results page with the overall pass-likelihood assessment.
  function interviewsCard(h) {
    const groups = new Map();
    for (const s of h) if (s.mockId) { if (!groups.has(s.mockId)) groups.set(s.mockId, []); groups.get(s.mockId).push(s); }
    if (!groups.size) return "";
    return `<div class="card section"><div class="row spread"><h3 style="margin:0">Mock interviews</h3><a class="btn sm" href="/api/interviews/report.pdf" download>Download all (PDF)</a></div><div class="q-list" style="margin-top:.75rem">
      ${[...groups].map(([id, ss]) => { const school = schoolById(ss[0].schoolId); const p = ss.map((s) => s.aiPass).filter((x) => x != null);
        return `<a class="interview-row" href="#/results/${encodeURIComponent(id)}"><span><b>${school ? esc(school.short) + " interview" : "General interview"}</b><span class="small muted"> · ${fmtDate(ss[ss.length - 1].date)} · ${ss.length} question${ss.length === 1 ? "" : "s"}</span></span>
          <span class="small">${p.length ? `~${Math.round(avg(p))}% pass · ` : ""}See results →</span></a>`; }).join("")}
    </div></div>`;
  }

  // #/history: totals, average scores by category and rubric dimension, and a
  // table of every session (filterable by school). Also export and clear.
  async function renderHistory() {
    loading();
    const t = routeToken;
    let h;
    try { h = await getHistory(); } catch (e) { if (t === routeToken) serverError(e); return; }
    if (t !== routeToken) return;
    if (!h.length) {
      app.innerHTML = `<h1>Progress</h1><div class="card empty"><h3>No answers yet</h3><p>Your practice sessions will appear here.</p><a class="btn primary" href="#/practice/random">Start practicing</a></div>`;
      return;
    }
    const scored = h.filter((s) => sessionScore(s) != null);
    const aiScored = h.filter((s) => s.aiScore != null);
    const totalMin = h.reduce((a, s) => a + (s.duration || 0), 0) / 60;
    const byCat = ALL_CATS.map((c) => {
      const ss = scored.filter((s) => s.category === c.id);
      return { c, n: h.filter((s) => s.category === c.id).length, score: ss.length ? avg(ss.map(sessionScore)) : null };
    });
    const byDim = RUBRIC.map((r) => {
      const v = h.map((s) => s.scores?.[r.id]).filter(Boolean);
      return { r, score: v.length ? avg(v) : null };
    });

    app.innerHTML = `
      <div class="row spread"><h1>Progress</h1>
        <div class="row"><button class="btn sm" id="export">Export JSON</button><button class="btn sm danger" id="clear">Clear history</button></div></div>
      <div class="grid grid-4" style="margin-top:1rem">
        <div class="stat"><div class="num">${h.length}</div><div class="lbl">Answers</div></div>
        <div class="stat"><div class="num">${Math.round(totalMin)}</div><div class="lbl">Minutes spoken</div></div>
        <div class="stat"><div class="num">${scored.length ? avg(scored.map(sessionScore)).toFixed(1) : "–"}</div><div class="lbl">Avg self-score</div></div>
        <div class="stat"><div class="num">${aiScored.length ? avg(aiScored.map((s) => s.aiScore)).toFixed(1) : "–"}</div><div class="lbl">Avg AI score</div></div>
      </div>
      <div class="grid grid-2 section">
        <div class="card"><h3>By category</h3>
          ${byCat.map(({ c, n, score }) => `<div class="bar-row"><span>${esc(c.name)} <span class="muted small">(${n})</span></span><div class="bar"><span style="width:${score ? (score / 5) * 100 : 0}%"></span></div><span class="small">${score ? score.toFixed(1) : "–"}</span></div>`).join("")}
        </div>
        <div class="card"><h3>By rubric dimension</h3>
          ${byDim.map(({ r, score }) => `<div class="bar-row"><span>${esc(r.name)}</span><div class="bar"><span style="width:${score ? (score / 5) * 100 : 0}%"></span></div><span class="small">${score ? score.toFixed(1) : "–"}</span></div>`).join("")}
          <p class="small muted" style="margin:.75rem 0 0">Focus your next sessions on your lowest-scoring dimension.</p>
        </div>
      </div>
      ${interviewsCard(h)}
      <div class="card section">
        <div class="row spread"><h3 style="margin:0">All sessions</h3>
          ${[...new Set(h.map((s) => s.schoolId).filter(Boolean))].length ? `<select id="histSchool" class="sm-select" aria-label="Filter by school"><option value="">All schools</option>${[...new Set(h.map((s) => s.schoolId).filter(Boolean))].map((id) => `<option value="${id}">${esc(schoolById(id)?.short || id)}</option>`).join("")}</select>` : ""}</div>
        <div style="overflow-x:auto"><table><thead><tr><th>Date</th><th>Question</th><th>Format</th><th>Time</th><th>Words</th><th>Self</th><th>AI</th><th>Pass</th></tr></thead><tbody>
          ${h.map((s) => { const sc = sessionScore(s); const w = s.transcript ? s.transcript.trim().split(/\s+/).length : 0; return `<tr class="clickable" data-id="${s.id}" data-school="${s.schoolId || ""}"><td class="small" style="white-space:nowrap">${fmtDate(s.date)}</td><td>${schoolById(s.schoolId) ? `<span class="badge school">${esc(schoolById(s.schoolId).short)}</span> ` : ""}${esc(s.question)}${s.recType ? ` <span class="badge">${s.recType}</span>` : ""}</td><td><span class="badge ${s.type}">${s.type === "mmi" ? "MMI" : "Trad"}</span></td><td>${fmt(s.duration)}</td><td>${w}</td><td>${sc != null ? sc.toFixed(1) : "–"}</td><td>${s.aiScore ?? "–"}</td><td>${s.aiPass != null ? s.aiPass + "%" : "–"}</td></tr>`; }).join("")}
        </tbody></table></div>
      </div>`;

    app.querySelectorAll("tr[data-id]").forEach((tr) => (tr.onclick = () => (location.hash = `#/review/${tr.dataset.id}`)));
    document.getElementById("histSchool")?.addEventListener("change", (e) => {
      app.querySelectorAll("tr[data-school]").forEach((tr) => { tr.hidden = !!e.target.value && tr.dataset.school !== e.target.value; });
    });
    document.getElementById("export").onclick = async () => {
      const a = document.createElement("a");
      let full;
      try { full = await Promise.all(h.map((s) => api.get(s.id))); } catch (e) { return toast(e.message); }
      a.href = URL.createObjectURL(new Blob([JSON.stringify(full, null, 2)], { type: "application/json" }));
      a.download = "rounds-history.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    document.getElementById("clear").onclick = async () => {
      if (!confirm("Delete all practice history, recordings and AI feedback? This can't be undone.")) return;
      try { await api.clear(); toast("History cleared."); } catch (e) { return toast(e.message); }
      renderHistory();
    };
  }

  // ---------- Offline queue ----------
  // When feedback was queued while offline, check the server every 30 seconds
  // and say so when it has been written. Runs only while something is waiting.
  let queueTimer = null, queueCount = 0;
  async function checkQueue() {
    let q;
    try { q = await api.req("GET", "/api/queue"); } catch { return; }
    const n = q.items.filter((i) => i.kind === "feedback").length;
    if (n < queueCount) toast(`You're back online: feedback for ${queueCount - n} answer${queueCount - n === 1 ? "" : "s"} is ready.`);
    queueCount = n;
    if (!q.items.length && queueTimer) { clearInterval(queueTimer); queueTimer = null; }
  }
  function watchQueue() {
    queueCount = Math.max(queueCount, 1);
    if (!queueTimer) queueTimer = setInterval(checkQueue, 30000);
  }
  window.addEventListener("online", () => setTimeout(checkQueue, 5000));

  // ---------- Start-up ----------
  // Draw the school chip, move any old browser-only history to the server, then
  // render the page for the current URL.
  updateSchoolChip();
  checkNaturalVoices(); // find out whether the natural interviewer voice is ready
  migrateLocalHistory().finally(route);
  // Anything still queued from an earlier offline session? Keep an eye on it.
  api.req("GET", "/api/queue").then((q) => { queueCount = q.items.filter((i) => i.kind === "feedback").length; if (q.items.length) watchQueue(); }).catch(() => {});
})();
