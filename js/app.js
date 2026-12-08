import { HERO_DATA, MOMENTS, REACTION_TYPES, POLL_DATA } from "./data.js";
import { StudioSynth } from "./audio.js";

const STORAGE_KEY = "gideon_2026_wrapped_v1";

function loadState() {
  const fallback = {
    reactions: {},
    userReacted: {},
    pollVote: null,
    capsules: [],
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return {
      reactions: parsed.reactions || {},
      userReacted: parsed.userReacted || {},
      pollVote: parsed.pollVote || null,
      capsules: Array.isArray(parsed.capsules)
        ? parsed.capsules.filter((entry) => entry && entry.text !== "Turn Deep Roots into a daily mobile knowledge habit in 2027")
        : [],
    };
  } catch {
    return fallback;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota restrictions
  }
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 2800);
}

function sanitizeNote(raw) {
  // Strip anything resembling email addresses or phone numbers to protect visitor privacy
  return raw
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted]")
    .replace(/\+?\d[\d\s\-()]{6,}\d/g, "[redacted]")
    .trim();
}

function renderHeroStats() {
  const container = document.getElementById("hero-stats");
  if (!container) return;
  container.innerHTML = HERO_DATA.stats
    .map(
      (s) => `
      <div class="stat-card">
        <span class="stat-value">${s.value}</span>
        <span class="stat-label">${s.label}</span>
      </div>
    `
    )
    .join("");

  const heroCopy = document.querySelector(".hero-copy");
  if (heroCopy && !document.getElementById("chapter-index")) {
    const index = document.createElement("nav");
    index.id = "chapter-index";
    index.className = "chapter-index";
    index.setAttribute("aria-label", "Jump to a 2026 story track");
    index.innerHTML = `
      <div class="chapter-index-head">
        <span class="chapter-index-kicker">THE LISTENING GUIDE</span>
        <span class="chapter-index-caption">7 tracks · jump anywhere</span>
      </div>
      <div class="chapter-index-list">
        ${MOMENTS.map((m) => `
          <a class="chapter-index-item" href="#${m.id}">
            <span class="chapter-index-number">${m.trackNumber}</span>
            <span class="chapter-index-copy">
              <span class="chapter-index-title">${m.title}</span>
              <span class="chapter-index-month">${m.month}</span>
            </span>
            <span class="chapter-index-arrow" aria-hidden="true">↗</span>
          </a>
        `).join("")}
      </div>`;
    const hint = heroCopy.querySelector(".hero-hint");
    if (hint) hint.insertAdjacentElement("afterend", index);
    else heroCopy.appendChild(index);
  }
}

function renderMoments(state, synth) {
  const container = document.getElementById("moments-container");
  if (!container) return;

  container.innerHTML = MOMENTS.map((m, idx) => {
    const altClass = idx % 2 === 1 ? " moment-section--alt" : "";
    const stepIndex = idx + 1;
    const reactionsHtml = REACTION_TYPES.map((r) => {
      const rKey = `${m.id}:${r.key}`;
      const isReacted = Boolean(state.userReacted[rKey]);
      return `
        <button
          type="button"
          class="react-btn${isReacted ? " is-reacted" : ""}"
          data-moment-id="${m.id}"
          data-reaction-key="${r.key}"
          aria-pressed="${isReacted}"
        >
          <span aria-hidden="true">${r.emoji}</span>
          <span>${r.label}</span>
        </button>
      `;
    }).join("");

    const tagsHtml = m.techTags.map((t) => `<span class="tech-tag">${t}</span>`).join("");

    const liveLinkHtml = m.liveUrl
      ? `<a href="${m.liveUrl}" target="_blank" rel="noopener noreferrer" class="mini-link-btn">${
          m.liveLabel || "Open Live App ↗"
        }</a>`
      : "";
    const secondaryLinkHtml = m.secondaryLiveUrl
      ? `<a href="${m.secondaryLiveUrl}" target="_blank" rel="noopener noreferrer" class="mini-link-btn mini-link-btn--ghost">Companion App ↗</a>`
      : "";
    const repoLinkHtml = m.repoUrl
      ? `<a href="${m.repoUrl}" target="_blank" rel="noopener noreferrer" class="mini-link-btn mini-link-btn--ghost">View GitHub ↗</a>`
      : "";

    return `
      <section
        class="story-section moment-section${altClass}"
        id="${m.id}"
        data-step-index="${stepIndex}"
        data-step-label="TRACK ${m.trackNumber}"
      >
        <div class="section-inner moment-grid">
          <div class="moment-copy">
            <div class="track-header">
              <span class="track-pill">TRACK ${m.trackNumber} / 07</span>
              <span class="track-month">${m.month}</span>
              <button
                type="button"
                class="chord-btn"
                data-chord-moment="${m.id}"
                aria-label="Hear ${m.chordName} chord for Track ${m.trackNumber}"
              >
                ♪ ${m.chordName}
              </button>
            </div>

            <div class="metric-lockup">
              <span
                class="hero-number"
                data-count-target="${m.metricNumeric}"
                data-count-suffix="${m.metricSuffix}"
              >${m.metric}</span>
              <span class="metric-caption">${m.metricLabel}</span>
            </div>

            <h2 class="moment-title">${m.title}</h2>
            <p class="moment-line">${m.oneLiner}</p>

            <div class="reaction-strip" aria-label="React to ${m.title}">
              ${reactionsHtml}
            </div>
          </div>

          <div class="moment-media">
            <article class="reveal-card" data-reveal-card="${m.id}" aria-expanded="false">
              <button
                type="button"
                class="reveal-trigger"
                data-reveal-toggle="${m.id}"
                aria-expanded="false"
                aria-controls="drawer-${m.id}"
              >
                <div class="reveal-photo-wrap">
                  <img
                    src="${m.image}"
                    alt="${m.imageAlt}"
                    class="reveal-photo"
                    loading="eager"
                  />
                </div>
                <div class="reveal-hotspot-bar">
                  <span class="hotspot-badge">✦ ${m.imageHotspotHint}</span>
                  <span class="hotspot-arrow" data-hotspot-arrow="${m.id}">REVEAL ↓</span>
                </div>
              </button>

              <div class="reveal-drawer" id="drawer-${m.id}" hidden>
                <div class="reveal-drawer-kicker">BEHIND THE BUILD · TRACK ${m.trackNumber}</div>
                <h3 class="reveal-drawer-title">${m.revealTitle}</h3>
                <p class="reveal-drawer-story">${m.revealStory}</p>
                <div class="tech-tags">${tagsHtml}</div>
                <div class="reveal-links">
                  ${liveLinkHtml}
                  ${secondaryLinkHtml}
                  ${repoLinkHtml}
                  <button type="button" class="mini-link-btn mini-link-btn--ghost" data-reveal-close="${m.id}">
                    ↺ Hide Story
                  </button>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>
    `;
  }).join("");

  // Event delegation for Photo Reveal cards, Chords, and Reactions
  container.addEventListener("click", (ev) => {
    const toggleBtn = ev.target.closest("[data-reveal-toggle]");
    if (toggleBtn) {
      const id = toggleBtn.getAttribute("data-reveal-toggle");
      toggleReveal(id, synth);
      return;
    }

    const closeBtn = ev.target.closest("[data-reveal-close]");
    if (closeBtn) {
      const id = closeBtn.getAttribute("data-reveal-close");
      toggleReveal(id, synth, false);
      return;
    }

    const chordBtn = ev.target.closest("[data-chord-moment]");
    if (chordBtn) {
      const id = chordBtn.getAttribute("data-chord-moment");
      const moment = MOMENTS.find((m) => m.id === id);
      if (moment) {
        synth.playChord(moment.chordNotesHz, { force: true });
        showToast(`♪ Played ${moment.chordName} (${moment.month})`);
      }
      return;
    }

    const reactBtn = ev.target.closest(".react-btn");
    if (reactBtn) {
      const mId = reactBtn.getAttribute("data-moment-id");
      const rKey = reactBtn.getAttribute("data-reaction-key");
      const compound = `${mId}:${rKey}`;
      const wasReacted = Boolean(state.userReacted[compound]);
      state.userReacted[compound] = !wasReacted;
      state.reactions[compound] = (state.reactions[compound] || 0) + (wasReacted ? -1 : 1);
      saveState(state);

      reactBtn.classList.toggle("is-reacted", !wasReacted);
      reactBtn.setAttribute("aria-pressed", String(!wasReacted));
      synth.playClick(!wasReacted ? 740 : 520);
    }
  });
}

function toggleReveal(momentId, synth, forceOpen) {
  const card = document.querySelector(`[data-reveal-card="${momentId}"]`);
  const trigger = document.querySelector(`[data-reveal-toggle="${momentId}"]`);
  const drawer = document.getElementById(`drawer-${momentId}`);
  const arrow = document.querySelector(`[data-hotspot-arrow="${momentId}"]`);
  if (!card || !trigger || !drawer) return;

  const isCurrentlyOpen = card.getAttribute("aria-expanded") === "true";
  const nextOpen = typeof forceOpen === "boolean" ? forceOpen : !isCurrentlyOpen;

  card.setAttribute("aria-expanded", String(nextOpen));
  trigger.setAttribute("aria-expanded", String(nextOpen));
  drawer.hidden = !nextOpen;
  if (arrow) {
    arrow.textContent = nextOpen ? "HIDE ↑" : "REVEAL ↓";
  }

  const moment = MOMENTS.find((m) => m.id === momentId);
  if (nextOpen && moment) {
    synth.playChord(moment.chordNotesHz, { force: synth.enabled });
  } else {
    synth.playClick(480);
  }
}

function renderSynthKeys(synth) {
  const container = document.getElementById("synth-keys");
  if (!container) return;

  container.innerHTML = MOMENTS.map(
    (m) => `
      <button type="button" class="synth-key" data-synth-key="${m.id}">
        <span class="synth-key-num">${m.trackNumber}</span>
        <span class="synth-key-chord">${m.chordName}</span>
        <span class="synth-key-month">${m.month.replace(" 2026", "")}</span>
      </button>
    `
  ).join("");

  container.addEventListener("click", (ev) => {
    const keyBtn = ev.target.closest("[data-synth-key]");
    if (!keyBtn) return;
    const id = keyBtn.getAttribute("data-synth-key");
    const moment = MOMENTS.find((m) => m.id === id);
    if (!moment) return;
    synth.playChord(moment.chordNotesHz, { force: true });
    highlightSynthKey(id);
  });

  const progBtn = document.getElementById("play-progression-btn");
  if (progBtn) {
    progBtn.addEventListener("click", () => {
      progBtn.disabled = true;
      progBtn.textContent = "♪ Playing 2026...";
      synth.playProgression(
        MOMENTS,
        (id) => highlightSynthKey(id),
        () => {
          progBtn.disabled = false;
          progBtn.textContent = "▶ Play Full 2026 Progression";
        }
      );
    });
  }
}

function highlightSynthKey(id) {
  document.querySelectorAll(".synth-key").forEach((el) => el.classList.remove("is-playing"));
  const active = document.querySelector(`[data-synth-key="${id}"]`);
  if (active) {
    active.classList.add("is-playing");
    setTimeout(() => active.classList.remove("is-playing"), 620);
  }
}

function renderPoll(state, synth) {
  const container = document.getElementById("poll-options");
  const statusNote = document.getElementById("poll-status-note");
  if (!container) return;

  const paint = () => {
    container.innerHTML = POLL_DATA.options
      .map((opt) => {
        const selected = state.pollVote === opt.id;
        return `
          <button
            type="button"
            class="poll-option${selected ? " is-selected" : ""}"
            role="radio"
            aria-checked="${selected}"
            data-poll-id="${opt.id}"
          >
            <span class="poll-label">${selected ? "✓ " : ""}${opt.label}</span>
            <span class="poll-pick">${selected ? "YOUR PICK" : "CHOOSE"}</span>
          </button>
        `;
      })
      .join("");

    if (statusNote) {
      statusNote.textContent = state.pollVote
        ? "Your choice is saved only in this browser. It is not a shared or live public vote."
        : "Choose the direction you would back · Your selection stays on this device only.";
    }
  };

  paint();

  container.addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-poll-id]");
    if (!btn) return;
    state.pollVote = btn.getAttribute("data-poll-id");
    saveState(state);
    paint();
    synth.playChord([523.25, 659.25, 783.99], { force: synth.enabled, duration: 0.7 });
    showToast("Your pick is saved on this device.");
  });
}

function renderCapsule(state, synth) {
  const form = document.getElementById("capsule-form");
  const input = document.getElementById("capsule-input");
  const list = document.getElementById("capsule-list");
  if (!form || !input || !list) return;

  const paintList = () => {
    list.innerHTML = "";
    if (state.capsules.length === 0) {
      const empty = document.createElement("li");
      empty.className = "capsule-empty";
      empty.textContent = "No notes here yet. Leave the first idea on this device.";
      list.appendChild(empty);
    }
    state.capsules.slice(0, 5).forEach((entry) => {
      const li = document.createElement("li");
      li.className = "capsule-item";
      const spanText = document.createElement("span");
      spanText.textContent = entry.text;
      const spanTime = document.createElement("span");
      spanTime.className = "capsule-time";
      spanTime.textContent = entry.time;
      li.appendChild(spanText);
      li.appendChild(spanTime);
      list.appendChild(li);
    });
  };

  paintList();

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const cleaned = sanitizeNote(input.value);
    if (!cleaned) {
      showToast("Write a short build note first.");
      return;
    }
    state.capsules.unshift({ text: cleaned, time: "This device" });
    state.capsules = state.capsules.slice(0, 6);
    saveState(state);
    input.value = "";
    paintList();
    synth.playClick(880);
    showToast("2027 note saved in your browser!");
  });
}

function setupStoryProgress() {
  const sections = Array.from(document.querySelectorAll(".story-section"));
  const segContainer = document.getElementById("progress-segments");
  const stepLabel = document.getElementById("chrome-step-label");
  const nextBtn = document.getElementById("nav-next-btn");
  if (!segContainer || sections.length === 0) return;

  segContainer.innerHTML = sections
    .map(
      (sec, idx) => `
      <button
        type="button"
        class="progress-seg${idx === 0 ? " is-active" : ""}"
        data-jump-index="${idx}"
        role="tab"
        aria-label="Jump to ${sec.dataset.stepLabel || `Section ${idx}`}"
      ></button>
    `
    )
    .join("");

  let currentIdx = 0;

  const setActive = (activeIdx) => {
    currentIdx = activeIdx;
    const segs = segContainer.querySelectorAll(".progress-seg");
    segs.forEach((seg, idx) => {
      seg.classList.toggle("is-active", idx === activeIdx);
      seg.classList.toggle("is-passed", idx < activeIdx);
    });
    if (stepLabel && sections[activeIdx]) {
      stepLabel.textContent = sections[activeIdx].dataset.stepLabel || "2026";
    }
    if (nextBtn) {
      nextBtn.textContent = activeIdx >= sections.length - 1 ? "Top ↑" : "Next ↓";
    }
  };

  segContainer.addEventListener("click", (ev) => {
    const seg = ev.target.closest("[data-jump-index]");
    if (!seg) return;
    const idx = Number(seg.getAttribute("data-jump-index"));
    sections[idx]?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      const targetIdx = currentIdx >= sections.length - 1 ? 0 : currentIdx + 1;
      sections[targetIdx]?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const idx = Number(entry.target.dataset.stepIndex || 0);
          setActive(idx);
        }
      });
    },
    { threshold: 0.42 }
  );

  sections.forEach((sec) => observer.observe(sec));
}

function setupCountUpMetrics() {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) return;

  const els = document.querySelectorAll("[data-count-target]");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting || entry.target.dataset.counted === "1") return;
        entry.target.dataset.counted = "1";
        const target = Number(entry.target.dataset.countTarget || 0);
        const suffix = entry.target.dataset.countSuffix || "";
        const duration = 520;
        const start = performance.now();

        const tick = (now) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          const val = Math.max(1, Math.round(target * eased));
          entry.target.textContent = `${val}${suffix}`;
          if (p < 1) requestAnimationFrame(tick);
          else entry.target.textContent = `${target}${suffix}`;
        };
        requestAnimationFrame(tick);
      });
    },
    { threshold: 0.45 }
  );

  els.forEach((el) => observer.observe(el));
}

function setupShareAndExport(synth) {
  const shareBtn = document.getElementById("share-link-btn");
  const downloadBtn = document.getElementById("download-card-btn");

  if (shareBtn) {
    shareBtn.addEventListener("click", async () => {
      const url = window.location.href.split("#")[0];
      const shareData = {
        title: "2026, Pressed to Vinyl — Gideon Bawa",
        text: "Spin through Gideon Bawa's 2026 story: software, AI systems, and music — still unfolding.",
        url,
      };
      try {
        if (navigator.share) {
          await navigator.share(shareData);
          return;
        }
      } catch {
        // Fallback to clipboard
      }
      try {
        await navigator.clipboard.writeText(url);
        synth.playClick(784);
        showToast("Link copied! Ready to share.");
      } catch {
        showToast("Copy the URL from your browser bar to share.");
      }
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener("click", () => {
      const canvas = document.getElementById("wrapped-export-canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // Obsidian background + subtle amber radial glow
      ctx.fillStyle = "#0B0D10";
      ctx.fillRect(0, 0, 1080, 1350);

      const grad = ctx.createRadialGradient(860, 180, 30, 860, 180, 650);
      grad.addColorStop(0, "rgba(245, 185, 66, 0.25)");
      grad.addColorStop(1, "rgba(11, 13, 16, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Outer border
      ctx.strokeStyle = "rgba(245, 185, 66, 0.45)";
      ctx.lineWidth = 4;
      ctx.strokeRect(42, 42, 996, 1266);

      // Top badge
      ctx.fillStyle = "#F5B942";
      ctx.font = "bold 28px monospace";
      ctx.fillText("SIDE A · 2026 YEAR IN REVIEW", 84, 120);

      ctx.fillStyle = "#F5F2EB";
      ctx.font = "bold 76px sans-serif";
      ctx.fillText("2026, Pressed", 84, 215);
      ctx.fillStyle = "#F5B942";
      ctx.fillText("to Vinyl", 84, 300);

      ctx.fillStyle = "#C2BEB4";
      ctx.font = "30px sans-serif";
      ctx.fillText("Gideon Bawa · AI & Full-Stack Systems · Lagos", 84, 360);

      // Divider
      ctx.strokeStyle = "rgba(245, 242, 235, 0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(84, 404);
      ctx.lineTo(996, 404);
      ctx.stroke();

      // Track list summary
      let y = 472;
      MOMENTS.forEach((m) => {
        ctx.fillStyle = "#F5B942";
        ctx.font = "bold 26px monospace";
        ctx.fillText(`${m.trackNumber}  ${m.metric.padEnd(7, " ")}`, 84, y);

        ctx.fillStyle = "#F5F2EB";
        ctx.font = "bold 30px sans-serif";
        ctx.fillText(m.title, 260, y);

        ctx.fillStyle = "#928E85";
        ctx.font = "22px monospace";
        ctx.fillText(`${m.month.toUpperCase()} · ♪ ${m.chordName}`, 260, y + 34);
        y += 102;
      });

      // Footer
      ctx.fillStyle = "#34D399";
      ctx.font = "bold 26px monospace";
      ctx.fillText("github.com/bawagideon · 72+ 2026 REPOS · 100% JSS", 84, 1254);

      const link = document.createElement("a");
      link.download = "gideon-2026-pressed-to-vinyl.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      synth.playChord([523.25, 659.25, 783.99, 987.77], { force: true, duration: 0.9 });
      showToast("2026 Vinyl Card downloaded!");
    });
  }
}

function init() {
  if (new URLSearchParams(window.location.search).get("cover") === "1") {
    document.body.classList.add("is-cover-mode");
  }

  const synth = new StudioSynth();
  const state = loadState();

  renderHeroStats();
  renderMoments(state, synth);
  renderSynthKeys(synth);
  renderPoll(state, synth);
  renderCapsule(state, synth);
  setupStoryProgress();
  setupCountUpMetrics();
  setupShareAndExport(synth);

  const audioBtn = document.getElementById("audio-toggle-btn");
  const audioText = document.getElementById("audio-toggle-text");
  if (audioBtn && audioText) {
    audioBtn.addEventListener("click", () => {
      const next = synth.setEnabled(!synth.enabled);
      audioBtn.setAttribute("aria-pressed", String(next));
      audioText.textContent = next ? "Sound: On" : "Sound: Off";
      showToast(next ? "Studio audio enabled" : "Studio audio muted");
    });
  }

  const heroChordBtn = document.getElementById("hero-play-chord-btn");
  if (heroChordBtn) {
    heroChordBtn.addEventListener("click", () => {
      synth.playChord([261.63, 329.63, 392.0, 493.88, 587.33], { force: true });
      showToast("♪ Opening Chord: Cmaj9");
    });
  }
}

document.addEventListener("DOMContentLoaded", init);
