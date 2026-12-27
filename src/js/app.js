(function () {
  "use strict";

  const i18nBundle = window.PORTFOLIO_I18N || { pt: window.PORTFOLIO_DATA };
  const projectionFactory = window.NeuralProjectionFactory;

  function safeStorageGet(key) {
    try {
      return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      if (window.localStorage) window.localStorage.setItem(key, val);
    } catch (e) {}
  }

  function safeSessionGet(key) {
    try {
      return window.sessionStorage ? window.sessionStorage.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function safeSessionSet(key, val) {
    try {
      if (window.sessionStorage) window.sessionStorage.setItem(key, val);
    } catch (e) {}
  }

  let currentLang = safeStorageGet("portfolio_lang") === "en" && i18nBundle.en ? "en" : "pt";
  let data = i18nBundle[currentLang] || window.PORTFOLIO_DATA;
  let soundEnabled = safeStorageGet("portfolio_sound_enabled") !== "false";

  if (!data || !projectionFactory) {
    return;
  }

  const SECTION_ORDER = ["sobre", "jornada", "habilidades", "lideranca", "projetos", "contato"];

  // Referências de DOM
  const body = document.body;
  const robotNetworkZone = document.getElementById("robot-network-zone");
  const robotFrame = document.getElementById("robot-frame");
  const robotCharacterLayer = document.getElementById("robot-character-layer");
  const robot3DCanvas = document.getElementById("robot-3d-canvas");
  const robotImage = document.getElementById("robot-image");

  const brainLayer = document.getElementById("brain-layer");
  const brainMotionShell = document.getElementById("brain-motion-shell");
  const brainHotspot = document.getElementById("brain-hotspot");
  const brainWebGLCanvas = document.getElementById("brain-webgl-canvas");
  const brainInteractHint = document.getElementById("brain-interact-hint");

  const networkToolbar = document.getElementById("network-toolbar");
  const closeNetworkBtn = document.getElementById("close-network-btn");
  const hologramWiresSvg = document.getElementById("hologram-wires-svg");
  const networkNodesLayer = document.getElementById("network-nodes-layer");

  const sectionBackdrop = document.getElementById("section-panel-backdrop");
  const sectionPanel = document.getElementById("section-panel");
  const backToNetworkBtn = document.getElementById("back-to-network-btn");
  const panelQuickNav = document.getElementById("panel-quick-nav");
  const panelIconBadge = document.getElementById("panel-icon-badge");
  const panelKicker = document.getElementById("panel-kicker");
  const panelTitle = document.getElementById("panel-title");
  const panelSubtitle = document.getElementById("panel-subtitle");
  const panelBody = document.getElementById("panel-body");

  const imageLightbox = document.getElementById("image-lightbox");
  const lightboxScrollStage = document.getElementById("lightbox-scroll-stage");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxPrevBtn = document.getElementById("lightbox-prev-btn");
  const lightboxNextBtn = document.getElementById("lightbox-next-btn");
  const lightboxZoomBtn = document.getElementById("lightbox-zoom-btn");
  const lightboxZoomLabel = document.getElementById("lightbox-zoom-label");
  const lightboxCloseBtn = document.getElementById("lightbox-close-btn");

  const siteHeader = document.getElementById("site-header");
  const skipLink = document.getElementById("skip-link");
  const brandHomeBtn = document.getElementById("brand-home-btn");
  const soundToggleBtn = document.getElementById("sound-toggle-btn");
  const soundToggleLabel = document.getElementById("sound-toggle-label");
  const langToggleBtn = document.getElementById("lang-toggle-btn");
  const menuToggle = document.getElementById("menu-toggle");
  const primaryNav = document.getElementById("primary-nav");
  const heroCodeCard = document.getElementById("hero-code-card");
  const copyCodeBtn = document.getElementById("copy-code-btn");
  const networkPinBadge = document.getElementById("network-pin-badge");
  const lightboxCloseLabel = document.getElementById("lightbox-close-label");
  const bgCanvas = document.getElementById("bg-futuristic-canvas");
  const hologramBrainVideo = document.getElementById("hologram-brain-video");
  const hudCoreStatus = document.getElementById("hud-core-status");
  const hudTierBadge = document.getElementById("hud-tier-badge");

  const paletteToggleBtn = document.getElementById("palette-toggle-btn");
  const paletteBtnLabel = document.getElementById("palette-btn-label");
  const paletteBackdrop = document.getElementById("command-palette-backdrop");
  const paletteTitle = document.getElementById("palette-title");
  const paletteInput = document.getElementById("command-palette-input");
  const paletteList = document.getElementById("command-palette-list");
  const paletteHint = document.getElementById("command-palette-hint");
  const paletteCloseBtn = document.getElementById("command-palette-close");

  const introPortal = document.getElementById("intro-portal");
  const introPortalCanvas = document.getElementById("intro-portal-canvas");
  const introPortalKicker = document.getElementById("intro-portal-kicker");
  const introPortalTitle = document.getElementById("intro-portal-title");
  const introPortalSubtitle = document.getElementById("intro-portal-subtitle");
  const introPortalEnterBtn = document.getElementById("intro-portal-enter-btn");
  const introPortalEnterLabel = document.getElementById("intro-portal-enter-label");
  const introTelemetryNum = document.getElementById("intro-telemetry-num");
  const introTelemetryStatus = document.getElementById("intro-telemetry-status");
  const introTelemetryLog = document.getElementById("intro-telemetry-log");
  const introPortalTelemetry = document.getElementById("intro-portal-telemetry");

  let bgWebGL = null;
  let robot3D = null;
  let neuralWebGL = null;
  let activeTier = "HIGH";

  let bgAnimId = null;
  let bgParticles = [];
  let bgPulses = [];
  let bgWidth = 0;
  let bgHeight = 0;

  let transitionTimerId = null;
  let transitionToken = 0;

  let sceneState = "idle"; // 'idle' | 'open' | 'section'
  let isPinned = false;
  let activeSectionId = null;
  let sectionOrigin = "network"; // 'network' | 'nav'
  let activeSkillFilter = "all";
  let activeEngTab = "effects";
  let activeEngEffect = 0;
  let lastTriggerEl = null;
  let hoverCloseTimer = null;
  let lastPointerType = "mouse";

  const SoundFX = (function () {
    const AUDIO_SRC = "assets/audio/touch-click.mp4";
    let audioCtx = null;
    let rawAudioPromise = null;
    let decodedClip = null; // { buffer, startSec, durationSec }
    let decodePromise = null;
    let lastHoverAt = 0;

    function prefetchBytes() {
      if (rawAudioPromise || typeof window.fetch !== "function") return rawAudioPromise;
      rawAudioPromise = window
        .fetch(AUDIO_SRC)
        .then(function (res) {
          if (!res.ok) throw new Error("audio fetch failed");
          return res.arrayBuffer();
        })
        .catch(function () {
          return null;
        });
      return rawAudioPromise;
    }

    // Inicia prefetch silencioso da faixa sem criar AudioContext antes de um gesto
    prefetchBytes();

    function findActiveSlice(buffer) {
      const channels = buffer.numberOfChannels;
      const len = buffer.length;
      const sr = buffer.sampleRate || 44100;
      let peak = 0;

      for (let c = 0; c < channels; c++) {
        const ch = buffer.getChannelData(c);
        for (let i = 0; i < len; i++) {
          const abs = Math.abs(ch[i]);
          if (abs > peak) peak = abs;
        }
      }

      if (peak < 0.004) {
        return { buffer: buffer, startSec: 0, durationSec: Math.min(0.6, buffer.duration) };
      }

      const onsetThresh = peak * 0.06;
      const endThresh = peak * 0.022;
      let startIdx = 0;

      for (let i = 0; i < len; i++) {
        let m = 0;
        for (let c = 0; c < channels; c++) {
          const abs = Math.abs(buffer.getChannelData(c)[i]);
          if (abs > m) m = abs;
        }
        if (m >= onsetThresh) {
          startIdx = Math.max(0, i - Math.round(sr * 0.008));
          break;
        }
      }

      const silenceWindow = Math.round(sr * 0.1);
      let silentCount = 0;
      let endIdx = Math.min(len, startIdx + Math.round(sr * 1.4));

      for (let i = startIdx + Math.round(sr * 0.05); i < endIdx; i++) {
        let m = 0;
        for (let c = 0; c < channels; c++) {
          const abs = Math.abs(buffer.getChannelData(c)[i]);
          if (abs > m) m = abs;
        }
        if (m < endThresh) {
          silentCount += 1;
          if (silentCount >= silenceWindow) {
            endIdx = i - silenceWindow + Math.round(sr * 0.03);
            break;
          }
        } else {
          silentCount = 0;
        }
      }

      const startSec = startIdx / sr;
      const durationSec = Math.max(0.09, Math.min(1.4, (endIdx - startIdx) / sr));
      return { buffer: buffer, startSec: startSec, durationSec: durationSec };
    }

    function ensureDecoded(ctx) {
      if (decodedClip) return Promise.resolve(decodedClip);
      if (decodePromise) return decodePromise;

      decodePromise = prefetchBytes()
        .then(function (bytes) {
          if (!bytes || !ctx || typeof ctx.decodeAudioData !== "function") return null;
          return ctx.decodeAudioData(bytes.slice(0));
        })
        .then(function (buffer) {
          if (!buffer) return null;
          decodedClip = findActiveSlice(buffer);
          return decodedClip;
        })
        .catch(function () {
          return null;
        });
      return decodePromise;
    }

    function getContext(allowCreate) {
      if (!soundEnabled) return null;
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;

      if (!audioCtx && allowCreate) {
        try {
          audioCtx = new AudioCtor();
        } catch (e) {
          return null;
        }
      }
      if (audioCtx && audioCtx.state === "suspended" && allowCreate) {
        audioCtx.resume().catch(function () {});
      }
      if (audioCtx && allowCreate) {
        ensureDecoded(audioCtx);
      }
      return audioCtx;
    }

    function playTone(ctx, freqStart, freqEnd, durationSec, peakGain, waveType) {
      if (!ctx || ctx.state !== "running") return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = waveType || "sine";
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + durationSec);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    }

    function playClip(ctx, gainLevel, rate, fallbackFn) {
      if (!ctx || !soundEnabled) return;
      if (decodedClip) {
        if (ctx.state !== "running") return;
        const now = ctx.currentTime;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = decodedClip.buffer;
        src.playbackRate.value = rate || 1;
        const dur = decodedClip.durationSec / (rate || 1);

        gain.gain.setValueAtTime(gainLevel, now);
        if (dur > 0.04) {
          gain.gain.setValueAtTime(gainLevel, now + dur - 0.016);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        }

        src.connect(gain);
        gain.connect(ctx.destination);
        src.start(now, decodedClip.startSec, decodedClip.durationSec);
        return;
      }

      ensureDecoded(ctx).then(function (clip) {
        if (!soundEnabled || ctx.state !== "running") return;
        if (clip) {
          playClip(ctx, gainLevel, rate, fallbackFn);
        } else if (fallbackFn) {
          fallbackFn(ctx);
        }
      });
    }

    function triggerAction(gainLevel, rate, fallbackFn) {
      if (!soundEnabled) return;
      const ctx = getContext(true);
      if (!ctx) return;
      const run = function () {
        playClip(ctx, gainLevel, rate, fallbackFn);
      };
      if (ctx.state === "suspended") {
        ctx.resume().then(run).catch(function () {});
        return;
      }
      run();
    }

    return {
      hoverTick: function () {
        if (!soundEnabled) return;
        const nowMs = performance.now();
        if (nowMs - lastHoverAt < 95) return;
        lastHoverAt = nowMs;
        // Só dispara em hover se o AudioContext já tiver sido liberado por um gesto
        const ctx = getContext(false);
        if (!ctx || ctx.state !== "running") return;
        playTone(ctx, 740, 920, 0.055, 0.02, "triangle");
      },
      tap: function () {
        triggerAction(0.58, 1.0, function (ctx) {
          playTone(ctx, 560, 760, 0.09, 0.036, "sine");
        });
      },
      open: function () {
        triggerAction(0.64, 1.03, function (ctx) {
          playTone(ctx, 420, 660, 0.14, 0.032, "sine");
          playTone(ctx, 630, 940, 0.14, 0.016, "triangle");
        });
      },
      close: function () {
        triggerAction(0.42, 0.92, function (ctx) {
          playTone(ctx, 520, 340, 0.11, 0.026, "sine");
        });
      },
      portalWarp: function (durationSec) {
        const noop = { stop: function () {} };
        if (!soundEnabled) return noop;
        const ctx = getContext(true);
        if (!ctx) return noop;

        const dur = Math.max(1.8, durationSec || 3.4);
        const nodesToStop = [];
        let masterGain = null;

        function startSound() {
          if (!soundEnabled || ctx.state !== "running") return;
          const now = ctx.currentTime;
          masterGain = ctx.createGain();
          masterGain.gain.setValueAtTime(0.0001, now);
          masterGain.gain.exponentialRampToValueAtTime(0.18, now + 0.45);
          masterGain.gain.setValueAtTime(0.18, now + dur - 0.65);
          masterGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          masterGain.connect(ctx.destination);

          // 1. Sub-bass cinematográfico crescente
          const subOsc = ctx.createOscillator();
          const subGain = ctx.createGain();
          subOsc.type = "sine";
          subOsc.frequency.setValueAtTime(48, now);
          subOsc.frequency.exponentialRampToValueAtTime(112, now + dur * 0.72);
          subOsc.frequency.exponentialRampToValueAtTime(42, now + dur);
          subGain.gain.setValueAtTime(0.6, now);
          subOsc.connect(subGain);
          subGain.connect(masterGain);
          subOsc.start(now);
          subOsc.stop(now + dur + 0.05);
          nodesToStop.push(subOsc);

          // 2. Pad harmônico espacial (C4 + G4 + D5)
          [261.63, 392.0, 587.33].forEach(function (freq, idx) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = idx === 2 ? "triangle" : "sine";
            osc.frequency.setValueAtTime(freq * 0.96, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.08, now + dur * 0.85);
            g.gain.setValueAtTime(0.0001, now);
            g.gain.exponentialRampToValueAtTime(0.16 / (idx + 1), now + 0.55);
            g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(g);
            g.connect(masterGain);
            osc.start(now);
            osc.stop(now + dur + 0.05);
            nodesToStop.push(osc);
          });

          // 3. Varredura de dobra espacial (ruído filtrado suave)
          const bufLen = Math.floor(ctx.sampleRate * dur);
          const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
          const ch = noiseBuf.getChannelData(0);
          for (let i = 0; i < bufLen; i++) {
            ch[i] = Math.random() * 2 - 1;
          }
          const noiseSrc = ctx.createBufferSource();
          noiseSrc.buffer = noiseBuf;
          const filter = ctx.createBiquadFilter();
          filter.type = "bandpass";
          filter.Q.value = 1.8;
          filter.frequency.setValueAtTime(160, now);
          filter.frequency.exponentialRampToValueAtTime(2200, now + dur * 0.72);
          filter.frequency.exponentialRampToValueAtTime(280, now + dur);

          const noiseGain = ctx.createGain();
          noiseGain.gain.setValueAtTime(0.0001, now);
          noiseGain.gain.exponentialRampToValueAtTime(0.18, now + dur * 0.65);
          noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

          noiseSrc.connect(filter);
          filter.connect(noiseGain);
          noiseGain.connect(masterGain);
          noiseSrc.start(now);
          noiseSrc.stop(now + dur + 0.05);
          nodesToStop.push(noiseSrc);
        }

        if (ctx.state === "suspended") {
          ctx.resume().then(startSound).catch(function () {});
        } else {
          startSound();
        }

        return {
          stop: function () {
            if (masterGain && ctx.state === "running") {
              try {
                const t = ctx.currentTime;
                masterGain.gain.cancelScheduledValues(t);
                masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), t);
                masterGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
              } catch (e) {}
            }
            setTimeout(function () {
              nodesToStop.forEach(function (n) {
                try {
                  n.stop();
                } catch (e) {}
              });
            }, 160);
          }
        };
      }
    };
  })();

  function updateSoundButtonUI() {
    if (!soundToggleBtn) return;
    const ui = data.ui;
    soundToggleBtn.setAttribute("aria-pressed", String(soundEnabled));
    soundToggleBtn.classList.toggle("is-muted", !soundEnabled);
    soundToggleBtn.setAttribute(
      "aria-label",
      soundEnabled ? ui.soundMuteAriaLabel : ui.soundUnmuteAriaLabel
    );
    if (soundToggleLabel) {
      soundToggleLabel.textContent = soundEnabled ? ui.soundOnLabel : ui.soundOffLabel;
    }
  }

  function updateLangButtonUI() {
    if (!langToggleBtn) return;
    langToggleBtn.setAttribute("data-lang", currentLang);
    langToggleBtn.setAttribute("aria-label", data.ui.langToggleAriaLabel);
    const segs = langToggleBtn.querySelectorAll("[data-lang-code]");
    segs.forEach(function (seg) {
      seg.classList.toggle("is-active", seg.getAttribute("data-lang-code") === currentLang);
    });
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function isSaveDataMode() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    return Boolean(conn && conn.saveData);
  }

  function syncVideoPlayback(videoEl, paused) {
    if (!videoEl) {
      return;
    }
    if (paused || prefersReducedMotion()) {
      videoEl.pause();
    } else {
      videoEl.play().catch(function () {});
    }
  }

  function spawnClickWave(clientX, clientY) {
    if (prefersReducedMotion() || activeTier === "SAFE_2D") return;
    if (!isFinite(clientX) || !isFinite(clientY)) return;
    const wave = document.createElement("span");
    wave.className = "click-ripple-wave";
    wave.setAttribute("aria-hidden", "true");
    wave.style.left = clientX + "px";
    wave.style.top = clientY + "px";
    document.body.appendChild(wave);
    window.setTimeout(function () {
      if (wave.parentNode) wave.parentNode.removeChild(wave);
    }, 720);
  }

  function copyPlainText(text, onDone) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onDone).catch(function () {
        fallbackCopy(text);
        onDone();
      });
    } else {
      fallbackCopy(text);
      onDone();
    }

    function fallbackCopy(val) {
      const temp = document.createElement("textarea");
      temp.value = val;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      try {
        document.execCommand("copy");
      } catch (e) {}
      document.body.removeChild(temp);
    }
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function populateStaticContent() {
    const ui = data.ui;
    document.documentElement.lang = data.langCode || "pt-BR";
    document.title = data.seo.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute("content", data.seo.description);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", data.seo.title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", data.seo.description);
    const ogLocale = document.querySelector('meta[property="og:locale"]');
    if (ogLocale) ogLocale.setAttribute("content", currentLang === "en" ? "en_US" : "pt_BR");
    const twTitle = document.querySelector('meta[name="twitter:title"]');
    if (twTitle) twTitle.setAttribute("content", data.seo.title);
    const twDesc = document.querySelector('meta[name="twitter:description"]');
    if (twDesc) twDesc.setAttribute("content", data.seo.description);

    if (paletteToggleBtn) paletteToggleBtn.setAttribute("aria-label", ui.paletteBtnAria);
    if (paletteBtnLabel) paletteBtnLabel.textContent = ui.paletteBtnLabel;
    if (paletteTitle) paletteTitle.textContent = ui.paletteTitle;
    if (paletteInput) {
      paletteInput.setAttribute("placeholder", ui.paletteSearchPlaceholder);
      paletteInput.setAttribute("aria-label", ui.paletteSearchLabel);
    }
    if (paletteHint) paletteHint.textContent = ui.paletteHint;
    syncHudLabels();

    if (skipLink) skipLink.textContent = ui.skipLink;
    if (introPortal) introPortal.setAttribute("aria-label", ui.introDialogLabel);
    if (introPortalKicker) {
      const kickerText = introPortalKicker.querySelector("span:last-child");
      if (kickerText) {
        kickerText.textContent = ui.introKicker;
      } else {
        introPortalKicker.textContent = ui.introKicker;
      }
    }
    if (introPortalTitle) {
      introPortalTitle.textContent = ui.introTitle;
      introPortalTitle.setAttribute("data-text", ui.introTitle);
    }
    if (introPortalSubtitle) introPortalSubtitle.textContent = ui.introSubtitle;
    if (introPortalEnterBtn) introPortalEnterBtn.setAttribute("aria-label", ui.introAriaEnter);
    if (introPortalEnterLabel) introPortalEnterLabel.textContent = ui.introEnterLabel;
    if (brainInteractHint && ui.brainHoverHint) brainInteractHint.textContent = ui.brainHoverHint;
    if (brandHomeBtn) brandHomeBtn.setAttribute("aria-label", ui.brandAriaLabel);
    if (primaryNav) primaryNav.setAttribute("aria-label", ui.navAriaLabel);

    const homeNavBtn = primaryNav && primaryNav.querySelector('[data-nav-action="idle"]');
    if (homeNavBtn) homeNavBtn.textContent = ui.homeLabel;
    const netNavBtn = primaryNav && primaryNav.querySelector('[data-nav-action="network"]');
    if (netNavBtn) netNavBtn.textContent = ui.fanLabel;

    SECTION_ORDER.forEach(function (id) {
      const btn = primaryNav && primaryNav.querySelector('[data-nav-section="' + id + '"]');
      if (btn && data.sections[id]) {
        btn.textContent = data.sections[id].label;
      }
    });

    if (menuToggle) {
      const isOpenMenu = primaryNav && primaryNav.classList.contains("is-open");
      menuToggle.setAttribute("aria-label", isOpenMenu ? ui.menuCloseAriaLabel : ui.menuOpenAriaLabel);
    }
    if (networkPinBadge) networkPinBadge.textContent = ui.networkPinned;
    if (heroCodeCard) heroCodeCard.setAttribute("aria-label", ui.codeCardAriaLabel);
    if (copyCodeBtn && !copyCodeBtn.classList.contains("is-copied")) {
      copyCodeBtn.textContent = ui.copyCode;
      copyCodeBtn.setAttribute("aria-label", ui.copyCodeAriaLabel);
    }
    if (imageLightbox) imageLightbox.setAttribute("aria-label", ui.lightboxAriaLabel);
    if (lightboxCloseBtn) lightboxCloseBtn.setAttribute("aria-label", ui.lightboxCloseAriaLabel);
    if (lightboxCloseLabel) lightboxCloseLabel.textContent = ui.lightboxCloseText;
    if (lightboxPrevBtn) lightboxPrevBtn.setAttribute("aria-label", ui.lightboxPrevAriaLabel);
    if (lightboxNextBtn) lightboxNextBtn.setAttribute("aria-label", ui.lightboxNextAriaLabel);

    const avatarWrap = document.getElementById("hero-avatar-wrap");
    const avatarImg = document.getElementById("hero-avatar");
    if (avatarWrap && avatarImg) {
      if (data.hero.avatarSrc) {
        avatarImg.src = data.hero.avatarSrc;
        avatarImg.alt = data.hero.avatarAlt || data.hero.name;
        avatarWrap.hidden = false;
      } else {
        avatarWrap.hidden = true;
      }
    }

    if (robotImage && data.hero.robotSrc) {
      robotImage.src = data.hero.robotSrc;
      robotImage.alt = data.hero.robotAlt || robotImage.alt;
    }

    const hologramBrainHd = document.getElementById("hologram-brain-hd");
    if (hologramBrainHd && data.hero.brainSrc) {
      if (hologramBrainHd.getAttribute("src") !== data.hero.brainSrc) {
        hologramBrainHd.setAttribute("src", data.hero.brainSrc);
      }
    }

    if (hologramBrainVideo && data.hero.brainVideoSrc) {
      if (hologramBrainVideo.getAttribute("src") !== data.hero.brainVideoSrc) {
        hologramBrainVideo.setAttribute("src", data.hero.brainVideoSrc);
      }
      if (prefersReducedMotion()) {
        hologramBrainVideo.removeAttribute("autoplay");
        hologramBrainVideo.pause();
      } else {
        hologramBrainVideo.play().catch(function () {});
      }
    }

    const eyebrowEl = document.getElementById("hero-eyebrow");
    runCipherReveal(eyebrowEl, data.hero.eyebrow, 240);
    document.getElementById("hero-name").innerHTML =
      escapeHtml(data.hero.name) + '<span class="hero-name-dot" aria-hidden="true">.</span>';
    document.getElementById("hero-summary").textContent = data.hero.summary;

    const statsContainer = document.getElementById("hero-stats");
    if (statsContainer && Array.isArray(data.hero.stats)) {
      statsContainer.setAttribute("aria-label", ui.statsAriaLabel);
      statsContainer.innerHTML = data.hero.stats
        .map(function (stat) {
          const inner =
            '<span class="hero-metric-value">' +
            escapeHtml(stat.value) +
            "</span>" +
            '<span class="hero-metric-label">' +
            escapeHtml(stat.label) +
            "</span>";

          if (stat.href) {
            return (
              '<a class="hero-metric-item hero-metric-link" href="' +
              escapeHtml(stat.href) +
              '" target="_blank" rel="noopener noreferrer"' +
              (stat.ariaLabel ? ' aria-label="' + escapeHtml(stat.ariaLabel) + '"' : "") +
              ">" +
              inner +
              "</a>"
            );
          }

          return '<div class="hero-metric-item">' + inner + "</div>";
        })
        .join("");
    }

    const langsContainer = document.getElementById("hero-languages");
    if (langsContainer && Array.isArray(data.hero.languages)) {
      langsContainer.setAttribute("aria-label", ui.languagesAriaLabel);
      langsContainer.innerHTML = data.hero.languages
        .map(function (lang) {
          return (
            '<div class="hero-lang-item">' +
            '<span class="hero-lang-name">' +
            escapeHtml(lang.name) +
            "</span>" +
            '<span class="hero-lang-level">' +
            escapeHtml(lang.level) +
            "</span>" +
            "</div>"
          );
        })
        .join("");
    }

    const codeCfg = data.hero.codeSnippet;
    const codePathEl = document.getElementById("hero-code-path");
    const codeContentEl = document.getElementById("hero-code-content");
    if (codeCfg && codePathEl && codeContentEl) {
      codePathEl.textContent = codeCfg.path;
      const stackLines = (codeCfg.stack || [])
        .map(function (item) {
          return '      <span class="tok-str">"' + escapeHtml(item) + '"</span>,';
        })
        .join("\n");
      const interestLines = (codeCfg.interests || [])
        .map(function (item) {
          return '      <span class="tok-str">"' + escapeHtml(item) + '"</span>,';
        })
        .join("\n");

      codeContentEl.innerHTML =
        '<span class="tok-kw">class</span> <span class="tok-cls">Developer</span>:\n' +
        '  <span class="tok-kw">def</span> <span class="tok-fn">__init__</span>(<span class="tok-self">self</span>):\n' +
        '    <span class="tok-self">self</span>.name = <span class="tok-str">"' + escapeHtml(codeCfg.name) + '"</span>\n' +
        '    <span class="tok-self">self</span>.months = <span class="tok-str">"' + escapeHtml(codeCfg.monthsBuilding) + '"</span>\n' +
        '    <span class="tok-self">self</span>.projects = <span class="tok-num">' + escapeHtml(codeCfg.projectsCount) + '</span>\n' +
        '    <span class="tok-self">self</span>.stack = [\n' +
        stackLines + "\n" +
        '    ]\n' +
        '    <span class="tok-self">self</span>.interests = [\n' +
        interestLines + "\n" +
        '    ]\n\n' +
        '<span class="tok-kw">if</span> __name__ == <span class="tok-str">"__main__"</span>:\n' +
        '  <span class="tok-cls">Developer</span>()';
    }

    brainHotspot.setAttribute("aria-label", data.hero.brainAriaLabel);

    document.getElementById("close-network-label").textContent = ui.closeFanLabel;
    const backLbl = document.getElementById("back-to-network-label");
    if (backLbl) {
      backLbl.textContent = sectionOrigin === "nav" ? ui.backToHomeLabel : ui.backToFanLabel;
    }
    if (panelQuickNav) panelQuickNav.setAttribute("aria-label", ui.quickNavAriaLabel);
    if (lightboxZoomLabel) {
      const zoomed = lightboxScrollStage && lightboxScrollStage.classList.contains("is-zoomed");
      lightboxZoomLabel.textContent = zoomed ? ui.lightboxZoomOut : ui.lightboxZoomIn;
    }
    updateSoundButtonUI();
    updateLangButtonUI();
  }

  function applyLanguage(nextLang) {
    if (!i18nBundle[nextLang]) return;
    currentLang = nextLang;
    data = i18nBundle[currentLang];
    window.PORTFOLIO_DATA = data;
    safeStorageSet("portfolio_lang", currentLang);

    populateStaticContent();

    const labelsMap = {};
    SECTION_ORDER.forEach(function (id) {
      if (data.sections[id]) {
        labelsMap[id] = data.sections[id].label;
      }
    });
    neuralProjection.setLabels(labelsMap, data.ui.nodeAriaPrefix);
    updateNodeCaption(activeSectionId);

    if (sceneState === "section" && activeSectionId) {
      renderSectionBody(activeSectionId);
    }
    if (paletteBackdrop && !paletteBackdrop.hidden) {
      renderPaletteList(paletteInput ? paletteInput.value : "");
    }
  }

  const CIPHER_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/";
  const VISOR_NODE_COORDS = {
    sobre: { fx: 0, fy: -0.45 },
    jornada: { fx: -0.85, fy: -0.65 },
    habilidades: { fx: 0.85, fy: -0.65 },
    lideranca: { fx: 0.9, fy: 0.05 },
    projetos: { fx: 0.78, fy: 0.55 },
    contato: { fx: -0.78, fy: 0.55 }
  };

  function runCipherReveal(el, targetText, durationMs) {
    if (!el) return;
    const finalStr = String(targetText || "");
    if (!finalStr || prefersReducedMotion()) {
      el.textContent = finalStr;
      return;
    }

    const token = Number(el.dataset.cipherToken || 0) + 1;
    el.dataset.cipherToken = String(token);
    const totalMs = durationMs || 220;
    const startMs = performance.now();

    function frame(nowMs) {
      if (Number(el.dataset.cipherToken) !== token) return;
      const t = Math.min(1, (nowMs - startMs) / totalMs);
      const locked = Math.floor(t * finalStr.length);
      let out = "";
      for (let i = 0; i < finalStr.length; i++) {
        const ch = finalStr[i];
        if (i < locked || ch === " " || ch === "." || ch === "|" || ch === "&") {
          out += ch;
        } else {
          out += CIPHER_CHARS[Math.floor(Math.random() * CIPHER_CHARS.length)];
        }
      }
      el.textContent = out;
      if (t < 1) {
        requestAnimationFrame(frame);
      } else {
        el.textContent = finalStr;
      }
    }

    requestAnimationFrame(frame);
  }

  function updateNodeCaption(sectionId) {
    if (!sectionId || !data.sections[sectionId] || sceneState === "idle") {
      brainLayer.classList.remove("is-primed");
      if (robotNetworkZone) {
        robotNetworkZone.classList.remove("is-node-focused");
        robotNetworkZone.style.setProperty("--visor-fx", "0");
        robotNetworkZone.style.setProperty("--visor-fy", "0");
      }
      return;
    }

    brainLayer.classList.toggle("is-primed", sectionId === "sobre");
    if (robotNetworkZone) {
      const coords = VISOR_NODE_COORDS[sectionId] || { fx: 0, fy: 0 };
      robotNetworkZone.classList.add("is-node-focused");
      robotNetworkZone.style.setProperty("--visor-fx", String(coords.fx));
      robotNetworkZone.style.setProperty("--visor-fy", String(coords.fy));
    }

    const btn = neuralProjection.getNodeButton(sectionId);
    const labelEl = btn && btn.querySelector(".fan-node-label");
    if (labelEl && data.sections[sectionId].label) {
      runCipherReveal(labelEl, data.sections[sectionId].label, 190);
    }
  }

  const neuralProjection = projectionFactory.create({
    wiresSvg: hologramWiresSvg,
    nodesLayer: networkNodesLayer,
    nodeAriaPrefix: data.ui.nodeAriaPrefix,
    onFocusSection: updateNodeCaption,
    onHoverSound: function () {
      SoundFX.hoverTick();
    },
    onSelectSection: function (sectionId, triggerEl) {
      SoundFX.tap();
      selectSection(sectionId, triggerEl);
    }
  });

  // Fundo futurista leve em GPU (WebGL shader + rede neural 3D) com fallback 2D estático
  function initFuturisticBackdrop() {
    if (!bgCanvas) return;

    function initStaticCanvasFallback() {
      const ctx = bgCanvas.getContext("2d");
      if (!ctx) return;

      function drawStaticFallback() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        bgWidth = window.innerWidth;
        bgHeight = window.innerHeight;
        bgCanvas.width = Math.floor(bgWidth * dpr);
        bgCanvas.height = Math.floor(bgHeight * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        ctx.clearRect(0, 0, bgWidth, bgHeight);

        const count = bgWidth < 768 ? 24 : 42;
        bgParticles = [];
        for (let i = 0; i < count; i++) {
          bgParticles.push({
            x: Math.random() * bgWidth,
            y: Math.random() * bgHeight,
            r: i % 5 === 0 ? 2.1 : 1.1,
            alpha: i % 5 === 0 ? 0.55 : 0.25
          });
        }

        const maxDistSq = 155 * 155;
        for (let i = 0; i < bgParticles.length; i++) {
          const p = bgParticles[i];
          for (let j = i + 1; j < bgParticles.length; j++) {
            const q = bgParticles[j];
            const dx = p.x - q.x;
            const dy = p.y - q.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < maxDistSq) {
              ctx.strokeStyle = "rgba(239, 35, 60, " + ((1 - Math.sqrt(dSq) / 155) * 0.24).toFixed(3) + ")";
              ctx.lineWidth = 0.8;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.stroke();
            }
          }
          ctx.fillStyle = "rgba(255, 168, 178, " + p.alpha + ")";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      drawStaticFallback();
      window.addEventListener("resize", drawStaticFallback);
    }

    if (supportsWebGLContext() && !prefersReducedMotion() && !isSaveDataMode()) {
      const bgModuleUrl = new URL("src/js/bg-futuristic-webgl.js?v=20261226", document.baseURI).href;
      import(bgModuleUrl)
        .then(function (mod) {
          if (!mod || typeof mod.mountFuturisticBackdropWebGL !== "function") {
            initStaticCanvasFallback();
            return;
          }
          bgWebGL = mod.mountFuturisticBackdropWebGL({
            canvas: bgCanvas,
            open: sceneState === "open" || sceneState === "section",
            dimmed: sceneState === "section",
            paused: document.hidden || prefersReducedMotion()
          });
        })
        .catch(function () {
          initStaticCanvasFallback();
        });
    } else {
      initStaticCanvasFallback();
    }

    document.addEventListener("visibilitychange", function () {
      if (bgWebGL) {
        bgWebGL.setState({ paused: document.hidden || prefersReducedMotion() });
      }
    });
  }

  // Pausa animações contínuas quando a cena sai da tela ou a aba fica oculta
  let isOffscreen = false;
  function syncPauseState() {
    const paused = isOffscreen || document.hidden || prefersReducedMotion();
    body.classList.toggle("is-scene-paused", paused);
    neuralProjection.setPaused(paused);
    syncVideoPlayback(hologramBrainVideo, paused);
    if (bgWebGL) {
      bgWebGL.setState({ paused: document.hidden || prefersReducedMotion() });
    }
    if (robot3D) {
      robot3D.setState({ paused: paused });
    }
    if (neuralWebGL) {
      neuralWebGL.setState({ paused: paused });
    }
  }

  function supportsWebGLContext() {
    try {
      const testCanvas = document.createElement("canvas");
      return Boolean(
        window.WebGLRenderingContext &&
          (testCanvas.getContext("webgl2") || testCanvas.getContext("webgl") || testCanvas.getContext("experimental-webgl"))
      );
    } catch (e) {
      return false;
    }
  }

  function detectAdaptiveTier() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const saveData = Boolean(conn && conn.saveData);
    if (prefersReducedMotion() || saveData || !supportsWebGLContext()) {
      return "SAFE_2D";
    }
    const lowMem = typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 4;
    if (window.innerWidth < 768 || lowMem) {
      return "BALANCED";
    }
    return "HIGH";
  }

  function syncHudLabels() {
    if (!data || !data.ui) return;
    if (hudCoreStatus) {
      hudCoreStatus.textContent =
        activeTier === "SAFE_2D" || !neuralWebGL ? data.ui.hudLabelSafe : data.ui.hudLabelReady;
    }
    if (hudTierBadge) {
      hudTierBadge.textContent =
        activeTier === "HIGH"
          ? data.ui.hudTierHigh
          : activeTier === "BALANCED"
            ? data.ui.hudTierBalanced
            : data.ui.hudTierSafe;
    }
  }

  function applyAdaptiveTier(nextTier) {
    activeTier = nextTier;
    body.setAttribute("data-quality-tier", activeTier);
    if (activeTier === "SAFE_2D" && neuralWebGL) {
      neuralWebGL.dispose();
      neuralWebGL = null;
    } else if (neuralWebGL && (activeTier === "HIGH" || activeTier === "BALANCED")) {
      neuralWebGL.setTier(activeTier);
    }
    if (activeTier === "SAFE_2D" && robot3D) {
      robot3D.dispose();
      robot3D = null;
    } else if (robot3D && (activeTier === "HIGH" || activeTier === "BALANCED")) {
      robot3D.setTier(activeTier);
    }
    if (activeTier === "SAFE_2D" && bgWebGL) {
      bgWebGL.dispose();
      bgWebGL = null;
    }
    syncHudLabels();
  }

  function initRobot3D() {
    // Mantém o robô grafite original (assets/images/robot-graphite.jpg) ativo sem substituição 3D.
    return;
  }

  function initNeuralWebGLCore() {
    applyAdaptiveTier(detectAdaptiveTier());
    if (
      neuralWebGL ||
      activeTier === "SAFE_2D" ||
      !brainWebGLCanvas ||
      !supportsWebGLContext() ||
      prefersReducedMotion() ||
      isSaveDataMode()
    ) {
      syncHudLabels();
      return;
    }
    const neuralModuleUrl = new URL("src/js/neural-webgl.js?v=20261226", document.baseURI).href;
    import(neuralModuleUrl)
      .then(function (mod) {
        if (!mod || typeof mod.mountNeuralCoreWebGL !== "function" || neuralWebGL) return;
        neuralWebGL = mod.mountNeuralCoreWebGL({
          canvas: brainWebGLCanvas,
          hostLayer: brainLayer,
          tier: activeTier === "BALANCED" ? "BALANCED" : "HIGH",
          paused: document.hidden || isOffscreen || prefersReducedMotion(),
          onSlowFrames: function () {
            if (activeTier === "HIGH") {
              applyAdaptiveTier("BALANCED");
            }
          }
        });
        syncHudLabels();
      })
      .catch(function () {
        syncHudLabels();
      });
  }

  if (typeof IntersectionObserver === "function" && robotNetworkZone) {
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          isOffscreen = !entry.isIntersecting;
          syncPauseState();
        });
      },
      { threshold: 0.05 }
    );
    observer.observe(robotNetworkZone);
  }

  document.addEventListener("visibilitychange", syncPauseState);

  function closeMobileMenu() {
    primaryNav.classList.remove("is-open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", data.ui.menuOpenAriaLabel);
  }

  function getPlainDeveloperCode() {
    const codeCfg = data.hero.codeSnippet;
    if (!codeCfg) return "";
    const stackLines = (codeCfg.stack || [])
      .map(function (item) {
        return '      "' + item + '",';
      })
      .join("\n");
    const interestLines = (codeCfg.interests || [])
      .map(function (item) {
        return '      "' + item + '",';
      })
      .join("\n");

    return (
      "class Developer:\n" +
      "  def __init__(self):\n" +
      '    self.name = "' + codeCfg.name + '"\n' +
      '    self.months = "' + codeCfg.monthsBuilding + '"\n' +
      "    self.projects = " + codeCfg.projectsCount + "\n" +
      "    self.stack = [\n" +
      stackLines + "\n" +
      "    ]\n" +
      "    self.interests = [\n" +
      interestLines + "\n" +
      "    ]\n\n" +
      'if __name__ == "__main__":\n' +
      "  Developer()"
    );
  }

  function syncBodyScrollLock() {
    const isIntroOpen = Boolean(introPortal && !introPortal.hidden);
    const isPanelOpen = !sectionBackdrop.hidden;
    const isLightboxOpen = imageLightbox && !imageLightbox.hidden;
    const isPaletteOpen = paletteBackdrop && !paletteBackdrop.hidden;
    body.classList.toggle("is-modal-open", isIntroOpen || isPanelOpen || isLightboxOpen || isPaletteOpen);
  }

  function trapFocus(container, event) {
    if (event.key !== "Tab" || !container) return;
    const focusables = Array.prototype.slice.call(
      container.querySelectorAll(
        'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(function (el) {
      return el.offsetParent !== null || el === document.activeElement;
    });

    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function updateControlsAndNav() {
    const isOpen = sceneState === "open" || sceneState === "section";
    brainHotspot.setAttribute("aria-expanded", String(isOpen));

    body.classList.toggle("is-network-pinned", isPinned);
    if (networkToolbar) {
      networkToolbar.hidden = true;
    }

    const actionButtons = primaryNav.querySelectorAll("[data-nav-action]");
    const sectionButtons = primaryNav.querySelectorAll("[data-nav-section]");

    actionButtons.forEach(function (btn) {
      const action = btn.getAttribute("data-nav-action");
      const active =
        (action === "idle" && sceneState === "idle") ||
        (action === "network" && sceneState === "open");
      btn.classList.toggle("is-active", active);
      if (active) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    sectionButtons.forEach(function (btn) {
      const id = btn.getAttribute("data-nav-section");
      const active = sceneState === "section" && activeSectionId === id;
      btn.classList.toggle("is-active", active);
      if (active) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });
  }

  function triggerBrainPulse() {
    if (prefersReducedMotion()) return;
    if (neuralWebGL) {
      neuralWebGL.triggerPulse();
    }
    if (robot3D) {
      robot3D.triggerPulse();
    }
    brainMotionShell.classList.remove("is-pulsing");
    void brainMotionShell.offsetWidth;
    brainMotionShell.classList.add("is-pulsing");
    window.setTimeout(function () {
      brainMotionShell.classList.remove("is-pulsing");
    }, 640);
  }

  function openNetwork(options) {
    const opts = options || {};
    clearTimeout(hoverCloseTimer);

    if (opts.pinned) {
      isPinned = true;
    }

    if (sceneState === "open" || sceneState === "section") {
      updateControlsAndNav();
      if (opts.onReady) opts.onReady();
      return;
    }

    sceneState = "open";
    body.setAttribute("data-scene-state", "open");
    updateControlsAndNav();
    if (bgWebGL) {
      bgWebGL.setState({ open: true, dimmed: false });
    }
    if (neuralWebGL) {
      neuralWebGL.setState({ open: true, zooming: false });
    }
    if (robot3D) {
      robot3D.setState({ open: true, zooming: false });
    }

    if (opts.pulse !== false) {
      triggerBrainPulse();
    }
    if (opts.sound !== false) {
      SoundFX.open();
    }

    neuralProjection.openNetwork(function () {
      if (opts.onReady) {
        opts.onReady();
      } else if (opts.focusFirst) {
        const first = neuralProjection.getNodeButton("sobre");
        if (first) first.focus({ preventScroll: true });
      }
    });
  }

  function cancelPendingSectionTransition() {
    transitionToken += 1;
    if (transitionTimerId !== null) {
      clearTimeout(transitionTimerId);
      transitionTimerId = null;
    }
  }

  function clearCameraZoomState() {
    body.classList.remove("is-camera-zooming");
    if (robotNetworkZone) {
      robotNetworkZone.classList.remove("is-zooming-in");
    }
    if (neuralWebGL) {
      neuralWebGL.setState({ zooming: false });
    }
    if (robot3D) {
      robot3D.setState({ zooming: false });
    }
  }

  function closeNetwork(options) {
    clearTimeout(hoverCloseTimer);
    cancelPendingSectionTransition();
    clearCameraZoomState();
    neuralProjection.clearTransitionState();
    if (bgWebGL) {
      bgWebGL.setState({ open: false, dimmed: false });
    }
    if (neuralWebGL) {
      neuralWebGL.setState({ open: false, zooming: false });
    }
    if (robot3D) {
      robot3D.setState({ open: false, zooming: false });
    }
    if (sceneState === "idle") return;

    closeMobileMenu();
    closeSectionBackdropImmediate();

    isPinned = false;
    activeSectionId = null;
    sceneState = "idle";
    body.setAttribute("data-scene-state", "idle");
    updateNodeCaption(null);
    updateControlsAndNav();
    if (!options || options.sound !== false) {
      SoundFX.close();
    }

    neuralProjection.closeNetwork();
  }

  function selectSection(sectionId, triggerEl) {
    if (!data.sections[sectionId]) return;
    isPinned = true;
    const nodeBtn = neuralProjection.getNodeButton(sectionId);
    lastTriggerEl = triggerEl || nodeBtn || document.activeElement;

    if (prefersReducedMotion()) {
      openSectionPanel(sectionId, lastTriggerEl);
      return;
    }

    cancelPendingSectionTransition();
    const token = transitionToken;
    const sourceVisual =
      (nodeBtn && nodeBtn.querySelector(".fan-node-visual")) || nodeBtn || lastTriggerEl;

    if (robotNetworkZone && sourceVisual && sourceVisual.getBoundingClientRect) {
      const zoneRect = robotNetworkZone.getBoundingClientRect();
      const srcRect = sourceVisual.getBoundingClientRect();
      if (zoneRect.width && zoneRect.height && srcRect.width) {
        const cx = srcRect.left + srcRect.width * 0.5;
        const cy = srcRect.top + srcRect.height * 0.5;
        const oxPct = (((cx - zoneRect.left) / zoneRect.width) * 100).toFixed(2) + "%";
        const oyPct = (((cy - zoneRect.top) / zoneRect.height) * 100).toFixed(2) + "%";
        robotNetworkZone.style.setProperty("--zoom-ox", oxPct);
        robotNetworkZone.style.setProperty("--zoom-oy", oyPct);
        if (sectionPanel) {
          const vw = window.innerWidth || 1280;
          const vh = window.innerHeight || 800;
          sectionPanel.style.setProperty("--panel-ox", ((cx / vw) * 100).toFixed(1) + "%");
          sectionPanel.style.setProperty("--panel-oy", ((cy / vh) * 100).toFixed(1) + "%");
        }
      }
      robotNetworkZone.classList.add("is-zooming-in");
      body.classList.add("is-camera-zooming");
      if (neuralWebGL) {
        neuralWebGL.setState({ open: true, zooming: true });
      }
      if (robot3D) {
        robot3D.setState({ open: true, zooming: true });
      }
    }

    neuralProjection.setTransitionState(sectionId);
    SoundFX.open();

    transitionTimerId = window.setTimeout(function () {
      transitionTimerId = null;
      if (token !== transitionToken) return;
      openSectionPanel(sectionId, lastTriggerEl);
    }, 340);
  }

  function closeSectionBackdropImmediate() {
    sectionBackdrop.classList.remove("is-open");
    sectionBackdrop.hidden = true;
    syncBodyScrollLock();
  }

  function closeSectionPanelToNetwork() {
    if (sceneState !== "section") return;

    cancelPendingSectionTransition();
    clearCameraZoomState();
    neuralProjection.clearTransitionState();
    const prevId = activeSectionId;
    activeSectionId = null;
    neuralProjection.setActiveSection(null);
    sceneState = "open";
    body.setAttribute("data-scene-state", "open");
    updateControlsAndNav();
    if (bgWebGL) {
      bgWebGL.setState({ open: true, dimmed: false });
    }

    sectionBackdrop.classList.remove("is-open");

    const waitMs = prefersReducedMotion() ? 0 : 230;
    const returnHome = sectionOrigin === "nav";
    window.setTimeout(function () {
      if (sceneState === "open") {
        sectionBackdrop.hidden = true;
        syncBodyScrollLock();
      }
      if (returnHome) {
        closeNetwork({ sound: false });
        const navBtn = (prevId && primaryNav && primaryNav.querySelector('[data-nav-section="' + prevId + '"]')) || brandHomeBtn;
        if (navBtn && typeof navBtn.focus === "function") {
          navBtn.focus({ preventScroll: true });
        }
        return;
      }
      const target = (prevId && neuralProjection.getNodeButton(prevId)) || lastTriggerEl;
      if (target && typeof target.focus === "function") {
        target.focus({ preventScroll: true });
      }
    }, waitMs);
  }

  function renderPanelChrome(sectionId) {
    if (panelQuickNav) {
      panelQuickNav.innerHTML = SECTION_ORDER.map(function (id) {
        const s = data.sections[id];
        if (!s) return "";
        const isCurrent = id === sectionId;
        return (
          '<button type="button" class="quick-pill' +
          (isCurrent ? " is-active" : "") +
          '" data-quick-section="' +
          id +
          '"' +
          (isCurrent ? ' aria-current="page"' : "") +
          ">" +
          escapeHtml(s.label) +
          "</button>"
        );
      }).join("");
    }

    const backLbl = document.getElementById("back-to-network-label");
    if (backLbl) {
      backLbl.textContent = sectionOrigin === "nav" ? data.ui.backToHomeLabel : data.ui.backToFanLabel;
    }
  }

  function renderEngLabBody(lab) {
    if (!lab) return "";
    const lbl = lab.labels || {};
    let html =
      '<div class="eng-lab-header">' +
      '<span class="eng-lab-kicker">' + escapeHtml(lab.kicker) + "</span>" +
      '<h3 class="eng-lab-heading">' + escapeHtml(lab.title) + "</h3>" +
      '<div class="eng-lab-tabs" role="tablist" aria-label="' + escapeHtml(lab.title) + '">';

    (lab.tabs || []).forEach(function (tab) {
      const isOn = activeEngTab === tab.id;
      html +=
        '<button type="button" role="tab" aria-selected="' + String(isOn) + '" class="eng-tab-btn' +
        (isOn ? " is-active" : "") + '" data-eng-tab="' + escapeHtml(tab.id) + '">' +
        escapeHtml(tab.label) +
        "</button>";
    });
    html += "</div></div>";

    if (activeEngTab === "effects") {
      const effects = lab.effects || [];
      const idx = Math.max(0, Math.min(effects.length - 1, activeEngEffect));
      const ef = effects[idx];
      if (ef) {
        html += '<div class="eng-effect-pills" role="group">';
        effects.forEach(function (item, i) {
          html +=
            '<button type="button" class="eng-effect-pill' + (i === idx ? " is-active" : "") +
            '" data-eng-effect="' + i + '">' + escapeHtml(item.name) + "</button>";
        });
        html += "</div>";

        html +=
          '<div class="eng-effect-stage">' +
          '<div class="eng-effect-meta">' +
          '<span class="eng-badge eng-badge--diff">' + escapeHtml(lbl.difficulty + " " + ef.difficulty) + "</span>" +
          '<span class="eng-badge eng-badge--ok">' + escapeHtml(lbl.confidence + " " + ef.confidence) + "</span>" +
          '<span class="eng-loc-text"><strong>' + escapeHtml(lbl.location) + "</strong> " + escapeHtml(ef.location) + "</span>" +
          "</div>" +
          '<h4 class="eng-effect-title">' + escapeHtml(ef.name) + "</h4>" +
          '<div class="eng-three-cols">' +
          '<div class="eng-box"><h5>' + escapeHtml(lbl.descTitle) + "</h5><p>" + escapeHtml(ef.description) + "</p><p class=\"eng-subline\">" + escapeHtml(ef.interaction) + "</p></div>" +
          '<div class="eng-box"><h5>' + escapeHtml(lbl.techTitle) + "</h5><p><strong>" + escapeHtml(ef.techApplied) + "</strong></p><p class=\"eng-subline\">" + escapeHtml(ef.techStructure) + "</p></div>" +
          '<div class="eng-box"><h5>' + escapeHtml(lbl.explainTitle) + "</h5><p>" + escapeHtml(ef.explanation) + '</p><div class="eng-tags">' +
          (ef.tags || []).map(function (t) { return "<span>" + escapeHtml(t) + "</span>"; }).join("") +
          "</div></div></div>" +
          '<div class="eng-two-cols">' +
          '<div class="eng-left-col">' +
          '<div class="eng-box"><h5>' + escapeHtml(lbl.stepsTitle) + '</h5><ul class="eng-steps-list">' +
          (ef.steps || []).map(function (s, n) { return "<li><span>" + (n + 1) + ".</span> " + escapeHtml(s) + "</li>"; }).join("") +
          "</ul></div>" +
          '<div class="eng-box eng-audit-box">' +
          "<p><span class=\"eng-tag-resp\">" + escapeHtml(lbl.resp) + "</span> " + escapeHtml(ef.respNote) + "</p>" +
          "<p><span class=\"eng-tag-perf\">" + escapeHtml(lbl.perf) + "</span> " + escapeHtml(ef.perfNote) + "</p>" +
          "<p><span class=\"eng-tag-a11y\">" + escapeHtml(lbl.a11y) + "</span> " + escapeHtml(ef.a11yNote) + "</p>" +
          "<p><span class=\"eng-tag-imp\">" + escapeHtml(lbl.imp) + "</span> " + escapeHtml(ef.impNote) + "</p>" +
          "</div></div>" +
          '<div class="eng-box eng-code-box">' +
          '<div class="eng-code-top"><span>' + escapeHtml(lbl.codeTitle) + '</span><button type="button" class="copy-code-btn eng-copy-btn" data-eng-copy="' + idx + '">' + escapeHtml(lab.copyCodeLabel) + "</button></div>" +
          "<pre><code>" + escapeHtml(ef.code) + "</code></pre>" +
          "</div></div></div>";
      }
    } else if (activeEngTab === "stack") {
      html += '<div class="eng-table-wrap"><table class="eng-stack-table"><thead><tr>';
      (lab.stackColumns || []).forEach(function (col) {
        html += "<th>" + escapeHtml(col) + "</th>";
      });
      html += "</tr></thead><tbody>";
      (lab.stackRows || []).forEach(function (row) {
        html +=
          "<tr>" +
          '<td><strong>' + escapeHtml(row.name) + '</strong><span class="eng-row-cat">' + escapeHtml(row.category) + "</span></td>" +
          "<td><p>" + escapeHtml(row.role) + '</p><span class="eng-row-sub">' + escapeHtml(row.location) + "</span></td>" +
          "<td><p>" + escapeHtml(row.how) + '</p><span class="eng-row-sub">' + escapeHtml(row.impl) + "</span></td>" +
          '<td><span class="eng-pro">' + escapeHtml(row.pros) + '</span><span class="eng-con">' + escapeHtml(row.cons) + "</span></td>" +
          '<td><span class="eng-badge eng-badge--ok">' + escapeHtml(row.status) + "</span></td>" +
          "</tr>";
      });
      html += "</tbody></table></div>";
    } else {
      html +=
        '<div class="eng-arch-grid">' +
        '<div class="eng-box"><h5>' + escapeHtml(lbl.obsTitle) + '</h5><pre class="eng-json-pre"><code>' + escapeHtml(lab.archObservedJson) + "</code></pre></div>" +
        '<div class="eng-box"><h5>' + escapeHtml(lbl.propTitle) + '</h5><pre class="eng-tree-pre"><code>' + escapeHtml(lab.archTreeCode) + '</code></pre><div class="eng-folder-list">' +
        (lab.archFolders || []).map(function (f) {
          return '<div class="eng-folder-row"><code>' + escapeHtml(f.path) + "</code><span>" + escapeHtml(f.desc) + "</span></div>";
        }).join("") +
        "</div></div></div>";
    }

    return html;
  }

  function renderSectionBody(sectionId) {
    const sec = data.sections[sectionId];
    if (!sec) return;

    panelIconBadge.innerHTML = projectionFactory.getIconMarkup(sectionId);
    panelKicker.textContent = data.ui.panelKicker;
    panelTitle.innerHTML = '<span class="ln-reveal">' + escapeHtml(sec.title) + "</span>";
    panelSubtitle.innerHTML = sec.subtitle
      ? '<span class="ln-reveal">' + escapeHtml(sec.subtitle) + "</span>"
      : "";

    let html = "";

    if (sectionId === "sobre") {
      html += '<div class="prose-stack">';
      sec.paragraphs.forEach(function (p) {
        html += "<p>" + escapeHtml(p) + "</p>";
      });
      html += "</div>";

      if (sec.highlights && sec.highlights.length > 0) {
        html += '<div class="cards-grid">';
        sec.highlights.forEach(function (item, idx) {
          html +=
            '<div class="info-card is-stagger-item" style="--stagger-idx:' +
            idx +
            '">' +
            '<p class="info-card-label">' +
            escapeHtml(item.label) +
            "</p>" +
            '<p class="info-card-text">' +
            escapeHtml(item.value) +
            "</p>" +
            "</div>";
        });
        html += "</div>";
      }

      const credList = [];
      if (sec.credential && sec.credential.url) credList.push(sec.credential);
      if (Array.isArray(sec.extraCredentials)) {
        sec.extraCredentials.forEach(function (item) {
          if (item && item.url) credList.push(item);
        });
      }
      if (credList.length) {
        html += '<div class="credential-stack">';
        credList.forEach(function (cred, idx) {
          html +=
            '<div class="credential-card is-stagger-item" style="--stagger-idx:' +
            (3 + idx) +
            '">' +
            '<div class="credential-badge-wrap">' +
            '<img class="credential-badge-img" src="' +
            escapeHtml(cred.badgeSrc) +
            '" alt="' +
            escapeHtml(cred.badgeAlt || cred.title) +
            '" width="68" height="68" loading="lazy">' +
            "</div>" +
            '<div class="credential-info">' +
            '<p class="info-card-label">' +
            escapeHtml(cred.kicker || "") +
            "</p>" +
            '<h3 class="info-card-title">' +
            escapeHtml(cred.title) +
            "</h3>" +
            '<p class="info-card-text">' +
            escapeHtml(cred.description) +
            "</p>" +
            "</div>" +
            '<a class="project-link credential-cta" href="' +
            escapeHtml(cred.url) +
            '" target="_blank" rel="noopener noreferrer">' +
            escapeHtml(cred.ctaLabel) +
            "</a>" +
            "</div>";
        });
        html += "</div>";
      }
    } else if (sectionId === "jornada") {
      const timelineIcons = [
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M3 13h18" /></svg>',
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z" /></svg>',
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /><line x1="14" y1="4" x2="10" y2="20" /></svg>'
      ];
      html += '<div class="timeline-track" role="list">';
      html += '<div class="timeline-rail" aria-hidden="true"><span class="timeline-rail-beam"></span></div>';
      sec.timeline.forEach(function (entry, idx) {
        const iconSvg = timelineIcons[idx % timelineIcons.length];
        html +=
          '<div class="timeline-item is-stagger-item" role="listitem" style="--stagger-idx:' + idx + '">' +
          '<div class="timeline-node-badge" aria-hidden="true">' + iconSvg + "</div>" +
          '<span class="timeline-period">' +
          escapeHtml(entry.period) +
          "</span>" +
          '<h3 class="timeline-title">' +
          escapeHtml(entry.title) +
          "</h3>" +
          '<p class="timeline-desc">' +
          escapeHtml(entry.description) +
          "</p>" +
          (entry.credentialUrl
            ? '<a class="timeline-cred-link" href="' +
              escapeHtml(entry.credentialUrl) +
              '" target="_blank" rel="noopener noreferrer">' +
              escapeHtml(entry.credentialLabel || "Ver credencial ↗") +
              "</a>"
            : "") +
          "</div>";
      });
      html += "</div>";
    } else if (sectionId === "habilidades") {
      html +=
        '<div class="skills-filter-bar" role="radiogroup" aria-label="' +
        escapeHtml(data.ui.skillsFilterLabel) +
        '">' +
        '<button type="button" role="radio" aria-checked="' +
        String(activeSkillFilter === "all") +
        '" class="filter-pill' +
        (activeSkillFilter === "all" ? " is-active" : "") +
        '" data-skill-filter="all">' +
        escapeHtml(data.ui.skillsFilterAll) +
        "</button>";
      sec.groups.forEach(function (group, idx) {
        const key = "g" + idx;
        const checked = activeSkillFilter === key;
        html +=
          '<button type="button" role="radio" aria-checked="' +
          String(checked) +
          '" class="filter-pill' +
          (checked ? " is-active" : "") +
          '" data-skill-filter="' +
          key +
          '">' +
          escapeHtml(group.category) +
          "</button>";
      });
      html += "</div>";

      html += '<div class="cards-grid">';
      sec.groups.forEach(function (group, idx) {
        const key = "g" + idx;
        const dimmed = activeSkillFilter !== "all" && activeSkillFilter !== key;
        html +=
          '<div class="info-card is-stagger-item' +
          (dimmed ? " is-filtered-out" : "") +
          '" data-skill-group="' +
          key +
          '" style="--stagger-idx:' +
          idx +
          '">' +
          '<h3 class="info-card-title">' +
          escapeHtml(group.category) +
          "</h3>" +
          '<ul class="bullet-list">';
        group.items.forEach(function (skill) {
          html += "<li>" + escapeHtml(skill) + "</li>";
        });
        html += "</ul></div>";
      });
      html += "</div>";
      if (sec.engLab) {
        html += '<section class="eng-lab is-stagger-item" id="eng-lab" style="--stagger-idx:3">' + renderEngLabBody(sec.engLab) + "</section>";
      }
    } else if (sectionId === "lideranca") {
      if (sec.summary) {
        html += '<div class="prose-stack"><p>' + escapeHtml(sec.summary) + "</p></div>";
      }
      html += '<div class="accordion-stack" role="list">';
      sec.pillars.forEach(function (pillar, idx) {
        const isFirst = idx === 0;
        const bodyId = "lideranca-acc-" + idx;
        html +=
          '<div class="accordion-item is-stagger-item' +
          (isFirst ? " is-open" : "") +
          '" role="listitem" style="--stagger-idx:' +
          idx +
          '">' +
          '<button type="button" class="accordion-trigger" aria-expanded="' +
          String(isFirst) +
          '" aria-controls="' +
          bodyId +
          '">' +
          "<span>" +
          escapeHtml(pillar.title) +
          "</span>" +
          '<span class="accordion-cross" aria-hidden="true"></span>' +
          "</button>" +
          '<div class="accordion-body-wrap" id="' +
          bodyId +
          '">' +
          '<div class="accordion-body-inner"><p>' +
          escapeHtml(pillar.description) +
          "</p></div></div></div>";
      });
      html += "</div>";
    } else if (sectionId === "projetos") {
      const projects = Array.isArray(sec.items) ? sec.items : [];
      if (projects.length === 0) {
        panelSubtitle.textContent = "";
        html = '<p class="empty-state-message">' + escapeHtml(sec.emptyMessage) + "</p>";
      } else {
        html += '<div class="projects-stack">';
        projects.forEach(function (proj, idx) {
          html +=
            '<div class="project-card is-stagger-item" style="--stagger-idx:' +
            idx +
            '">' +
            '<h3 class="info-card-title">' +
            escapeHtml(proj.title || "Projeto") +
            "</h3>" +
            (proj.description
              ? '<p class="info-card-text">' + escapeHtml(proj.description) + "</p>"
              : "");

          if (Array.isArray(proj.technologies) && proj.technologies.length > 0) {
            html += '<div class="project-tags">';
            proj.technologies.forEach(function (tech) {
              html += '<span class="project-tag">' + escapeHtml(tech) + "</span>";
            });
            html += "</div>";
          }

          if (Array.isArray(proj.images) && proj.images.length > 0) {
            html +=
              '<p class="gallery-hint">' + escapeHtml(data.ui.galleryHint) + '</p>' +
              '<div class="project-gallery">';
            proj.images.forEach(function (img, imgIdx) {
              html +=
                '<button type="button" class="project-thumb-btn" data-project-title="' +
                escapeHtml(proj.title || "") +
                '" data-gallery-index="' +
                imgIdx +
                '" data-lightbox-src="' +
                escapeHtml(img.src) +
                '" data-lightbox-alt="' +
                escapeHtml(img.alt || "") +
                '" data-lightbox-caption="' +
                escapeHtml(img.caption || "") +
                '">' +
                '<img class="project-thumb-img" src="' +
                escapeHtml(img.src) +
                '" alt="' +
                escapeHtml(img.alt || "") +
                '" loading="lazy">' +
                (img.caption
                  ? '<span class="project-thumb-caption">' + escapeHtml(img.caption) + "</span>"
                  : "") +
                "</button>";
            });
            html += "</div>";
          }

          if (proj.liveUrl || proj.repoUrl) {
            html += '<div class="project-links">';
            if (proj.liveUrl) {
              html +=
                '<a class="project-link" href="' +
                escapeHtml(proj.liveUrl) +
                '" target="_blank" rel="noopener noreferrer">' + escapeHtml(data.ui.viewProject) + "</a>";
            }
            if (proj.repoUrl) {
              html +=
                '<a class="project-link" href="' +
                escapeHtml(proj.repoUrl) +
                '" target="_blank" rel="noopener noreferrer">' + escapeHtml(data.ui.sourceCode) + "</a>";
            }
            html += "</div>";
          }

          html += "</div>";
        });
        html += "</div>";
      }
    } else if (sectionId === "contato") {
      const filledChannels = (sec.channels || []).filter(function (ch) {
        return ch && typeof ch.value === "string" && ch.value.trim() !== "";
      });

      if (filledChannels.length === 0) {
        html = '<p class="empty-state-message">' + escapeHtml(sec.emptyMessage) + "</p>";
      } else {
        const contactIcons = {
          email:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><polyline points="3 7 12 13 21 7" /></svg>',
          whatsapp:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /><path d="M9.5 9.2c.2-.4.4-.4.7-.4h.6c.2 0 .4.1.5.4l.7 1.6c.1.2.1.5-.1.7l-.5.6c-.1.1-.1.3 0 .5a7.2 7.2 0 0 0 2.4 2.4c.2.1.4.1.5 0l.6-.5c.2-.2.5-.2.7-.1l1.6.7c.3.1.4.3.4.5v.6c0 .3 0 .5-.4.7-.5.3-1.4.6-2.7.2a10.2 10.2 0 0 1-5.6-5.6c-.4-1.3-.1-2.2.2-2.7z" /></svg>',
          github:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" /><path d="M9 18c-4.51 2-5-2-7-2" /></svg>',
          linkedin:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" /><rect x="2" y="9" width="4" height="12" /><circle cx="4" cy="4" r="2" /></svg>',
          location:
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>'
        };

        html += '<div class="contact-grid">';
        filledChannels.forEach(function (ch, idx) {
          const val = ch.value.trim();
          const hasLink = ch.type !== "location";
          const href = ch.href || (ch.hrefPrefix ? ch.hrefPrefix + val : val);
          const iconMarkup = contactIcons[ch.type] || contactIcons.email;
          const cardHead =
            '<div class="contact-card-head">' +
            '<span class="contact-card-icon" aria-hidden="true">' +
            iconMarkup +
            "</span>" +
            '<span class="contact-card-label">' +
            escapeHtml(ch.label) +
            "</span>" +
            "</div>" +
            '<span class="contact-card-value">' +
            escapeHtml(val) +
            "</span>";

          const copyLabel =
            ch.type === "email"
              ? data.ui.copyEmailLabel
              : ch.type === "whatsapp"
                ? data.ui.copyNumberLabel
                : "";
          const actionsMarkup =
            '<div class="contact-actions-row">' +
            (hasLink
              ? '<a class="project-link" href="' +
                escapeHtml(href) +
                '" target="_blank" rel="noopener noreferrer">' +
                escapeHtml(data.ui.openChannelLabel) +
                "</a>"
              : "") +
            (copyLabel
              ? '<button type="button" class="contact-copy-btn" data-copy-value="' +
                escapeHtml(val) +
                '">' +
                escapeHtml(copyLabel) +
                "</button>"
              : "") +
            "</div>";

          html +=
            '<div class="contact-card is-stagger-item" style="--stagger-idx:' +
            idx +
            '">' +
            cardHead +
            actionsMarkup +
            "</div>";
        });
        html += "</div>";
      }
    }

    panelBody.innerHTML = html;
    renderPanelChrome(sectionId);
  }

  function openSectionPanel(sectionId, triggerEl) {
    if (!data.sections[sectionId]) return;

    closeMobileMenu();
    lastTriggerEl = triggerEl || document.activeElement;
    activeSectionId = sectionId;
    sceneState = "section";
    body.setAttribute("data-scene-state", "section");
    neuralProjection.setActiveSection(sectionId);
    updateControlsAndNav();
    if (bgWebGL) {
      bgWebGL.setState({ open: true, dimmed: true });
    }

    renderSectionBody(sectionId);

    sectionBackdrop.hidden = false;
    syncBodyScrollLock();
    sectionPanel.scrollTop = 0;

    requestAnimationFrame(function () {
      sectionBackdrop.classList.add("is-open");
      sectionPanel.focus({ preventScroll: true });
    });
  }

  // Acompanhamento discreto do ponteiro no robô (sem abrir a rede no hover)
  robotNetworkZone.addEventListener("pointerenter", function (event) {
    lastPointerType = event.pointerType || "mouse";
    clearTimeout(hoverCloseTimer);
  });

  let zonePtrRaf = null;
  let pendingZoneEvent = null;

  robotNetworkZone.addEventListener("pointermove", function (event) {
    lastPointerType = event.pointerType || "mouse";
    if (lastPointerType !== "mouse" || prefersReducedMotion()) return;
    pendingZoneEvent = { clientX: event.clientX, clientY: event.clientY };
    if (zonePtrRaf !== null) return;
    zonePtrRaf = requestAnimationFrame(function () {
      zonePtrRaf = null;
      if (!pendingZoneEvent) return;
      const rect = robotNetworkZone.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const nx = ((pendingZoneEvent.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((pendingZoneEvent.clientY - rect.top) / rect.height) * 2 - 1;
      const clampedX = Math.max(-1, Math.min(1, nx));
      const clampedY = Math.max(-1, Math.min(1, ny));

      robotNetworkZone.style.setProperty("--ptr-x", clampedX.toFixed(3));
      robotNetworkZone.style.setProperty("--ptr-y", clampedY.toFixed(3));
      if (neuralWebGL) {
        neuralWebGL.setPointer(clampedX, clampedY);
      }
      if (robot3D) {
        robot3D.setPointer(clampedX, clampedY);
      }
    });
  }, { passive: true });

  robotNetworkZone.addEventListener("pointerleave", function (event) {
    if ((event.pointerType || lastPointerType) !== "mouse") return;

    robotNetworkZone.style.setProperty("--ptr-x", "0");
    robotNetworkZone.style.setProperty("--ptr-y", "0");
    if (bgWebGL) {
      bgWebGL.setPointer(0, 0);
    }
    if (neuralWebGL) {
      neuralWebGL.setPointer(0, 0);
    }
    if (robot3D) {
      robot3D.setPointer(0, 0);
    }

    if (sceneState === "open" && !isPinned) {
      clearTimeout(hoverCloseTimer);
      hoverCloseTimer = window.setTimeout(function () {
        if (sceneState === "open" && !isPinned) {
          closeNetwork({ sound: false });
        }
      }, 180);
    }
  });

  // Clique no cérebro: fixa a rede aberta; clicar novamente fecha
  brainHotspot.addEventListener("click", function (event) {
    event.stopPropagation();
    sectionOrigin = "network";
    const r = brainHotspot.getBoundingClientRect();
    spawnClickWave(event.clientX || r.left + r.width * 0.5, event.clientY || r.top + r.height * 0.5);
    if (sceneState === "idle") {
      openNetwork({ pinned: true, pulse: true, focusFirst: true });
    } else if (sceneState === "open" && !isPinned) {
      isPinned = true;
      triggerBrainPulse();
      updateControlsAndNav();
    } else if (sceneState === "open" && isPinned) {
      closeNetwork();
      brainHotspot.focus({ preventScroll: true });
    }
  });

  brainHotspot.addEventListener("pointerenter", function (event) {
    brainLayer.classList.add("is-primed");
    if (neuralWebGL) neuralWebGL.setState({ hovering: true });
    if (robot3D) robot3D.setState({ hoveringBrain: true });
    if (event.pointerType !== "touch") {
      SoundFX.hoverTick();
    }
  });
  brainHotspot.addEventListener("pointerleave", function () {
    if (neuralWebGL) neuralWebGL.setState({ hovering: false });
    if (robot3D) robot3D.setState({ hoveringBrain: false });
    if (sceneState === "idle") {
      brainLayer.classList.remove("is-primed");
    }
  });
  brainHotspot.addEventListener("focus", function () {
    brainLayer.classList.add("is-primed");
    if (neuralWebGL) neuralWebGL.setState({ hovering: true });
    if (robot3D) robot3D.setState({ hoveringBrain: true });
  });
  brainHotspot.addEventListener("blur", function () {
    if (neuralWebGL) neuralWebGL.setState({ hovering: false });
    if (robot3D) robot3D.setState({ hoveringBrain: false });
    if (sceneState === "idle") {
      brainLayer.classList.remove("is-primed");
    }
  });

  // Apenas o clique no cérebro abre o mapa de informações; clicar fora fecha se estiver aberto
  robotFrame.addEventListener("click", function (event) {
    if (event.target.closest("#brain-hotspot")) return;
    if (sceneState === "open") {
      event.stopPropagation();
      closeNetwork();
    }
  });

  closeNetworkBtn.addEventListener("click", function (event) {
    event.stopPropagation();
    closeNetwork();
    brainHotspot.focus({ preventScroll: true });
  });

  // Clicar fora da área interativa fecha rede fixada e menu mobile
  document.addEventListener("click", function (event) {
    if (
      primaryNav.classList.contains("is-open") &&
      !primaryNav.contains(event.target) &&
      !menuToggle.contains(event.target)
    ) {
      closeMobileMenu();
    }

    if (sceneState !== "open" || !isPinned) return;
    if (
      robotNetworkZone.contains(event.target) ||
      sectionBackdrop.contains(event.target) ||
      (paletteBackdrop && paletteBackdrop.contains(event.target)) ||
      (paletteToggleBtn && paletteToggleBtn.contains(event.target)) ||
      primaryNav.contains(event.target) ||
      menuToggle.contains(event.target) ||
      brandHomeBtn.contains(event.target)
    ) {
      return;
    }
    closeNetwork();
  });

  if (copyCodeBtn) {
    copyCodeBtn.addEventListener("click", function (event) {
      const text = getPlainDeveloperCode();
      if (!text) return;
      spawnClickWave(event.clientX, event.clientY);

      function markCopied() {
        copyCodeBtn.textContent = data.ui.copiedCode;
        copyCodeBtn.classList.add("is-copied");
        SoundFX.tap();
        window.setTimeout(function () {
          copyCodeBtn.textContent = data.ui.copyCode;
          copyCodeBtn.classList.remove("is-copied");
        }, 1800);
      }

      copyPlainText(text, markCopied);
    });
  }

  if (siteHeader) {
    window.addEventListener("scroll", function () {
      siteHeader.classList.toggle("is-scrolled", window.scrollY > 12);
    }, { passive: true });
  }

  brandHomeBtn.addEventListener("click", function () {
    SoundFX.tap();
    if (sceneState !== "idle") {
      closeNetwork();
    } else {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
  });

  backToNetworkBtn.addEventListener("click", function (event) {
    event.stopPropagation();
    SoundFX.close();
    closeSectionPanelToNetwork();
  });

  sectionBackdrop.addEventListener("click", function (event) {
    if (event.target === sectionBackdrop) {
      event.stopPropagation();
      SoundFX.close();
      closeSectionPanelToNetwork();
    }
  });

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      soundEnabled = !soundEnabled;
      safeStorageSet("portfolio_sound_enabled", soundEnabled ? "true" : "false");
      updateSoundButtonUI();
      if (soundEnabled) {
        SoundFX.tap();
      }
    });
  }

  if (langToggleBtn) {
    langToggleBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      SoundFX.tap();
      applyLanguage(currentLang === "pt" ? "en" : "pt");
    });
  }

  menuToggle.addEventListener("click", function () {
    SoundFX.tap();
    const isOpen = primaryNav.classList.toggle("is-open");
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? data.ui.menuCloseAriaLabel : data.ui.menuOpenAriaLabel);
  });

  primaryNav.addEventListener("click", function (event) {
    const actionBtn = event.target.closest("[data-nav-action]");
    if (actionBtn) {
      SoundFX.tap();
      const action = actionBtn.getAttribute("data-nav-action");
      closeMobileMenu();
      if (action === "idle") {
        closeNetwork();
      } else if (action === "network") {
        if (sceneState === "idle") {
          openNetwork({ pinned: true, pulse: true, focusFirst: true });
        } else if (sceneState === "section") {
          closeSectionPanelToNetwork();
        }
      }
      return;
    }

    const sectionBtn = event.target.closest("[data-nav-section]");
    if (sectionBtn) {
      SoundFX.tap();
      sectionOrigin = "nav";
      const id = sectionBtn.getAttribute("data-nav-section");
      closeMobileMenu();
      if (sceneState === "idle") {
        openNetwork({
          pinned: true,
          pulse: true,
          onReady: function () {
            selectSection(id, sectionBtn);
          }
        });
      } else {
        selectSection(id, sectionBtn);
      }
    }
  });

  let lastLightboxTrigger = null;
  let activeGalleryItems = [];
  let activeGalleryIndex = 0;

  function setLightboxZoom(zoomed) {
    if (lightboxScrollStage) {
      lightboxScrollStage.classList.toggle("is-zoomed", Boolean(zoomed));
      if (!zoomed) {
        lightboxScrollStage.scrollTop = 0;
        lightboxScrollStage.scrollLeft = 0;
      }
    }
    if (lightboxZoomBtn) {
      lightboxZoomBtn.setAttribute("aria-pressed", String(Boolean(zoomed)));
    }
    if (lightboxZoomLabel) {
      lightboxZoomLabel.textContent = zoomed ? data.ui.lightboxZoomOut : data.ui.lightboxZoomIn;
    }
  }

  function renderLightboxSlide() {
    const item = activeGalleryItems[activeGalleryIndex];
    if (!item || !lightboxImg) return;
    setLightboxZoom(false);
    lightboxImg.src = item.src;
    lightboxImg.alt = item.alt || "";
    if (lightboxCaption) {
      const cap = item.caption ? item.caption + " · " + data.ui.lightboxZoomHint : data.ui.lightboxZoomHint;
      lightboxCaption.textContent = cap;
    }
    if (lightboxCounter) {
      lightboxCounter.textContent = activeGalleryIndex + 1 + " / " + activeGalleryItems.length;
    }
    const multi = activeGalleryItems.length > 1;
    if (lightboxPrevBtn) lightboxPrevBtn.hidden = !multi;
    if (lightboxNextBtn) lightboxNextBtn.hidden = !multi;
  }

  function openLightbox(items, startIndex, trigger) {
    if (!imageLightbox || !lightboxImg || !items || items.length === 0) return;
    lastLightboxTrigger = trigger || document.activeElement;
    activeGalleryItems = items;
    activeGalleryIndex = Math.max(0, Math.min(startIndex || 0, items.length - 1));
    renderLightboxSlide();
    imageLightbox.hidden = false;
    syncBodyScrollLock();
    if (lightboxCloseBtn) {
      lightboxCloseBtn.focus({ preventScroll: true });
    }
  }

  function stepLightbox(delta) {
    if (activeGalleryItems.length <= 1) return;
    activeGalleryIndex =
      (activeGalleryIndex + delta + activeGalleryItems.length) % activeGalleryItems.length;
    renderLightboxSlide();
  }

  function closeLightbox() {
    if (!imageLightbox || imageLightbox.hidden) return;
    setLightboxZoom(false);
    imageLightbox.hidden = true;
    syncBodyScrollLock();
    if (lightboxImg) lightboxImg.src = "";
    if (lastLightboxTrigger && typeof lastLightboxTrigger.focus === "function") {
      lastLightboxTrigger.focus({ preventScroll: true });
    }
  }

  if (panelQuickNav) {
    panelQuickNav.addEventListener("click", function (event) {
      const qBtn = event.target.closest("[data-quick-section]");
      if (!qBtn) return;
      SoundFX.tap();
      selectSection(qBtn.getAttribute("data-quick-section"), qBtn);
    });
  }

  panelBody.addEventListener("click", function (event) {
    const filterBtn = event.target.closest("[data-skill-filter]");
    if (filterBtn) {
      event.stopPropagation();
      SoundFX.tap();
      activeSkillFilter = filterBtn.getAttribute("data-skill-filter") || "all";
      panelBody.querySelectorAll("[data-skill-filter]").forEach(function (btn) {
        const isOn = btn.getAttribute("data-skill-filter") === activeSkillFilter;
        btn.classList.toggle("is-active", isOn);
        btn.setAttribute("aria-checked", String(isOn));
      });
      panelBody.querySelectorAll("[data-skill-group]").forEach(function (card) {
        const match =
          activeSkillFilter === "all" || card.getAttribute("data-skill-group") === activeSkillFilter;
        card.classList.toggle("is-filtered-out", !match);
      });
      return;
    }

    const engTabBtn = event.target.closest("[data-eng-tab]");
    if (engTabBtn) {
      event.stopPropagation();
      SoundFX.tap();
      activeEngTab = engTabBtn.getAttribute("data-eng-tab") || "effects";
      const engLabEl = document.getElementById("eng-lab");
      const habilidadesSec = data.sections && data.sections.habilidades;
      if (engLabEl && habilidadesSec && habilidadesSec.engLab) {
        engLabEl.innerHTML = renderEngLabBody(habilidadesSec.engLab);
      }
      return;
    }

    const engEffectBtn = event.target.closest("[data-eng-effect]");
    if (engEffectBtn) {
      event.stopPropagation();
      SoundFX.tap();
      activeEngEffect = Number(engEffectBtn.getAttribute("data-eng-effect")) || 0;
      const engLabEl = document.getElementById("eng-lab");
      const habilidadesSec = data.sections && data.sections.habilidades;
      if (engLabEl && habilidadesSec && habilidadesSec.engLab) {
        engLabEl.innerHTML = renderEngLabBody(habilidadesSec.engLab);
      }
      return;
    }

    const engCopyBtn = event.target.closest("[data-eng-copy]");
    if (engCopyBtn) {
      event.stopPropagation();
      const habilidadesSec = data.sections && data.sections.habilidades;
      const lab = habilidadesSec && habilidadesSec.engLab;
      const efIdx = Number(engCopyBtn.getAttribute("data-eng-copy")) || 0;
      const ef = lab && lab.effects && lab.effects[efIdx];
      if (ef && ef.code) {
        spawnClickWave(event.clientX, event.clientY);
        copyPlainText(ef.code, function () {
          SoundFX.tap();
          engCopyBtn.textContent = lab.copiedCodeLabel || "Copiado";
          engCopyBtn.classList.add("is-copied");
          window.setTimeout(function () {
            engCopyBtn.textContent = lab.copyCodeLabel || "Copiar";
            engCopyBtn.classList.remove("is-copied");
          }, 1800);
        });
      }
      return;
    }

    const copyChannelBtn = event.target.closest("[data-copy-value]");
    if (copyChannelBtn) {
      event.stopPropagation();
      const val = copyChannelBtn.getAttribute("data-copy-value");
      const origText = copyChannelBtn.textContent;
      spawnClickWave(event.clientX, event.clientY);
      copyPlainText(val, function () {
        SoundFX.tap();
        copyChannelBtn.textContent = data.ui.copiedChannelLabel;
        copyChannelBtn.classList.add("is-copied");
        window.setTimeout(function () {
          copyChannelBtn.textContent = origText;
          copyChannelBtn.classList.remove("is-copied");
        }, 1800);
      });
      return;
    }

    const accBtn = event.target.closest(".accordion-trigger");
    if (accBtn) {
      event.stopPropagation();
      SoundFX.tap();
      const item = accBtn.closest(".accordion-item");
      if (item) {
        const nextOpen = !item.classList.contains("is-open");
        item.classList.toggle("is-open", nextOpen);
        accBtn.setAttribute("aria-expanded", String(nextOpen));
      }
      return;
    }

    const extLink = event.target.closest(".project-link, a.contact-card");
    if (extLink) {
      SoundFX.tap();
      return;
    }

    const thumbBtn = event.target.closest("[data-lightbox-src]");
    if (!thumbBtn) return;
    event.stopPropagation();
    SoundFX.tap();

    const gallery = thumbBtn.closest(".project-gallery");
    const buttons = gallery ? Array.prototype.slice.call(gallery.querySelectorAll("[data-lightbox-src]")) : [thumbBtn];
    const items = buttons.map(function (b) {
      return {
        src: b.getAttribute("data-lightbox-src"),
        alt: b.getAttribute("data-lightbox-alt") || "",
        caption: b.getAttribute("data-lightbox-caption") || ""
      };
    });
    const idx = Math.max(0, buttons.indexOf(thumbBtn));
    openLightbox(items, idx, thumbBtn);
  });

  if (lightboxPrevBtn) {
    lightboxPrevBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      SoundFX.tap();
      stepLightbox(-1);
    });
  }

  if (lightboxNextBtn) {
    lightboxNextBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      SoundFX.tap();
      stepLightbox(1);
    });
  }

  if (lightboxZoomBtn) {
    lightboxZoomBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      SoundFX.tap();
      const isZoomed = lightboxScrollStage && lightboxScrollStage.classList.contains("is-zoomed");
      setLightboxZoom(!isZoomed);
    });
  }

  if (lightboxScrollStage) {
    lightboxScrollStage.addEventListener("click", function (event) {
      event.stopPropagation();
      SoundFX.tap();
      setLightboxZoom(!lightboxScrollStage.classList.contains("is-zoomed"));
    });
  }

  if (lightboxCloseBtn) {
    lightboxCloseBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      SoundFX.close();
      closeLightbox();
    });
  }

  if (imageLightbox) {
    imageLightbox.addEventListener("click", function (event) {
      if (event.target === imageLightbox) {
        event.stopPropagation();
        closeLightbox();
      }
    });
  }

  let lastPaletteTrigger = null;
  let paletteItems = [];
  let paletteSelectedIndex = 0;

  function buildPaletteCommands() {
    const ui = data.ui;
    const sectionItems = SECTION_ORDER.map(function (id, idx) {
      const sec = data.sections[id];
      const cmdBtn = {
        group: ui.paletteGroupSections,
        id: "section:" + id,
        title: sec ? sec.label : id,
        subtitle: sec ? sec.shortDescription : "",
        badge: "0" + (idx + 1),
        keywords: (sec ? sec.label + " " + sec.shortDescription + " " + sec.title : id).toLowerCase(),
        run: function (trigger) {
          closePalette({ restoreFocus: false });
          sectionOrigin = "nav";
          if (sceneState === "idle") {
            openNetwork({
              pinned: true,
              pulse: true,
              onReady: function () {
                selectSection(id, trigger);
              }
            });
          } else {
            selectSection(id, trigger);
          }
        }
      };
      return cmdBtn;
    });

    const actionItems = [
      {
        group: ui.paletteGroupActions,
        id: "action:network",
        title: ui.actionToggleNetwork,
        subtitle: ui.fanLabel,
        badge: "NET",
        keywords: "rede neural network abrir fechar brain cerebro",
        run: function () {
          closePalette({ restoreFocus: false });
          if (sceneState === "idle") {
            openNetwork({ pinned: true, pulse: true, focusFirst: true });
          } else {
            closeNetwork();
            brainHotspot.focus({ preventScroll: true });
          }
        }
      },
      {
        group: ui.paletteGroupActions,
        id: "action:home",
        title: ui.actionGoHome,
        subtitle: ui.homeLabel,
        badge: "HOME",
        keywords: "inicio home topo voltar",
        run: function () {
          closePalette({ restoreFocus: false });
          closeNetwork();
          brandHomeBtn.focus({ preventScroll: true });
        }
      },
      {
        group: ui.paletteGroupActions,
        id: "action:sound",
        title: ui.actionToggleSound,
        subtitle: soundEnabled ? ui.soundOnLabel : ui.soundOffLabel,
        badge: "AUDIO",
        keywords: "som audio sound mudo mute",
        run: function () {
          soundEnabled = !soundEnabled;
          safeStorageSet("portfolio_sound_enabled", soundEnabled ? "true" : "false");
          updateSoundButtonUI();
          if (soundEnabled) SoundFX.tap();
          renderPaletteList(paletteInput ? paletteInput.value : "");
        }
      },
      {
        group: ui.paletteGroupActions,
        id: "action:lang",
        title: ui.actionToggleLang,
        subtitle: currentLang === "pt" ? "PT → EN" : "EN → PT",
        badge: currentLang.toUpperCase(),
        keywords: "idioma lingua language portugues ingles english translate",
        run: function () {
          SoundFX.tap();
          applyLanguage(currentLang === "pt" ? "en" : "pt");
        }
      },
      {
        group: ui.paletteGroupActions,
        id: "action:intro",
        title: ui.actionReplayIntro,
        subtitle: ui.introKicker + " " + ui.introTitle,
        badge: "PORTAL",
        keywords: "intro abertura portal video buraco negro black hole replay",
        run: function () {
          closePalette({ restoreFocus: false });
          openIntroPortal({ focusEnter: true });
        }
      }
    ];

    return sectionItems.concat(actionItems);
  }

  function renderPaletteList(queryText) {
    if (!paletteList) return;
    const q = (queryText || "").trim().toLowerCase();
    const all = buildPaletteCommands();
    paletteItems = q
      ? all.filter(function (item) {
          return (
            item.title.toLowerCase().indexOf(q) !== -1 ||
            item.subtitle.toLowerCase().indexOf(q) !== -1 ||
            item.keywords.indexOf(q) !== -1
          );
        })
      : all;

    if (paletteItems.length === 0) {
      paletteSelectedIndex = -1;
      paletteList.innerHTML = '<li class="command-palette-empty">' + escapeHtml(data.ui.paletteEmpty) + "</li>";
      return;
    }

    if (paletteSelectedIndex < 0 || paletteSelectedIndex >= paletteItems.length) {
      paletteSelectedIndex = 0;
    }

    let html = "";
    let lastGroup = null;
    paletteItems.forEach(function (item, idx) {
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        html += '<li class="command-group-label" role="presentation">' + escapeHtml(item.group) + "</li>";
      }
      const isSelected = idx === paletteSelectedIndex;
      html +=
        '<li role="option" aria-selected="' +
        String(isSelected) +
        '">' +
        '<button type="button" class="command-item-btn' +
        (isSelected ? " is-selected" : "") +
        '" data-palette-idx="' +
        idx +
        '">' +
        '<span class="command-item-main">' +
        '<span class="command-item-title">' +
        escapeHtml(item.title) +
        "</span>" +
        '<span class="command-item-sub">' +
        escapeHtml(item.subtitle) +
        "</span>" +
        "</span>" +
        '<span class="command-item-badge">' +
        escapeHtml(item.badge) +
        "</span>" +
        "</button>" +
        "</li>";
    });
    paletteList.innerHTML = html;
  }

  function openPalette(triggerEl) {
    if (!paletteBackdrop) return;
    lastPaletteTrigger = triggerEl || document.activeElement;
    paletteSelectedIndex = 0;
    if (paletteInput) paletteInput.value = "";
    renderPaletteList("");
    paletteBackdrop.hidden = false;
    syncBodyScrollLock();
    SoundFX.tap();
    requestAnimationFrame(function () {
      if (paletteInput) {
        paletteInput.focus({ preventScroll: true });
      }
    });
  }

  function closePalette(options) {
    if (!paletteBackdrop || paletteBackdrop.hidden) return;
    paletteBackdrop.hidden = true;
    syncBodyScrollLock();
    if ((!options || options.restoreFocus !== false) && lastPaletteTrigger && lastPaletteTrigger.focus) {
      lastPaletteTrigger.focus({ preventScroll: true });
    }
  }

  if (paletteToggleBtn) {
    paletteToggleBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      openPalette(paletteToggleBtn);
    });
  }

  if (paletteCloseBtn) {
    paletteCloseBtn.addEventListener("click", function () {
      SoundFX.close();
      closePalette();
    });
  }

  if (paletteBackdrop) {
    paletteBackdrop.addEventListener("click", function (event) {
      if (event.target === paletteBackdrop) {
        SoundFX.close();
        closePalette();
      }
    });
  }

  if (paletteInput) {
    paletteInput.addEventListener("input", function () {
      paletteSelectedIndex = 0;
      renderPaletteList(paletteInput.value);
    });
    paletteInput.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" && paletteItems.length > 0) {
        event.preventDefault();
        paletteSelectedIndex = (paletteSelectedIndex + 1) % paletteItems.length;
        renderPaletteList(paletteInput.value);
      } else if (event.key === "ArrowUp" && paletteItems.length > 0) {
        event.preventDefault();
        paletteSelectedIndex = (paletteSelectedIndex - 1 + paletteItems.length) % paletteItems.length;
        renderPaletteList(paletteInput.value);
      } else if (event.key === "Enter" && paletteSelectedIndex >= 0 && paletteItems[paletteSelectedIndex]) {
        event.preventDefault();
        paletteItems[paletteSelectedIndex].run(paletteToggleBtn);
      }
    });
  }

  if (paletteList) {
    paletteList.addEventListener("click", function (event) {
      const btn = event.target.closest("[data-palette-idx]");
      if (!btn) return;
      const idx = Number(btn.getAttribute("data-palette-idx"));
      if (paletteItems[idx]) {
        SoundFX.tap();
        paletteItems[idx].run(paletteToggleBtn);
      }
    });
  }

  document.addEventListener("keydown", function (event) {
    if (introPortal && !introPortal.hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        exitIntroPortal();
        return;
      }
      trapFocus(introPortal, event);
      return;
    }

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if (paletteBackdrop && paletteBackdrop.hidden) {
        openPalette(document.activeElement);
      } else {
        closePalette();
      }
      return;
    }

    if (paletteBackdrop && !paletteBackdrop.hidden) {
      if (event.key === "Escape") {
        event.preventDefault();
        SoundFX.close();
        closePalette();
        return;
      }
      trapFocus(paletteBackdrop, event);
      return;
    }

    if (imageLightbox && !imageLightbox.hidden) {
      if (event.key === "Escape") {
        closeLightbox();
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        stepLightbox(-1);
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        stepLightbox(1);
        return;
      }
      trapFocus(imageLightbox, event);
      return;
    }

    if (sceneState === "section") {
      if (event.key === "Escape") {
        closeSectionPanelToNetwork();
        return;
      }
      trapFocus(sectionPanel, event);
      return;
    }

    if (event.key !== "Escape") return;

    if (primaryNav.classList.contains("is-open")) {
      closeMobileMenu();
      menuToggle.focus();
      return;
    }

    if (sceneState === "section") {
      closeSectionPanelToNetwork();
      return;
    }

    if (sceneState === "open") {
      closeNetwork();
      brainHotspot.focus({ preventScroll: true });
    }
  });

  function initSmoothWheelInertia() {
    if (prefersReducedMotion()) return;
    const canFinePointer =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!canFinePointer) return;

    let wheelContainer = null;
    let wheelTarget = 0;
    let wheelCurrent = 0;
    let wheelRaf = null;

    function getScrollTarget(startEl) {
      if (sceneState === "section" && sectionPanel && sectionPanel.contains(startEl)) {
        if (sectionPanel.scrollHeight > sectionPanel.clientHeight) {
          return sectionPanel;
        }
      }
      if (!paletteBackdrop.hidden && paletteList && paletteList.contains(startEl)) {
        if (paletteList.scrollHeight > paletteList.clientHeight) {
          return paletteList;
        }
      }
      return document.scrollingElement || document.documentElement;
    }

    function stepWheel() {
      if (!wheelContainer) {
        wheelRaf = null;
        return;
      }
      const isDoc = wheelContainer === document.documentElement || wheelContainer === document.body;
      const diff = wheelTarget - wheelCurrent;
      wheelCurrent += diff * 0.16;

      if (Math.abs(diff) < 0.6) {
        wheelCurrent = wheelTarget;
        if (isDoc) {
          window.scrollTo({ top: wheelTarget, behavior: "instant" });
        } else {
          wheelContainer.scrollTop = wheelTarget;
        }
        wheelRaf = null;
        return;
      }

      if (isDoc) {
        window.scrollTo({ top: wheelCurrent, behavior: "instant" });
      } else {
        wheelContainer.scrollTop = wheelCurrent;
      }
      wheelRaf = requestAnimationFrame(stepWheel);
    }

    window.addEventListener(
      "wheel",
      function (event) {
        // Ignora pinça/zoom (ctrlKey) e rolagem puramente horizontal ou trackpads muito finos
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        const container = getScrollTarget(event.target);
        const isDoc = container === document.documentElement || container === document.body;
        const maxScroll = isDoc
          ? Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
          : Math.max(0, container.scrollHeight - container.clientHeight);
        if (maxScroll <= 0) return;

        if (wheelContainer !== container || wheelRaf === null) {
          wheelContainer = container;
          wheelCurrent = isDoc ? window.scrollY : container.scrollTop;
          wheelTarget = wheelCurrent;
        }

        // Ignora eventos dentro de áreas bloqueadas quando body está travado fora do painel
        if (body.classList.contains("is-modal-open") && isDoc) return;

        event.preventDefault();
        wheelTarget = Math.max(0, Math.min(maxScroll, wheelTarget + event.deltaY * 0.92));
        if (wheelRaf === null) {
          wheelRaf = requestAnimationFrame(stepWheel);
        }
      },
      { passive: false }
    );
  }

  function initAmbientMicroInteractions() {
    const horizonEl = document.querySelector(".bg-horizon-image");
    const orbsEl = document.querySelector(".bg-ambient-orbs");
    const opticalCursor = document.getElementById("optical-cursor");
    const canFinePointer =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let cursorRafId = null;
    let activeTiltCard = null;

    let ptrPending = false;
    let ptrClientX = 0;
    let ptrClientY = 0;
    let ptrTarget = null;

    const rootStyle = document.documentElement.style;
    let camGoalX = 0;
    let camGoalY = 0;
    let camCurX = 0;
    let camCurY = 0;
    let camRafId = null;

    function tickCameraMotion(nowMs) {
      if (prefersReducedMotion() || document.hidden) {
        camRafId = null;
        return;
      }

      const t = nowMs * 0.001;
      // Balanço cinematográfico contínuo somado ao deslocamento do cursor com inércia
      const driftX = Math.sin(t * 0.62) * 0.22;
      const driftY = Math.cos(t * 0.46) * 0.16;
      const targetCamX = Math.max(-1.15, Math.min(1.15, camGoalX * 0.9 + driftX));
      const targetCamY = Math.max(-1.15, Math.min(1.15, camGoalY * 0.9 + driftY));

      camCurX += (targetCamX - camCurX) * 0.068;
      camCurY += (targetCamY - camCurY) * 0.068;

      const cxStr = camCurX.toFixed(4);
      const cyStr = camCurY.toFixed(4);
      rootStyle.setProperty("--cam-x", cxStr);
      rootStyle.setProperty("--cam-y", cyStr);

      if (bgWebGL) {
        bgWebGL.setPointer(camCurX, camCurY);
      }

      if (
        robotNetworkZone &&
        sceneState === "idle" &&
        !robotNetworkZone.matches(":hover") &&
        (!introPortal || introPortal.hidden)
      ) {
        robotNetworkZone.style.setProperty("--ptr-x", (camCurX * 0.65).toFixed(3));
        robotNetworkZone.style.setProperty("--ptr-y", (camCurY * 0.65).toFixed(3));
        if (robot3D) {
          robot3D.setPointer(camCurX * 0.45, camCurY * 0.45);
        }
        if (neuralWebGL) {
          neuralWebGL.setPointer(camCurX * 0.55, camCurY * 0.55);
        }
      }

      camRafId = requestAnimationFrame(tickCameraMotion);
    }

    if (!prefersReducedMotion()) {
      camRafId = requestAnimationFrame(tickCameraMotion);
      document.addEventListener("visibilitychange", function () {
        if (!document.hidden && camRafId === null && !prefersReducedMotion()) {
          camRafId = requestAnimationFrame(tickCameraMotion);
        }
      });
    }

    function resetTiltCard(card) {
      if (!card) return;
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    }

    function tickCursor() {
      const dx = targetX - curX;
      const dy = targetY - curY;
      curX += dx * 0.24;
      curY += dy * 0.24;
      if (opticalCursor) {
        opticalCursor.style.transform =
          "translate3d(" + curX.toFixed(1) + "px, " + curY.toFixed(1) + "px, 0)";
      }
      if (Math.abs(dx) > 0.25 || Math.abs(dy) > 0.25) {
        cursorRafId = requestAnimationFrame(tickCursor);
      } else {
        cursorRafId = null;
      }
    }

    function flushPointerFrame() {
      ptrPending = false;
      const specularCard =
        ptrTarget &&
        ptrTarget.closest &&
        ptrTarget.closest(".code-card, .info-card, .project-card, .contact-card, .timeline-item");

      if (activeTiltCard && activeTiltCard !== specularCard) {
        resetTiltCard(activeTiltCard);
        activeTiltCard = null;
      }

      if (specularCard) {
        const rect = specularCard.getBoundingClientRect();
        if (rect.width && rect.height) {
          const rxRatio = (ptrClientX - rect.left) / rect.width;
          const ryRatio = (ptrClientY - rect.top) / rect.height;
          const mx = (rxRatio * 100).toFixed(1) + "%";
          const my = (ryRatio * 100).toFixed(1) + "%";
          specularCard.style.setProperty("--mx", mx);
          specularCard.style.setProperty("--my", my);

          if (!prefersReducedMotion() && canFinePointer) {
            const rotX = ((0.5 - ryRatio) * 5.6).toFixed(2) + "deg";
            const rotY = ((rxRatio - 0.5) * 6.4).toFixed(2) + "deg";
            specularCard.style.setProperty("--rx", rotX);
            specularCard.style.setProperty("--ry", rotY);
            activeTiltCard = specularCard;
          }
        }
      }

      if (!prefersReducedMotion()) {
        const nx = (ptrClientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (ptrClientY / Math.max(1, window.innerHeight)) * 2 - 1;
        camGoalX = nx;
        camGoalY = ny;
        const pxStr = nx.toFixed(3);
        const pyStr = ny.toFixed(3);
        if (horizonEl) {
          horizonEl.style.setProperty("--bg-px", pxStr);
          horizonEl.style.setProperty("--bg-py", pyStr);
        }
        if (orbsEl) {
          orbsEl.style.setProperty("--bg-px", pxStr);
          orbsEl.style.setProperty("--bg-py", pyStr);
        }

        if (opticalCursor && canFinePointer) {
          targetX = ptrClientX;
          targetY = ptrClientY;
          if (!opticalCursor.classList.contains("is-visible")) {
            curX = targetX;
            curY = targetY;
            opticalCursor.classList.add("is-visible");
          }
          const interactiveTarget =
            ptrTarget &&
            ptrTarget.closest &&
            ptrTarget.closest("button, a, .fan-node, .brain-hotspot, .project-thumb-btn");
          opticalCursor.classList.toggle("is-hovering", Boolean(interactiveTarget));
          if (cursorRafId === null) {
            cursorRafId = requestAnimationFrame(tickCursor);
          }
        }
      }
    }

    // Luz especular + inclinação espacial 3D nos cards + parallax em 4 planos + cursor óptico
    document.addEventListener(
      "pointermove",
      function (event) {
        if (event.pointerType && event.pointerType !== "mouse") return;
        ptrClientX = event.clientX;
        ptrClientY = event.clientY;
        ptrTarget = event.target;
        if (!ptrPending) {
          ptrPending = true;
          requestAnimationFrame(flushPointerFrame);
        }
      },
      { passive: true }
    );

    document.addEventListener("pointerleave", function () {
      camGoalX = 0;
      camGoalY = 0;
      if (activeTiltCard) {
        resetTiltCard(activeTiltCard);
        activeTiltCard = null;
      }
      if (opticalCursor) {
        opticalCursor.classList.remove("is-visible", "is-hovering");
      }
    });
  }

  // ==========================================================================
  // PORTAL DE ABERTURA 4K (RING PORTAL + TÚNEL DE DOBRA WEBGL EM TEMPO REAL)
  // ==========================================================================

  let introState = "idle"; // 'idle' | 'waiting' | 'playing' | 'exiting'
  let introExitTimer = null;
  let introSafetyTimer = null;
  let pendingPortalSection = null;
  let activePortalWarp = null;
  let activePortalAudio = null;

  function clearIntroTimers() {
    if (introExitTimer) {
      clearTimeout(introExitTimer);
      introExitTimer = null;
    }
    if (introSafetyTimer) {
      clearTimeout(introSafetyTimer);
      introSafetyTimer = null;
    }
  }

  function stopPortalActiveEffects() {
    if (activePortalWarp && typeof activePortalWarp.stop === "function") {
      activePortalWarp.stop();
    }
    activePortalWarp = null;
    if (activePortalAudio && typeof activePortalAudio.stop === "function") {
      activePortalAudio.stop();
    }
    activePortalAudio = null;
  }

  function exitIntroPortal() {
    if (!introPortal || introPortal.hidden || introState === "exiting") return;
    introState = "exiting";
    clearIntroTimers();
    safeSessionSet("portfolio_intro_seen", "1");

    const targetSection = pendingPortalSection;
    pendingPortalSection = null;

    introPortal.classList.add("is-exiting");
    introExitTimer = setTimeout(function () {
      stopPortalActiveEffects();
      introPortal.hidden = true;
      introPortal.classList.remove("is-playing", "is-exiting");
      introState = "idle";
      syncBodyScrollLock();

      if (targetSection && data.sections[targetSection]) {
        openNetwork({
          pinned: true,
          pulse: true,
          onReady: function () {
            selectSection(targetSection, brandHomeBtn);
          }
        });
      } else if (brandHomeBtn && typeof brandHomeBtn.focus === "function") {
        brandHomeBtn.focus({ preventScroll: true });
      }
    }, 240);
  }

  function playPortalWarp2DFallback(canvas, durationMs, onDone) {
    if (!canvas) {
      setTimeout(onDone, 900);
      return { stop: function () {} };
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setTimeout(onDone, 900);
      return { stop: function () {} };
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 800;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rays = [];
    for (let i = 0; i < 160; i++) {
      rays.push({
        a: Math.random() * Math.PI * 2,
        d: Math.random(),
        s: 0.5 + Math.random() * 1.1
      });
    }

    const start = performance.now();
    let raf = null;
    let stopped = false;

    function tick(now) {
      if (stopped) return;
      const t = Math.min(1, (now - start) / durationMs);
      ctx.fillStyle = "rgba(10, 2, 3, 0.36)";
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.hypot(cx, cy);

      rays.forEach(function (r) {
        r.d += 0.018 * r.s * (0.4 + t * 2.2);
        if (r.d > 1) r.d = 0.05;
        const r1 = r.d * maxR;
        const r2 = Math.max(0, r1 - 24 - t * 90);
        ctx.strokeStyle = "rgba(255, 68, 86, " + (0.28 + t * 0.55).toFixed(2) + ")";
        ctx.lineWidth = 1.2 + t * 1.4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(r.a) * r2, cy + Math.sin(r.a) * r2);
        ctx.lineTo(cx + Math.cos(r.a) * r1, cy + Math.sin(r.a) * r1);
        ctx.stroke();
      });

      if (typeof updatePortalTelemetry === "function") {
        updatePortalTelemetry(t);
      }

      if (t >= 1) {
        onDone();
        return;
      }
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return {
      stop: function () {
        stopped = true;
        if (raf !== null) cancelAnimationFrame(raf);
      }
    };
  }

  function updatePortalTelemetry(progress) {
    const pct = Math.max(0, Math.min(100, Math.round((progress || 0) * 100)));
    if (introPortalTelemetry) {
      introPortalTelemetry.style.setProperty("--boot-progress", pct + "%");
    }
    if (introTelemetryNum) {
      introTelemetryNum.textContent = pct < 10 ? "0" + pct : String(pct);
    }
    if (introTelemetryStatus) {
      if (currentLang === "en") {
        introTelemetryStatus.textContent =
          pct < 30 ? "BOOTING RUNTIME" : pct < 62 ? "COMPILING SHADERS" : pct < 88 ? "SYNCING NEURAL CORE" : "DEPLOY READY";
      } else {
        introTelemetryStatus.textContent =
          pct < 30 ? "INICIANDO RUNTIME" : pct < 62 ? "COMPILANDO SHADERS" : pct < 88 ? "SINCRONIZANDO REDE" : "SISTEMA PRONTO";
      }
    }
    if (introTelemetryLog) {
      if (currentLang === "en") {
        introTelemetryLog.textContent =
          pct < 26
            ? "> [1/4] import python_ai, aws_cloud ... OK"
            : pct < 56
              ? "> [2/4] build webgl_shaders.glsl @ 60fps ..."
              : pct < 84
                ? "> [3/4] hydrate neural_network.json [200]"
                : "> [4/4] mount /felipi/portfolio --ready";
      } else {
        introTelemetryLog.textContent =
          pct < 26
            ? "> [1/4] import python_ia, aws_cloud ... OK"
            : pct < 56
              ? "> [2/4] build shaders_webgl.glsl @ 60fps ..."
              : pct < 84
                ? "> [3/4] load rede_neural.json [200 OK]"
                : "> [4/4] mount /felipi/portfolio --pronto";
      }
    }
  }

  function playIntroPortal() {
    if (!introPortal || introPortal.hidden || introState !== "waiting") return;
    introState = "playing";
    updatePortalTelemetry(0);
    introPortal.classList.add("is-playing");

    const warpDurationMs = 3100;
    activePortalAudio = SoundFX.portalWarp(warpDurationMs / 1000);
    introSafetyTimer = setTimeout(exitIntroPortal, warpDurationMs + 1400);

    if (introPortalCanvas && supportsWebGLContext() && !prefersReducedMotion() && !isSaveDataMode()) {
      const warpUrl = new URL("src/js/portal-warp-webgl.js?v=20261226", document.baseURI).href;
      import(warpUrl)
        .then(function (mod) {
          if (introState !== "playing") return;
          if (!mod || typeof mod.startPortalWarpWebGL !== "function") {
            activePortalWarp = playPortalWarp2DFallback(introPortalCanvas, 2000, exitIntroPortal);
            return;
          }
          activePortalWarp = mod.startPortalWarpWebGL({
            canvas: introPortalCanvas,
            durationMs: warpDurationMs,
            onProgress: updatePortalTelemetry,
            onExitStart: function () {
              if (introPortal && !introPortal.hidden) {
                introPortal.classList.add("is-exiting");
              }
            },
            onComplete: exitIntroPortal
          });
        })
        .catch(function () {
          if (introState !== "playing") return;
          activePortalWarp = playPortalWarp2DFallback(introPortalCanvas, 2200, exitIntroPortal);
        });
    } else {
      activePortalWarp = playPortalWarp2DFallback(introPortalCanvas, 2200, exitIntroPortal);
    }
  }

  function openIntroPortal(options) {
    if (!introPortal) return;
    clearIntroTimers();
    stopPortalActiveEffects();
    introState = "waiting";
    introPortal.classList.remove("is-playing", "is-exiting");
    introPortal.hidden = false;
    syncBodyScrollLock();

    if (options && options.focusEnter && introPortalEnterBtn) {
      requestAnimationFrame(function () {
        introPortalEnterBtn.focus({ preventScroll: true });
      });
    }
  }

  function initIntroPortal() {
    if (!introPortal) return;

    if (introPortalEnterBtn) {
      introPortalEnterBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        const r = introPortalEnterBtn.getBoundingClientRect();
        spawnClickWave(event.clientX || r.left + r.width * 0.5, event.clientY || r.top + r.height * 0.5);
        pendingPortalSection = null;
        playIntroPortal();
      });
    }

    if (!prefersReducedMotion()) {
      openIntroPortal({ focusEnter: false });
    }
  }

  applyLanguage(currentLang);
  initFuturisticBackdrop();
  initNeuralWebGLCore();
  initSmoothWheelInertia();
  initAmbientMicroInteractions();
  updateControlsAndNav();
  initIntroPortal();
})();
