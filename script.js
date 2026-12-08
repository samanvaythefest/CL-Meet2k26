/**
 * SAMANVAY 2027 — CL MEET | MET GALA COUTURE SCRIPT
 * Award-Level Creative Development, Paparazzi Flash Engine & 3-Step Accreditation
 */
import { submitDelegation } from './src/services/googleSheets.js';
import { SHUTTER_AUDIO_BASE64 } from './assets/audio/shutterBase64.js';

document.addEventListener('DOMContentLoaded', () => {

  /* ==========================================================================
     1. PAPARAZZI FLASH ENGINE (REUSABLE STANDALONE MODULE)
     ========================================================================== */
  const Paparazzi = (() => {
    const canvas = document.getElementById('paparazzi-canvas');
    if (!canvas) return { fire: () => {}, burst: () => {}, ambient: () => {} };

    const ctx = canvas.getContext('2d');
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0;
    let height = 0;

    let flashes = [];
    let isRunning = false;
    let ambientTimer = null;
    let isAmbientOn = false;
    let soundEnabled = true;
    let audioCtx = null;
    let lastCameraTimes = {};
    let fullScreenFlashesInLastSec = 0;
    let lastSecTimestamp = performance.now();

    // Configuration & Tuning HUD state
    const config = {
      intensity: 1.0,
      burstRate: 140, // ms between bursts
      spikeLength: 1.0,
      effectsMode: localStorage.getItem('samanvay_flash_mode') || 'full', // 'full' or 'reduced'
      prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches
    };

    // 360-Degree Comprehensive Press Pit & Paparazzi Matrix (All Sides & Corners of the Whole Web)
    const allSidesCameras = [
      // 1. TOP EDGE (Balcony & High Risers)
      { id: 'top-1', xRatio: 0.08, yRatio: 0.07, zone: 'top' },
      { id: 'top-2', xRatio: 0.22, yRatio: 0.05, zone: 'top' },
      { id: 'top-3', xRatio: 0.36, yRatio: 0.08, zone: 'top' },
      { id: 'top-4', xRatio: 0.50, yRatio: 0.04, zone: 'top' },
      { id: 'top-5', xRatio: 0.64, yRatio: 0.08, zone: 'top' },
      { id: 'top-6', xRatio: 0.78, yRatio: 0.05, zone: 'top' },
      { id: 'top-7', xRatio: 0.92, yRatio: 0.07, zone: 'top' },

      // 2. LEFT FLANK (Red Carpet Left Stanchions / Media Wall)
      { id: 'left-1', xRatio: 0.04, yRatio: 0.16, zone: 'left' },
      { id: 'left-2', xRatio: 0.07, yRatio: 0.30, zone: 'left' },
      { id: 'left-3', xRatio: 0.03, yRatio: 0.46, zone: 'left' },
      { id: 'left-4', xRatio: 0.08, yRatio: 0.60, zone: 'left' },
      { id: 'left-5', xRatio: 0.04, yRatio: 0.74, zone: 'left' },
      { id: 'left-6', xRatio: 0.07, yRatio: 0.86, zone: 'left' },

      // 3. RIGHT FLANK (Red Carpet Right Stanchions / Media Wall)
      { id: 'right-1', xRatio: 0.96, yRatio: 0.16, zone: 'right' },
      { id: 'right-2', xRatio: 0.93, yRatio: 0.30, zone: 'right' },
      { id: 'right-3', xRatio: 0.97, yRatio: 0.46, zone: 'right' },
      { id: 'right-4', xRatio: 0.92, yRatio: 0.60, zone: 'right' },
      { id: 'right-5', xRatio: 0.96, yRatio: 0.74, zone: 'right' },
      { id: 'right-6', xRatio: 0.93, yRatio: 0.86, zone: 'right' },

      // 4. BOTTOM EDGE (Front Press Pit Silhouette)
      { id: 'bottom-1', xRatio: 0.10, yRatio: 0.93, zone: 'bottom' },
      { id: 'bottom-2', xRatio: 0.24, yRatio: 0.90, zone: 'bottom' },
      { id: 'bottom-3', xRatio: 0.38, yRatio: 0.94, zone: 'bottom' },
      { id: 'bottom-4', xRatio: 0.50, yRatio: 0.88, zone: 'bottom' },
      { id: 'bottom-5', xRatio: 0.62, yRatio: 0.94, zone: 'bottom' },
      { id: 'bottom-6', xRatio: 0.76, yRatio: 0.90, zone: 'bottom' },
      { id: 'bottom-7', xRatio: 0.90, yRatio: 0.93, zone: 'bottom' },

      // 5. INNER CORNERS / MID PERIPHERY (Surrounding the central summons stage)
      { id: 'inner-tl', xRatio: 0.18, yRatio: 0.22, zone: 'corner' },
      { id: 'inner-tr', xRatio: 0.82, yRatio: 0.22, zone: 'corner' },
      { id: 'inner-ml', xRatio: 0.14, yRatio: 0.52, zone: 'corner' },
      { id: 'inner-mr', xRatio: 0.86, yRatio: 0.52, zone: 'corner' },
      { id: 'inner-bl', xRatio: 0.18, yRatio: 0.78, zone: 'corner' },
      { id: 'inner-br', xRatio: 0.82, yRatio: 0.78, zone: 'corner' }
    ];

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      // Cap DPR to 1.25 on mobile and 1.5 on desktop to drastically reduce GPU memory & fillrate overhead
      dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.25 : 1.5);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    let resizeTimer = null;
    function debouncedResize() {
      if (resizeTimer) cancelAnimationFrame(resizeTimer);
      resizeTimer = requestAnimationFrame(resize);
    }
    window.addEventListener('resize', debouncedResize, { passive: true });
    resize();

    // Dynamically track prefers-reduced-motion system changes
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    motionQuery.addEventListener('change', (e) => {
      config.prefersReducedMotion = e.matches;
    });

    /* ==========================================================================
       AUTHENTIC CAMERA SNAPSHOT SHUTTER AUDIO ENGINE (REAL RECORDING)
       ========================================================================== */
    let shutterAudioBuffer = null;
    let isDecodingAudio = false;

    // High-performance HTML5 Audio Pool initialized lazily on first user gesture
    const HTML5_POOL_SIZE = 6;
    const html5ShutterPool = [];
    let html5PoolIndex = 0;

    function ensureHtml5Pool() {
      if (html5ShutterPool.length > 0) return;
      for (let i = 0; i < HTML5_POOL_SIZE; i++) {
        const audio = new Audio(SHUTTER_AUDIO_BASE64);
        audio.preload = 'auto';
        html5ShutterPool.push(audio);
      }
    }

    function initAudio() {
      ensureHtml5Pool();
      if (!audioCtx) {
        const AudioClass = window.AudioContext || window.webkitAudioContext;
        if (AudioClass) {
          audioCtx = new AudioClass();
        }
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      // Decode actual camera shutter audio buffer for WebAudio
      if (audioCtx && !shutterAudioBuffer && !isDecodingAudio) {
        isDecodingAudio = true;
        try {
          const base64Data = SHUTTER_AUDIO_BASE64.split(',')[1];
          const binaryStr = window.atob(base64Data);
          const len = binaryStr.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryStr.charCodeAt(i);
          }
          audioCtx.decodeAudioData(
            bytes.buffer.slice(0),
            (decoded) => {
              shutterAudioBuffer = decoded;
              isDecodingAudio = false;
            },
            () => {
              isDecodingAudio = false;
            }
          );
        } catch (e) {
          isDecodingAudio = false;
        }
      }
    }

    function playShutterSound(xRatio = 0.5, hero = false) {
      if (!soundEnabled) return;

      // 1. WebAudio high-precision route (Stereo panning, micro-pitch variations)
      if (audioCtx && audioCtx.state === 'running' && shutterAudioBuffer) {
        try {
          const now = audioCtx.currentTime;
          const source = audioCtx.createBufferSource();
          source.buffer = shutterAudioBuffer;

          // Organic natural pitch shift between cameras in the press pit
          const pitch = hero ? 0.98 : (0.95 + Math.random() * 0.10);
          source.playbackRate.setValueAtTime(pitch, now);

          const gain = audioCtx.createGain();
          gain.gain.setValueAtTime(hero ? 0.65 : 0.42, now);

          if (audioCtx.createStereoPanner) {
            const panner = audioCtx.createStereoPanner();
            panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, (xRatio - 0.5) * 1.8)), now);
            source.connect(panner).connect(gain).connect(audioCtx.destination);
          } else {
            source.connect(gain).connect(audioCtx.destination);
          }

          source.start(now);
          return;
        } catch (e) {
          // Fall through to HTML5 audio pool
        }
      }

      // 2. Real Snapshot HTML5 Audio pool fallback
      try {
        const sound = html5ShutterPool[html5PoolIndex];
        html5PoolIndex = (html5PoolIndex + 1) % HTML5_POOL_SIZE;
        if (sound) {
          sound.currentTime = 0;
          sound.volume = hero ? 0.65 : 0.42;
          sound.play().catch(() => {});
        }
      } catch (e) {
        // Autoplay policy fallback
      }
    }

    // Piecewise intensity curve from Section 2.1:
    // 0 > 0.00 | 12 > 1.00 (attack) | 40 > 0.90 | 90 > 0.45 | 180 > 0.18 | 320 > 0.06 | 600 > 0.00
    function getFlashIntensity(tMs) {
      if (tMs <= 0) return 0;
      if (tMs < 12) return tMs / 12;
      if (tMs < 40) return 1.0 - ((tMs - 12) / 28) * 0.10;
      if (tMs < 90) return 0.90 - ((tMs - 40) / 50) * 0.45;
      if (tMs < 180) return 0.45 - ((tMs - 90) / 90) * 0.27;
      if (tMs < 320) return 0.18 - ((tMs - 180) / 140) * 0.12;
      if (tMs < 600) return 0.06 * (1.0 - (tMs - 320) / 280);
      return 0;
    }

    /* Single RequestAnimationFrame Loop */
    function animate(now) {
      if (!flashes.length) {
        ctx.clearRect(0, 0, width, height);
        isRunning = false;
        return;
      }

      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const cx = width / 2;
      const cy = height / 2;

      // Retain active flashes
      flashes = flashes.filter(flash => {
        const elapsed = now - flash.startTime;
        if (elapsed > flash.duration) return false;

        const intensity = getFlashIntensity(elapsed) * flash.power * config.intensity;
        if (intensity <= 0.001) return true;

        const { x, y, hero, spikeAngles, spikeScale, ghostDiscs } = flash;

        // a) Core: tiny pure-white hot spot with bloom ring
        const coreRadius = (hero ? 18 : 10) * flash.power;
        const coreGrad = ctx.createRadialGradient(x, y, 0, x, y, coreRadius);
        coreGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, intensity * 1.2)})`);
        coreGrad.addColorStop(0.4, `rgba(255, 255, 255, ${Math.min(1, intensity * 0.85)})`);
        coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(x, y, coreRadius, 0, Math.PI * 2);
        ctx.fill();

        // b) Halo: Xenon color (5500K: white > warm #FFF3DC > cool #DCE8FF at 8% rim)
        const haloRadius = (hero ? 360 : 220) * flash.power;
        const haloGrad = ctx.createRadialGradient(x, y, 0, x, y, haloRadius);
        haloGrad.addColorStop(0, `rgba(255, 255, 255, ${intensity * 0.95})`);
        haloGrad.addColorStop(0.25, `rgba(255, 243, 220, ${intensity * 0.7})`);
        haloGrad.addColorStop(0.7, `rgba(220, 232, 255, ${intensity * 0.25})`);
        haloGrad.addColorStop(1, 'rgba(220, 232, 255, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(x, y, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // c) Starburst: 6 to 8 thin diffraction spikes at random rotation
        const spikeLen = (hero ? height * 0.24 : height * 0.14) * config.spikeLength * spikeScale;
        ctx.lineWidth = hero ? 2.2 : 1.4;
        spikeAngles.forEach(angle => {
          const cos = Math.cos(angle);
          const sin = Math.sin(angle);
          const x1 = x - cos * spikeLen;
          const y1 = y - sin * spikeLen;
          const x2 = x + cos * spikeLen;
          const y2 = y + sin * spikeLen;

          const spikeGrad = ctx.createLinearGradient(x1, y1, x2, y2);
          spikeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
          spikeGrad.addColorStop(0.45, `rgba(255, 243, 220, ${intensity * 0.85})`);
          spikeGrad.addColorStop(0.5, `rgba(255, 255, 255, ${intensity})`);
          spikeGrad.addColorStop(0.55, `rgba(220, 232, 255, ${intensity * 0.85})`);
          spikeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

          ctx.strokeStyle = spikeGrad;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        });

        // d) Lens Ghosts: 2 to 3 aperture discs along vector through center
        ghostDiscs.forEach(ghost => {
          const gx = x + (cx - x) * ghost.pos;
          const gy = y + (cy - y) * ghost.pos;
          const gr = ghost.radius * flash.power;

          const ghostGrad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
          ghostGrad.addColorStop(0, `rgba(220, 235, 255, ${intensity * 0.15})`);
          ghostGrad.addColorStop(0.8, `rgba(255, 215, 140, ${intensity * 0.08})`);
          ghostGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = ghostGrad;
          ctx.beginPath();
          ctx.arc(gx, gy, gr, 0, Math.PI * 2);
          ctx.fill();
        });

        // e) Veiling Glare: low-contrast soft wash lifting blacks for ~150ms
        if (elapsed < 160) {
          const glareAlpha = (1 - elapsed / 160) * 0.08 * flash.power * (hero ? 1.5 : 1);
          ctx.fillStyle = `rgba(255, 250, 240, ${glareAlpha})`;
          ctx.fillRect(0, 0, width, height);
        }

        // f) Afterimage: from 60ms, dim blurred greenish-purple blotch fading over 900ms
        if (elapsed > 60 && elapsed < 960) {
          const afterAlpha = (1 - (elapsed - 60) / 900) * 0.09;
          const afterGrad = ctx.createRadialGradient(x, y, 0, x, y, 70);
          afterGrad.addColorStop(0, `rgba(42, 75, 58, ${afterAlpha})`);
          afterGrad.addColorStop(1, 'rgba(42, 75, 58, 0)');
          ctx.fillStyle = afterGrad;
          ctx.beginPath();
          ctx.arc(x, y, 70, 0, Math.PI * 2);
          ctx.fill();
        }

        return true;
      });

      requestAnimationFrame(animate);
    }

    function fire({ x, y, power = 1.0, hero = false, side, isAmbient = false } = {}) {
      // Respect Reduced Motion & Safety Settings
      if (config.prefersReducedMotion || config.effectsMode === 'reduced') {
        power = Math.min(power, 0.4);
      }

      // Photosensitivity WCAG 2.3.1 Guard: Cap full-screen flashes to max 3 per second
      const now = performance.now();
      if (now - lastSecTimestamp > 1000) {
        fullScreenFlashesInLastSec = 0;
        lastSecTimestamp = now;
      }
      if (hero) {
        if (fullScreenFlashesInLastSec >= 3) {
          hero = false;
          power = 0.5;
        } else {
          fullScreenFlashesInLastSec++;
        }
      }

      // If specific (x, y) not given, pick intelligently across sides of the whole web
      let xRatio = 0.5;
      if (x === undefined || y === undefined) {
        let candidates = allSidesCameras;
        if (side) {
          candidates = allSidesCameras.filter(c => c.zone === side);
          if (!candidates.length) candidates = allSidesCameras;
        }

        const cam = candidates[Math.floor(Math.random() * candidates.length)];
        x = cam.xRatio * width + (Math.random() * 40 - 20);
        y = cam.yRatio * height + (Math.random() * 30 - 15);
        xRatio = cam.xRatio;
      } else {
        xRatio = x / width;
      }

      // Shutter Sound: ONLY played during envelope opening bursts and deliberate interactions.
      // Ambient background flashes are 100% silent so users can read and fill forms undisturbed.
      if (!isAmbient) {
        playShutterSound(xRatio, hero);
      }

      // Starburst angles (6-8 spikes at random rotation)
      const spikeCount = hero ? 8 : 6;
      const baseAngle = Math.random() * Math.PI;
      const spikeAngles = [];
      for (let i = 0; i < spikeCount; i++) {
        spikeAngles.push(baseAngle + (i * Math.PI) / spikeCount + (Math.random() * 0.1 - 0.05));
      }

      // Anamorphic lens ghost reflections directed toward center
      const ghostDiscs = [
        { pos: 0.35 + Math.random() * 0.1, radius: 25 + Math.random() * 15 },
        { pos: 0.65 + Math.random() * 0.15, radius: 45 + Math.random() * 20 }
      ];

      flashes.push({
        x,
        y,
        power,
        hero,
        startTime: performance.now(),
        duration: hero ? 780 : 620,
        spikeAngles,
        spikeScale: 1.0,
        ghostDiscs
      });

      // Quick ambient flash flare on hero flash
      if (hero) {
        const ambFlash = document.getElementById('camera-flash');
        if (ambFlash) {
          gsap.timeline()
            .to(ambFlash, { opacity: 0.18, duration: 0.04, ease: 'power2.in' })
            .to(ambFlash, { opacity: 0, duration: 0.22, ease: 'power2.out' });
        }
      }

      if (!isRunning) {
        isRunning = true;
        requestAnimationFrame(animate);
      }
    }

    // Distribute the flashes systematically across ALL sides of the whole web
    function burst(count = 14, durationMs = 2800) {
      // Optimize flash count and duration on mobile to prevent frame drops
      const isMobileDevice = window.innerWidth < 768;
      const actualCount = isMobileDevice ? Math.min(count, 8) : count;
      const actualDuration = isMobileDevice ? Math.min(durationMs, 1800) : durationMs;

      // Alternating sequence ensuring consecutive flashes hit opposing sides:
      const sideCycle = ['top', 'bottom', 'left', 'right', 'corner', 'top', 'right', 'bottom', 'left', 'corner'];

      for (let i = 0; i < actualCount; i++) {
        const delay = (i / actualCount) * (actualDuration - 220) + (Math.random() * 80 - 40);
        const isHero = i === actualCount - 1 || (actualCount > 8 && (i === Math.floor(actualCount * 0.35) || i === Math.floor(actualCount * 0.7)));
        const targetSide = sideCycle[i % sideCycle.length];

        setTimeout(() => {
          fire({
            side: targetSide,
            power: isHero ? (1.35 + Math.random() * 0.35) : (0.65 + Math.random() * 0.5),
            hero: isHero
          });
        }, Math.max(0, delay));
      }
    }

    // Ambient mode: strictly minimum, soft, and 100% silent across the page
    function ambient(on = true) {
      isAmbientOn = on;
      if (ambientTimer) {
        clearTimeout(ambientTimer);
        ambientTimer = null;
      }
      if (!on) return;

      function scheduleNextAmbient() {
        if (!isAmbientOn || document.hidden) return;
        // User requested: "Keep it Very Very Minimum and Keep a Very low Sound AFteer or Do not Keep the Sound"
        // Silent and sparse (every 45s to 75s) with soft flare
        const interval = 45000 + Math.random() * 30000;
        const sides = ['top', 'bottom', 'left', 'right'];
        const chosenSide = sides[Math.floor(Math.random() * sides.length)];

        ambientTimer = setTimeout(() => {
          if (isAmbientOn && !document.hidden) {
            fire({
              side: chosenSide,
              power: 0.35 + Math.random() * 0.25,
              hero: false,
              isAmbient: true // Guarantees zero shutter sound
            });
            scheduleNextAmbient();
          }
        }, interval);
      }
      scheduleNextAmbient();
    }

    // Pause ambient flashing when browser tab is inactive
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (ambientTimer) clearTimeout(ambientTimer);
      } else if (isAmbientOn) {
        ambient(true);
      }
    });

    return {
      fire,
      burst,
      ambient,
      init: () => {
        // Attach user gesture listeners anywhere to unlock audio context & pre-decode real shutter audio
        const unlock = () => {
          initAudio();
          window.removeEventListener('click', unlock);
          window.removeEventListener('keydown', unlock);
          window.removeEventListener('touchstart', unlock);
          window.removeEventListener('pointerdown', unlock);
        };
        window.addEventListener('click', unlock, { once: true });
        window.addEventListener('keydown', unlock, { once: true });
        window.addEventListener('touchstart', unlock, { once: true });
        window.addEventListener('pointerdown', unlock, { once: true });
      },
      toggleSound: () => {
        initAudio();
        soundEnabled = !soundEnabled;
        return soundEnabled;
      },
      toggleEffects: () => {
        config.effectsMode = config.effectsMode === 'full' ? 'reduced' : 'full';
        localStorage.setItem('samanvay_flash_mode', config.effectsMode);
        return config.effectsMode;
      },
      setIntensity: (val) => { config.intensity = parseFloat(val); },
      setBurstRate: (val) => { config.burstRate = parseInt(val, 10); },
      setSpikeLength: (val) => { config.spikeLength = parseFloat(val); },
      getConfig: () => ({ ...config, soundEnabled })
    };
  })();

  Paparazzi.init();

  /* Audio & Visual effects active by default */
  // Top utility buttons removed per Senior UX design for a pure, immersive couture presentation

  /* ==========================================================================
     3. CUSTOM COUTURE CURSOR (DESKTOP FINE-POINTER ONLY)
     ========================================================================== */
  const cursorRing = document.getElementById('cursor-ring');
  const cursorDot = document.getElementById('cursor-dot');
  const hasFinePointer = window.matchMedia('(pointer: fine)').matches;

  if (hasFinePointer && (cursorRing || cursorDot)) {
    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let cursorRaf = null;

    function renderCursor() {
      const dx = mouseX - ringX;
      const dy = mouseY - ringY;
      ringX += dx * 0.22;
      ringY += dy * 0.22;
      if (cursorRing) {
        cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      // Idle cleanly when ring settles within subpixel precision
      if (Math.abs(dx) > 0.15 || Math.abs(dy) > 0.15) {
        cursorRaf = requestAnimationFrame(renderCursor);
      } else {
        cursorRaf = null;
      }
    }

    window.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (cursorDot) {
        cursorDot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;
      }
      if (!cursorRaf) {
        cursorRaf = requestAnimationFrame(renderCursor);
      }
    }, { passive: true });

    document.querySelectorAll('button, a, input, select, textarea, .envelope-3d, .evening-card').forEach((el) => {
      el.addEventListener('mouseenter', () => document.body.classList.add('cursor-hover'), { passive: true });
      el.addEventListener('mouseleave', () => document.body.classList.remove('cursor-hover'), { passive: true });
    });
  } else {
    // Hide cursor artifacts on mobile/touch devices to save compositor passes
    if (cursorRing) cursorRing.style.display = 'none';
    if (cursorDot) cursorDot.style.display = 'none';
  }

  /* ==========================================================================
     4. PRELOADER: "THE MET GALA ROYAL REVEAL" (SWIFT HAUTE COUTURE UNVEILING)
     ========================================================================== */
  const preloader = document.getElementById('preloader');
  const preloaderMedallion = document.getElementById('preloader-medallion');
  const filamentFill = document.getElementById('preloader-filament-fill');

  let preloaderDismissed = false;
  function dismissPreloader() {
    if (preloaderDismissed || !preloader || preloader.style.display === 'none') return;
    preloaderDismissed = true;
    gsap.to(preloader, {
      opacity: 0,
      duration: 0.35,
      ease: 'power2.inOut',
      onComplete: () => {
        preloader.style.display = 'none';
        Paparazzi.fire({ power: 0.9, hero: false });
      }
    });
  }

  // Tap anywhere to skip instantly
  if (preloader) {
    preloader.addEventListener('click', dismissPreloader);
    preloader.addEventListener('touchend', dismissPreloader, { passive: true });
  }

  // Swift, fluid ~0.9s unveil timeline
  const preloaderTL = gsap.timeline({
    onComplete: dismissPreloader
  });

  if (preloaderMedallion) {
    preloaderTL.fromTo(preloaderMedallion,
      { scale: 0.82, opacity: 0 },
      { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(1.4)' }
    );
  }

  if (filamentFill) {
    preloaderTL.to(filamentFill, {
      width: '100%',
      duration: 0.65,
      ease: 'power2.inOut'
    }, '-=0.15');
  }

  // Settle & hold briefly before smooth fadeout
  preloaderTL.to({}, { duration: 0.2 });

  /* ==========================================================================
     5. FLOATING GOLD DUST PARTICLES CANVAS (ENVELOPE STAGE ONLY)
     ========================================================================== */
  const dustCanvas = document.getElementById('gold-dust-canvas');
  let stopDustLoop = () => {};

  if (dustCanvas) {
    const dctx = dustCanvas.getContext('2d');
    let dw = (dustCanvas.width = window.innerWidth);
    let dh = (dustCanvas.height = window.innerHeight);
    let dustActive = true;
    let dustAnimId = null;

    const onDustResize = () => {
      if (!dustActive) return;
      dw = dustCanvas.width = window.innerWidth;
      dh = dustCanvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onDustResize, { passive: true });

    // Cull particle count on mobile devices to preserve frame rate
    const isMobileScreen = window.innerWidth < 768;
    const dustCount = isMobileScreen ? 14 : 28;

    const particles = Array.from({ length: dustCount }, () => ({
      x: Math.random() * dw,
      y: Math.random() * dh,
      r: Math.random() * 1.5 + 0.5,
      speedX: (Math.random() - 0.5) * 0.35,
      speedY: -Math.random() * 0.5 - 0.15,
      opacity: Math.random() * 0.5 + 0.2
    }));

    function loopDust() {
      if (!dustActive || document.hidden || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        dustAnimId = null;
        return;
      }
      dctx.clearRect(0, 0, dw, dh);
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;
        if (p.y < 0) p.y = dh;
        if (p.x < 0) p.x = dw;
        if (p.x > dw) p.x = 0;

        dctx.fillStyle = `rgba(223, 195, 138, ${p.opacity})`;
        dctx.beginPath();
        dctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        dctx.fill();
      });
      dustAnimId = requestAnimationFrame(loopDust);
    }
    loopDust();

    const onDustVisibility = () => {
      if (!document.hidden && dustActive && !dustAnimId) {
        loopDust();
      }
    };
    document.addEventListener('visibilitychange', onDustVisibility);

    stopDustLoop = () => {
      dustActive = false;
      if (dustAnimId) cancelAnimationFrame(dustAnimId);
      window.removeEventListener('resize', onDustResize);
      document.removeEventListener('visibilitychange', onDustVisibility);
      dctx.clearRect(0, 0, dw, dh);
    };
  }

  /* ==========================================================================
     6. ENVELOPE 3D REVEAL TIMELINE (AWARD-WINNING RED CARPET SEQUENCE)
     ========================================================================== */
  const envelopeStage = document.getElementById('envelope-stage');
  const envelope3D = document.getElementById('envelope-3d');
  const waxSeal = document.getElementById('wax-seal');
  const flapTop = document.getElementById('env-flap-top');
  const envRevealEmblem = document.getElementById('env-reveal-emblem');
  const invitationMain = document.getElementById('invitation-main');
  const skipEnvelopeBtn = document.getElementById('skip-envelope-btn');

  let isRevealed = false;

  function executeEnvelopeReveal() {
    if (isRevealed) return;
    isRevealed = true;

    // Single crisp camera shutter pop
    Paparazzi.fire({ power: 0.95, hero: false });

    const revealTL = gsap.timeline();

    // 0.25s: Seal crack & dissolve
    revealTL.to(waxSeal, {
      scale: 1.15,
      duration: 0.12,
      ease: 'power2.out'
    })
    .to(waxSeal, {
      scale: 0.7,
      opacity: 0,
      duration: 0.18,
      ease: 'power3.in',
      onComplete: () => {
        if (waxSeal) waxSeal.style.display = 'none';
      }
    });

    // 0.4s: Flap opens in true 3D perspective
    revealTL.to(flapTop, {
      rotateX: -180,
      duration: 0.45,
      ease: 'power2.inOut',
      onStart: () => {
        Paparazzi.fire({ power: 1.0, hero: false });
      }
    }, '-=0.08');

    // 0.35s: Summons card rises from pocket
    revealTL.to(envRevealEmblem, {
      y: -120,
      opacity: 1,
      duration: 0.35,
      ease: 'power3.out',
      onStart: () => {
        Paparazzi.burst(6, 1200);
      }
    }, '-=0.15');

    // Smooth transition: Envelope fades and main invitation manifests
    revealTL.to(envelopeStage, {
      opacity: 0,
      scale: 0.96,
      duration: 0.4,
      ease: 'power2.inOut',
      onComplete: () => {
        if (envelopeStage) envelopeStage.style.display = 'none';
        stopDustLoop();
      }
    }, '+=0.05');

    revealTL.to(invitationMain, {
      opacity: 1,
      duration: 0.45,
      ease: 'power2.out',
      onStart: () => {
        if (invitationMain) {
          invitationMain.classList.remove('invitation-paused');
          invitationMain.style.pointerEvents = 'auto';
          invitationMain.style.opacity = '1';
        }
        Paparazzi.ambient(true);
      }
    }, '-=0.25');
  }

  if (waxSeal) {
    waxSeal.addEventListener('click', executeEnvelopeReveal);
  }
  if (envelope3D) {
    envelope3D.addEventListener('click', executeEnvelopeReveal);
  }

  function skipToConclaveDirectly() {
    if (isRevealed) return;
    isRevealed = true;
    if (envelopeStage) envelopeStage.style.display = 'none';
    stopDustLoop();
    if (invitationMain) {
      invitationMain.classList.remove('invitation-paused');
      invitationMain.style.opacity = '1';
      invitationMain.style.pointerEvents = 'auto';
    }
    Paparazzi.fire({ power: 1.0, hero: true });
    Paparazzi.ambient(true);

    const rsvpTarget = document.getElementById('rsvp-section');
    if (rsvpTarget) {
      setTimeout(() => {
        rsvpTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => {
          const colInp = document.getElementById('college_name');
          if (colInp) colInp.focus();
        }, 450);
      }, 50);
    }
  }

  if (skipEnvelopeBtn) {
    skipEnvelopeBtn.addEventListener('click', skipToConclaveDirectly);
  }

  /* ==========================================================================
     7. 4-STEP COUTURE ACCREDITATION STEPPER & LIVE PLACE CARD REVIEW
     ========================================================================== */
  const rsvpForm = document.getElementById('rsvp-form');
  const collegeInput = document.getElementById('college_name');
  const clNameInput = document.getElementById('cl_name');
  const clPhoneInput = document.getElementById('cl_phone');
  const aclNameInput = document.getElementById('acl_name');
  const aclPhoneInput = document.getElementById('acl_phone');
  const clPhotoInput = document.getElementById('cl_photo');
  const aclPhotoInput = document.getElementById('acl_photo');
  const clPhotoDropzone = document.getElementById('cl-photo-dropzone');
  const aclPhotoDropzone = document.getElementById('acl-photo-dropzone');
  const honeypotInput = document.getElementById('institution_secret');

  const clDropzoneContent = document.getElementById('cl-dropzone-content');
  const clPreviewStrip = document.getElementById('cl-file-preview-strip');
  const clPreviewThumb = document.getElementById('cl-preview-thumb');
  const clThumbMeta = document.getElementById('cl-thumb-meta');
  const clRemoveThumb = document.getElementById('cl-remove-thumb');

  const aclDropzoneContent = document.getElementById('acl-dropzone-content');
  const aclPreviewStrip = document.getElementById('acl-file-preview-strip');
  const aclPreviewThumb = document.getElementById('acl-preview-thumb');
  const aclThumbMeta = document.getElementById('acl-thumb-meta');
  const aclRemoveThumb = document.getElementById('acl-remove-thumb');

  const stepPane1 = document.getElementById('step-pane-1');
  const stepPane2 = document.getElementById('step-pane-2');
  const stepPane3 = document.getElementById('step-pane-3');
  const stepPane4 = document.getElementById('step-pane-4');

  const stepNode1 = document.getElementById('step-node-1');
  const stepNode2 = document.getElementById('step-node-2');
  const stepNode3 = document.getElementById('step-node-3');
  const stepNode4 = document.getElementById('step-node-4');

  const btnToStep2 = document.getElementById('btn-to-step-2');
  const btnBackToStep1 = document.getElementById('btn-back-to-step-1');
  const btnToStep3 = document.getElementById('btn-to-step-3');
  const btnBackToStep2 = document.getElementById('btn-back-to-step-2');
  const btnToStep4 = document.getElementById('btn-to-step-4');
  const btnBackToStep3 = document.getElementById('btn-back-to-step-3');

  const pcPreviewCollege = document.getElementById('pc-preview-college');
  const pcPreviewCl = document.getElementById('pc-preview-cl');
  const pcPreviewClPhone = document.getElementById('pc-preview-cl-phone');
  const pcPreviewAcl = document.getElementById('pc-preview-acl');
  const pcPreviewAclPhone = document.getElementById('pc-preview-acl-phone');
  const pcEditCollege = document.getElementById('pc-edit-college');
  const pcEditCl = document.getElementById('pc-edit-cl');
  const pcEditAcl = document.getElementById('pc-edit-acl');

  let currentStepIndex = 1;

  function setError(fieldId, msg) {
    const errSpan = document.getElementById(`err-${fieldId}`);
    const input = document.getElementById(fieldId);
    if (errSpan) errSpan.textContent = msg;
    if (input) input.classList.add('input-error');
  }

  function clearError(fieldId) {
    const errSpan = document.getElementById(`err-${fieldId}`);
    const input = document.getElementById(fieldId);
    if (errSpan) errSpan.textContent = '';
    if (input) input.classList.remove('input-error');
  }

  function focusInvalidField(fieldId) {
    const input = document.getElementById(fieldId);
    if (input) {
      input.focus({ preventScroll: true });
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function showStep(stepIndex) {
    currentStepIndex = stepIndex;
    [stepPane1, stepPane2, stepPane3, stepPane4].forEach((pane, idx) => {
      if (pane) {
        const isTarget = idx + 1 === stepIndex;
        pane.style.display = isTarget ? 'block' : 'none';
        pane.classList.toggle('active', isTarget);
      }
    });
    [stepNode1, stepNode2, stepNode3, stepNode4].forEach((node, idx) => {
      if (node) {
        node.classList.remove('active', 'completed');
        if (idx + 1 === stepIndex) node.classList.add('active');
        else if (idx + 1 < stepIndex) node.classList.add('completed');
      }
    });

    const mobileBanner = document.getElementById('mobile-step-banner');
    const stepLabels = [
      'Step 1 of 4: College Name',
      'Step 2 of 4: Contingent Leader (CL)',
      'Step 3 of 4: Assistant Leader (ACL)',
      'Step 4 of 4: Review & Confirm Pass'
    ];
    if (mobileBanner && stepLabels[stepIndex - 1]) {
      mobileBanner.textContent = stepLabels[stepIndex - 1];
    }

    // Keep step header comfortably visible on smaller screens when transitioning steps
    const rsvpSection = document.getElementById('rsvp-section');
    if (rsvpSection) {
      const rect = rsvpSection.getBoundingClientRect();
      if (rect.top < -80) {
        rsvpSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  }

  // Allow clicking any previously completed step node to jump back effortlessly
  [stepNode1, stepNode2, stepNode3, stepNode4].forEach((node, idx) => {
    if (node) {
      node.addEventListener('click', () => {
        const targetStep = idx + 1;
        if (targetStep < currentStepIndex) {
          showStep(targetStep);
        }
      });
    }
  });

  // Live Place Card Synchronization
  function updatePlaceCard() {
    if (pcPreviewCollege && collegeInput) {
      pcPreviewCollege.textContent = collegeInput.value.trim() || "Collegiate Delegation";
    }
    if (pcPreviewCl && clNameInput) {
      pcPreviewCl.textContent = clNameInput.value.trim() || "Chief Delegate (CL)";
    }
    if (pcPreviewClPhone && clPhoneInput) {
      pcPreviewClPhone.textContent = clPhoneInput.value ? `+91 ${clPhoneInput.value.trim()}` : "+91 —";
    }
    if (pcPreviewAcl && aclNameInput) {
      pcPreviewAcl.textContent = aclNameInput.value.trim() || "Associate Delegate (ACL)";
    }
    if (pcPreviewAclPhone && aclPhoneInput) {
      pcPreviewAclPhone.textContent = aclPhoneInput.value ? `+91 ${aclPhoneInput.value.trim()}` : "+91 —";
    }
  }

  const DRAFT_KEY = 'samanvay_rsvp_draft';
  function saveDraft() {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({
        college: collegeInput ? collegeInput.value : '',
        clName: clNameInput ? clNameInput.value : '',
        clPhone: clPhoneInput ? clPhoneInput.value : '',
        aclName: aclNameInput ? aclNameInput.value : '',
        aclPhone: aclPhoneInput ? aclPhoneInput.value : ''
      }));
    } catch (_) {}
  }

  function restoreDraft() {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (collegeInput && d.college) collegeInput.value = d.college;
      if (clNameInput && d.clName) clNameInput.value = d.clName;
      if (clPhoneInput && d.clPhone) clPhoneInput.value = d.clPhone;
      if (aclNameInput && d.aclName) aclNameInput.value = d.aclName;
      if (aclPhoneInput && d.aclPhone) aclPhoneInput.value = d.aclPhone;
      updatePlaceCard();
    } catch (_) {}
  }

  [collegeInput, clNameInput, clPhoneInput, aclNameInput, aclPhoneInput].forEach(inp => {
    if (inp) {
      inp.addEventListener('input', () => {
        updatePlaceCard();
        saveDraft();
      });
    }
  });

  // Clear errors dynamically on typing
  [collegeInput, clNameInput, aclNameInput].forEach(inp => {
    if (inp) inp.addEventListener('input', () => clearError(inp.id));
  });

  // Auto-clean phone numbers & clear errors on typing/pasting (+91 or leading 0 handled smoothly)
  [clPhoneInput, aclPhoneInput].forEach(inp => {
    if (inp) {
      inp.addEventListener('input', () => {
        let val = inp.value.replace(/\D/g, '');
        if (val.startsWith('91') && val.length >= 12) {
          val = val.slice(2);
        } else if (val.startsWith('0') && val.length >= 11) {
          val = val.slice(1);
        }
        if (val.length > 10) val = val.slice(0, 10);
        inp.value = val;
        clearError(inp.id);
        updatePlaceCard();
        saveDraft();
      });
    }
  });
  restoreDraft();

  // Setup Photo Dropzones with Instant Thumbnail Previews & Strict 5MB Validation
  function setupPhotoDropzone(input, dropzone, content, previewStrip, previewThumb, meta, removeBtn, errId) {
    if (!input || !dropzone) return;

    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (file) {
        // 1. Strict 5 MB Size Limit (matching backend decoded limit)
        if (file.size > 5 * 1024 * 1024) {
          const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
          setError(errId, `File "${file.name}" is ${sizeMb} MB, which exceeds the strict 5 MB limit.`);
          input.value = '';
          if (content) content.style.display = 'flex';
          if (previewStrip) previewStrip.style.display = 'none';
          dropzone.classList.remove('has-file');
          return;
        }

        // 2. Format Validation (MIME & extension check)
        const allowedMime = ['image/jpeg', 'image/png', 'image/webp'];
        const allowedExt = ['.jpg', '.jpeg', '.png', '.webp'];
        const mime = (file.type || '').toLowerCase();
        const ext = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

        if (!allowedMime.includes(mime) && !allowedExt.includes(ext)) {
          setError(errId, `Unsupported format "${file.name}". Please upload a JPG, PNG, or WebP image.`);
          input.value = '';
          if (content) content.style.display = 'flex';
          if (previewStrip) previewStrip.style.display = 'none';
          dropzone.classList.remove('has-file');
          return;
        }

        clearError(errId);
        if (meta) meta.textContent = `${file.name} (${(file.size / 1024).toFixed(0)} KB)`;

        if (previewThumb) {
          const reader = new FileReader();
          reader.onload = (e) => {
            const dataUrl = e.target && e.target.result;
            // Verify image renders and is not corrupted
            const testImg = new Image();
            testImg.onload = () => {
              previewThumb.src = dataUrl;
            };
            testImg.onerror = () => {
              setError(errId, `File "${file.name}" is corrupted and cannot be displayed as an image.`);
              input.value = '';
              if (content) content.style.display = 'flex';
              if (previewStrip) previewStrip.style.display = 'none';
              dropzone.classList.remove('has-file');
            };
            testImg.src = dataUrl;
          };
          reader.onerror = () => {
            setError(errId, `Could not read file "${file.name}". Please select another image.`);
            input.value = '';
            if (content) content.style.display = 'flex';
            if (previewStrip) previewStrip.style.display = 'none';
            dropzone.classList.remove('has-file');
          };
          reader.readAsDataURL(file);
        }
        if (content) content.style.display = 'none';
        if (previewStrip) previewStrip.style.display = 'flex';
        dropzone.classList.add('has-file');
      } else {
        if (content) content.style.display = 'flex';
        if (previewStrip) previewStrip.style.display = 'none';
        dropzone.classList.remove('has-file');
      }
    });

    if (removeBtn) {
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        input.value = '';
        if (previewThumb) previewThumb.src = '';
        if (content) content.style.display = 'flex';
        if (previewStrip) previewStrip.style.display = 'none';
        dropzone.classList.remove('has-file');
        clearError(errId);
      });
    }

    // Native drag-and-drop highlight and file drop support
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('drag-over');
    });
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      const droppedFiles = e.dataTransfer && e.dataTransfer.files;
      if (droppedFiles && droppedFiles.length > 0) {
        const dt = new DataTransfer();
        dt.items.add(droppedFiles[0]);
        input.files = dt.files;
        input.dispatchEvent(new Event('change'));
      }
    });
  }

  setupPhotoDropzone(clPhotoInput, clPhotoDropzone, clDropzoneContent, clPreviewStrip, clPreviewThumb, clThumbMeta, clRemoveThumb, 'cl_photo');
  setupPhotoDropzone(aclPhotoInput, aclPhotoDropzone, aclDropzoneContent, aclPreviewStrip, aclPreviewThumb, aclThumbMeta, aclRemoveThumb, 'acl_photo');

  // Step 1 Validation -> Next
  if (btnToStep2) {
    btnToStep2.addEventListener('click', () => {
      const val = collegeInput ? collegeInput.value.trim() : '';
      if (!val || val.length < 3) {
        setError('college_name', 'Please select or enter your institution name (minimum 3 letters).');
        focusInvalidField('college_name');
        return;
      }
      clearError('college_name');
      showStep(2);
      if (clNameInput) clNameInput.focus();
    });
  }

  if (btnBackToStep1) {
    btnBackToStep1.addEventListener('click', () => showStep(1));
  }

  // Step 2 Validation -> Next
  if (btnToStep3) {
    btnToStep3.addEventListener('click', () => {
      let firstInvalid = null;
      const clName = clNameInput ? clNameInput.value.trim() : '';
      const clPhone = clPhoneInput ? clPhoneInput.value.replace(/\D/g, '') : '';

      if (!clName || clName.length < 2) {
        setError('cl_name', 'Please enter Contingent Leader’s full name.');
        firstInvalid = firstInvalid || 'cl_name';
      } else {
        clearError('cl_name');
      }

      if (!clPhone || !/^[6-9]\d{9}$/.test(clPhone)) {
        setError('cl_phone', 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.');
        firstInvalid = firstInvalid || 'cl_phone';
      } else {
        clearError('cl_phone');
      }

      if (!firstInvalid) {
        showStep(3);
        if (aclNameInput) aclNameInput.focus();
      } else {
        focusInvalidField(firstInvalid);
      }
    });
  }

  if (btnBackToStep2) {
    btnBackToStep2.addEventListener('click', () => showStep(2));
  }

  // Step 3 Validation -> Review
  if (btnToStep4) {
    btnToStep4.addEventListener('click', () => {
      let firstInvalid = null;
      const aclName = aclNameInput ? aclNameInput.value.trim() : '';
      const aclPhone = aclPhoneInput ? aclPhoneInput.value.replace(/\D/g, '') : '';
      const clPhone = clPhoneInput ? clPhoneInput.value.replace(/\D/g, '') : '';

      if (!aclName || aclName.length < 2) {
        setError('acl_name', 'Please enter Assistant Contingent Leader’s full name.');
        firstInvalid = firstInvalid || 'acl_name';
      } else {
        clearError('acl_name');
      }

      if (!aclPhone || !/^[6-9]\d{9}$/.test(aclPhone)) {
        setError('acl_phone', 'Enter a valid 10-digit mobile number.');
        firstInvalid = firstInvalid || 'acl_phone';
      } else if (aclPhone === clPhone) {
        setError('acl_phone', 'CL and ACL contact numbers must be distinct for accreditation.');
        firstInvalid = firstInvalid || 'acl_phone';
      } else {
        clearError('acl_phone');
      }

      if (!firstInvalid) {
        updatePlaceCard();
        showStep(4);
        Paparazzi.fire({ power: 1.3, hero: true });
      } else {
        focusInvalidField(firstInvalid);
      }
    });
  }

  if (btnBackToStep3) {
    btnBackToStep3.addEventListener('click', () => showStep(3));
  }

  // Keyboard Enter-Key Progression for Effortless Flow
  if (collegeInput) {
    collegeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        btnToStep2?.click();
      }
    });
  }
  if (clNameInput) {
    clNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clPhoneInput?.focus();
      }
    });
  }
  if (clPhoneInput) {
    clPhoneInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        btnToStep3?.click();
      }
    });
  }
  if (aclNameInput) {
    aclNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        aclPhoneInput?.focus();
      }
    });
  }
  if (aclPhoneInput) {
    aclPhoneInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        btnToStep4?.click();
      }
    });
  }

  // Quick Edit college & delegates on Place Card
  if (pcEditCollege) {
    pcEditCollege.addEventListener('click', () => {
      showStep(1);
      setTimeout(() => collegeInput?.focus(), 150);
    });
  }
  if (pcEditCl) {
    pcEditCl.addEventListener('click', () => {
      showStep(2);
      setTimeout(() => clNameInput?.focus(), 150);
    });
  }
  if (pcEditAcl) {
    pcEditAcl.addEventListener('click', () => {
      showStep(3);
      setTimeout(() => aclNameInput?.focus(), 150);
    });
  }

  // Smooth scroll handler for all registration CTA links
  document.querySelectorAll('a[href="#rsvp-section"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      e.preventDefault();
      const target = document.getElementById('rsvp-section');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => collegeInput?.focus(), 500);
      }
    });
  });

  // Floating Register Pill Visibility Observer
  const floatingPill = document.getElementById('floating-register-pill');
  const heroCard = document.querySelector('.section-hero-card');
  const rsvpSection = document.getElementById('rsvp-section');

  if (floatingPill && heroCard && rsvpSection && 'IntersectionObserver' in window) {
    let heroInView = true;
    let rsvpInView = false;

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.target === heroCard) heroInView = entry.isIntersecting;
        if (entry.target === rsvpSection) rsvpInView = entry.isIntersecting;
      });

      if (!heroInView && !rsvpInView && isRevealed) {
        floatingPill.classList.add('visible');
      } else {
        floatingPill.classList.remove('visible');
      }
    }, { threshold: 0.1 });

    observer.observe(heroCard);
    observer.observe(rsvpSection);
  }

  /* ==========================================================================
     7. PRODUCTION REGISTRATION STATE MACHINE & 3D TICKET ACCREDITATION
     ========================================================================== */
  const RegistrationState = Object.freeze({
    IDLE: 'IDLE',
    VALIDATING: 'VALIDATING',
    SUBMITTING: 'SUBMITTING',
    VERIFYING: 'VERIFYING',
    CONFIRMED: 'CONFIRMED',
    FAILED: 'FAILED',
    RETRYABLE: 'RETRYABLE'
  });

  let currentRegistrationState = RegistrationState.IDLE;
  let activeIdempotencyKey = null;
  let confirmedRegistration = null;

  const rsvpFlipper = document.getElementById('rsvp-card-flipper');
  const submitBtn = document.getElementById('submit-rsvp-btn');
  const globalError = document.getElementById('form-global-error');

  const ticketRefId = document.getElementById('ticket-ref-id');
  const ticketCollegeDisplay = document.getElementById('ticket-college-display');
  const ticketClDisplay = document.getElementById('ticket-cl-display');
  const ticketClPhoneDisplay = document.getElementById('ticket-cl-phone-display');
  const ticketAclDisplay = document.getElementById('ticket-acl-display');
  const ticketAclPhoneDisplay = document.getElementById('ticket-acl-phone-display');

  const downloadPngBtn = document.getElementById('download-pass-png-btn');
  const downloadIcsBtn = document.getElementById('download-ics-btn');
  const shareWhatsAppBtn = document.getElementById('share-whatsapp-btn');

  // Controls activation of Pass Actions: only allowed when registration is CONFIRMED
  const enableTicketActions = (enabled) => {
    if (downloadPngBtn) downloadPngBtn.disabled = !enabled;
    if (downloadIcsBtn) downloadIcsBtn.disabled = !enabled;
    if (shareWhatsAppBtn) shareWhatsAppBtn.disabled = !enabled;
  };

  // Populates Golden VIP Ticket strictly from authoritative backend data
  const renderTicket = (data) => {
    if (!data || !data.refId) return;
    if (ticketRefId) ticketRefId.textContent = data.refId;
    if (ticketCollegeDisplay) ticketCollegeDisplay.textContent = data.college || '';
    if (ticketClDisplay) ticketClDisplay.textContent = data.clName || '';
    if (ticketClPhoneDisplay) ticketClPhoneDisplay.textContent = data.clPhone ? `+91 ${data.clPhone}` : '';
    if (ticketAclDisplay) ticketAclDisplay.textContent = data.aclName || '';
    if (ticketAclPhoneDisplay) ticketAclPhoneDisplay.textContent = data.aclPhone ? `+91 ${data.aclPhone}` : '';
  };

  // Restores confirmed delegation strictly from sessionStorage if verified
  const restoreStoredRegistration = () => {
    try {
      const stored = sessionStorage.getItem('samanvay_confirmed_registration');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed && parsed.status === 'CONFIRMED' && parsed.refId && /^METGALA-VIP-CL-(199|2\d\d)$/.test(parsed.refId)) {
          confirmedRegistration = parsed;
          currentRegistrationState = RegistrationState.CONFIRMED;
          renderTicket(parsed);
          enableTicketActions(true);
          if (rsvpFlipper) rsvpFlipper.classList.add('flipped');
        }
      }
    } catch (_) {}
  };
  restoreStoredRegistration();

  // Retrieves verified delegation data ONLY: never falls back to DOM or fabricated data
  const getActiveDelegationData = () => {
    if (confirmedRegistration && confirmedRegistration.refId) {
      return confirmedRegistration;
    }
    return null;
  };

  if (rsvpForm) {
    rsvpForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Prevent simultaneous submissions if already in-flight
      if (currentRegistrationState === RegistrationState.SUBMITTING || currentRegistrationState === RegistrationState.VERIFYING) {
        return;
      }

      // 1. VALIDATING PHASE
      currentRegistrationState = RegistrationState.VALIDATING;

      if (globalError) {
        globalError.style.display = 'none';
        globalError.textContent = '';
      }

      const college = collegeInput ? collegeInput.value.trim() : '';
      const clName = clNameInput ? clNameInput.value.trim() : '';
      const clPhone = clPhoneInput ? clPhoneInput.value.trim() : '';
      const aclName = aclNameInput ? aclNameInput.value.trim() : '';
      const aclPhone = aclPhoneInput ? aclPhoneInput.value.trim() : '';
      const clPhotoFile = clPhotoInput && clPhotoInput.files && clPhotoInput.files[0] ? clPhotoInput.files[0] : null;
      const aclPhotoFile = aclPhotoInput && aclPhotoInput.files && aclPhotoInput.files[0] ? aclPhotoInput.files[0] : null;
      const institutionSecret = honeypotInput ? honeypotInput.value : '';

      // Validate required fields before initiating network dispatch
      let valid = true;
      if (!college || college.length < 3) {
        setError('college_name', 'Please enter a valid institution / college name (minimum 3 characters).');
        valid = false;
      }
      if (!clName || clName.length < 2) {
        setError('cl_name', 'Please enter Contingent Leader’s full name.');
        valid = false;
      }
      const cleanClPhone = clPhone.replace(/\D/g, '').slice(-10);
      if (!cleanClPhone || !/^[6-9]\d{9}$/.test(cleanClPhone)) {
        setError('cl_phone', 'Please enter a valid 10-digit Indian mobile number (starts with 6, 7, 8, or 9).');
        valid = false;
      }
      if (!aclName || aclName.length < 2) {
        setError('acl_name', 'Please enter Assistant Contingent Leader’s full name.');
        valid = false;
      }
      const cleanAclPhone = aclPhone.replace(/\D/g, '').slice(-10);
      if (!cleanAclPhone || !/^[6-9]\d{9}$/.test(cleanAclPhone)) {
        setError('acl_phone', 'Please enter a valid 10-digit Indian mobile number (starts with 6, 7, 8, or 9).');
        valid = false;
      }
      if (cleanClPhone && cleanAclPhone && cleanClPhone === cleanAclPhone) {
        setError('acl_phone', 'Contingent Leader and Assistant Leader numbers must be distinct.');
        valid = false;
      }

      if (!valid) {
        currentRegistrationState = RegistrationState.IDLE;
        return;
      }

      // Maintain active idempotency key for safe retries, or create a new one on fresh attempts
      if (!activeIdempotencyKey) {
        // Will be generated inside submitDelegation or assigned here
        activeIdempotencyKey = `METGALA-IDEM-${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
      }

      // 2. SUBMITTING PHASE
      currentRegistrationState = RegistrationState.SUBMITTING;
      const loadingTimers = [];
      const btnTextEl = submitBtn ? submitBtn.querySelector('.btn-text') : null;
      const originalBtnText = btnTextEl ? (btnTextEl.dataset.original || btnTextEl.textContent) : 'Confirm Accreditation & Issue VIP Passes';

      if (submitBtn) {
        submitBtn.classList.add('loading');
        submitBtn.disabled = true;
        if (btnTextEl) {
          btnTextEl.dataset.original = originalBtnText;
          btnTextEl.textContent = 'Registering Your College...';
        }
      }
      if (btnBackToStep3) {
        btnBackToStep3.disabled = true;
      }

      // Progressive reassurance feedback
      if (btnTextEl) {
        loadingTimers.push(setTimeout(() => {
          if (currentRegistrationState === RegistrationState.SUBMITTING && submitBtn && submitBtn.classList.contains('loading')) {
            btnTextEl.textContent = 'Allocating VIP Accreditation...';
          }
        }, 1500));
        loadingTimers.push(setTimeout(() => {
          if (currentRegistrationState === RegistrationState.SUBMITTING && submitBtn && submitBtn.classList.contains('loading')) {
            btnTextEl.textContent = 'Confirming Conclave Secretariat Record...';
          }
        }, 4000));
      }

      try {
        const result = await submitDelegation({
          college,
          clName,
          clPhone: cleanClPhone,
          aclName,
          aclPhone: cleanAclPhone,
          clPhotoFile,
          aclPhotoFile,
          idempotencyKey: activeIdempotencyKey,
          institutionSecret
        });

        loadingTimers.forEach(t => clearTimeout(t));

        // 3. VERIFYING PHASE
        currentRegistrationState = RegistrationState.VERIFYING;

        // A. Handle Conclave Capacity Exhaustion
        if (result.status === 'exhausted') {
          currentRegistrationState = RegistrationState.FAILED;
          if (submitBtn) {
            submitBtn.classList.remove('loading');
            submitBtn.disabled = false;
            if (btnTextEl) btnTextEl.textContent = originalBtnText;
          }
          if (btnBackToStep3) btnBackToStep3.disabled = false;

          if (globalError) {
            globalError.className = 'form-global-error warning font-quicksand';
            globalError.innerHTML = `<strong>✦ Conclave Capacity Reached:</strong> ${result.message || 'All 101 VIP Credential allocations (IDs 199-299) have been granted.'}<br><p style="margin-top:0.6rem;font-size:0.8rem;color:#E6DCB8;">For delegation inquiries or observer accreditations, please contact the festival secretariat at <strong>samanvay@tspdc.in</strong> or <strong>+91 93215 21258</strong>.</p>`;
            globalError.style.display = 'block';
            globalError.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
          return;
        }

        // B. Handle Duplicate Registration Gracefully
        if (result.status === 'duplicate') {
          currentRegistrationState = RegistrationState.FAILED;
          if (submitBtn) {
            submitBtn.classList.remove('loading');
            submitBtn.disabled = false;
            if (btnTextEl) btnTextEl.textContent = originalBtnText;
          }
          if (btnBackToStep3) btnBackToStep3.disabled = false;

          if (globalError) {
            globalError.className = 'form-global-error warning font-quicksand';
            globalError.innerHTML = `<strong>✦ Delegation Already Accredited:</strong> ${result.message}<br><button type="button" id="btn-view-existing-ticket" class="font-quicksand" style="margin-top:0.8rem;padding:0.45rem 1.2rem;border-radius:4px;background:#C9A24B;color:#150A10;font-weight:700;font-size:0.82rem;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:0.4rem;">✦ View Issued VIP Pass &amp; Credentials →</button>`;
            globalError.style.display = 'block';
            globalError.scrollIntoView({ behavior: 'smooth', block: 'center' });

            const viewBtn = document.getElementById('btn-view-existing-ticket');
            if (viewBtn) {
              viewBtn.addEventListener('click', () => {
                const confirmedRef = result.refId;
                confirmedRegistration = {
                  status: 'CONFIRMED',
                  refId: confirmedRef,
                  college,
                  clName,
                  clPhone: cleanClPhone,
                  aclName,
                  aclPhone: cleanAclPhone,
                  timestamp: new Date().toISOString()
                };
                try {
                  sessionStorage.setItem('samanvay_confirmed_registration', JSON.stringify(confirmedRegistration));
                } catch (_) {}

                renderTicket(confirmedRegistration);
                enableTicketActions(true);

                if (rsvpFlipper) {
                  rsvpFlipper.classList.add('flipped');
                  const rsvpSection = document.getElementById('rsvp-section');
                  if (rsvpSection) rsvpSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
              });
            }
          }
          return;
        }

        // C. Verify Authoritative Success & ID Format
        if (result.status !== 'success' || !result.refId) {
          throw new Error(result.message || 'Server did not return a verified accreditation reference.');
        }

        // 4. CONFIRMED PHASE
        currentRegistrationState = RegistrationState.CONFIRMED;

        confirmedRegistration = {
          status: 'CONFIRMED',
          refId: result.refId,
          college: result.college || college,
          clName: result.clName || clName,
          clPhone: result.clPhone || cleanClPhone,
          aclName: result.aclName || aclName,
          aclPhone: result.aclPhone || cleanAclPhone,
          timestamp: result.timestamp || new Date().toISOString()
        };

        try {
          sessionStorage.setItem('samanvay_confirmed_registration', JSON.stringify(confirmedRegistration));
        } catch (_) {}

        // Clear active idempotency key since submission succeeded
        activeIdempotencyKey = null;

        // Render ticket strictly with backend-assigned refId
        renderTicket(confirmedRegistration);
        enableTicketActions(true);

        if (submitBtn) {
          submitBtn.classList.remove('loading');
          submitBtn.disabled = true;
          if (btnTextEl) btnTextEl.textContent = 'Accreditation Confirmed ✓';
        }

        // Flip 3D Card
        if (rsvpFlipper) {
          rsvpFlipper.classList.add('flipped');
          const rsvpSection = document.getElementById('rsvp-section');
          if (rsvpSection) {
            rsvpSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }

        // Confetti & Hero Paparazzi Barrage
        if (typeof confetti === 'function') {
          confetti({
            particleCount: 85,
            spread: 70,
            origin: { y: 0.65 },
            colors: ['#C9A24B', '#DFC38A', '#5A0F1A', '#FFF3DC']
          });
        }
        Paparazzi.burst(18, 2800);

        // Reset form inputs & draft safely
        try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) {}
        rsvpForm.reset();
        if (clPhotoDropzone) clPhotoDropzone.classList.remove('has-file');
        if (aclPhotoDropzone) aclPhotoDropzone.classList.remove('has-file');
        if (clPreviewStrip) clPreviewStrip.style.display = 'none';
        if (clDropzoneContent) clDropzoneContent.style.display = 'flex';
        if (aclPreviewStrip) aclPreviewStrip.style.display = 'none';
        if (aclDropzoneContent) aclDropzoneContent.style.display = 'flex';

      } catch (err) {
        loadingTimers.forEach(t => clearTimeout(t));

        if (submitBtn) {
          submitBtn.classList.remove('loading');
        }
        if (btnBackToStep3) {
          btnBackToStep3.disabled = false;
        }

        // Determine if error is retryable (network timeout, connection drop, server busy)
        const isRetryable = err.isRetryable ||
          (err.message && (
            err.message.includes('timed out') ||
            err.message.includes('Network') ||
            err.message.includes('busy') ||
            err.message.includes('retry') ||
            err.message.includes('concurrent')
          ));

        if (isRetryable) {
          currentRegistrationState = RegistrationState.RETRYABLE;
          if (submitBtn) {
            submitBtn.disabled = false;
            if (btnTextEl) btnTextEl.textContent = '✦ Retry Accreditation Submission';
          }
          if (globalError) {
            globalError.className = 'form-global-error warning font-quicksand';
            globalError.innerHTML = `<strong>✦ Network Timeout / Uncertainty:</strong> ${err.message}<br><span style="margin-top:0.4rem;display:inline-block;color:#E6DCB8;font-size:0.8rem;">Your details have been preserved. Click <strong>"Retry Accreditation Submission"</strong> below to securely verify or complete your registration using your existing request key.</span>`;
            globalError.style.display = 'block';
            globalError.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        } else {
          currentRegistrationState = RegistrationState.FAILED;
          activeIdempotencyKey = null; // Reset on fatal validation errors
          if (submitBtn) {
            submitBtn.disabled = false;
            if (btnTextEl) btnTextEl.textContent = originalBtnText;
          }
          if (globalError) {
            globalError.className = 'form-global-error font-quicksand';
            globalError.textContent = `Accreditation could not be submitted: ${err.message}. Please review your details and retry.`;
            globalError.style.display = 'block';
            globalError.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }
      }
    });
  }

  /* ==========================================================================
     8. PASS ACTIONS: DOWNLOAD PNG, ADD TO CALENDAR, WHATSAPP SHARE
     Strictly rendered from verified backend data only.
     ========================================================================== */

  // Canvas High-Res VIP Pass Generator (1600x900 Senior Editorial Couture Edition)
  if (downloadPngBtn) {
    downloadPngBtn.addEventListener('click', async () => {
      const data = getActiveDelegationData();
      if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) {
        alert('VIP Pass can only be generated after accreditation is confirmed by the secretariat.');
        return;
      }

      const btnSpan = downloadPngBtn.querySelector('span');
      const originalText = btnSpan ? btnSpan.textContent : 'Download VIP Pass (PNG)';

      if (btnSpan) btnSpan.textContent = 'Crafting VIP Pass...';
      downloadPngBtn.disabled = true;

      try {
        // Ensure Google Fonts (Cormorant Garamond, Cinzel, Montserrat) are loaded before drawing
        if (document.fonts && document.fonts.ready) {
          await Promise.race([
            document.fonts.ready,
            new Promise((r) => setTimeout(r, 1500))
          ]);
        }

        const W = 1600;
        const H = 900;
        const offscreen = document.createElement('canvas');
        offscreen.width = W;
        offscreen.height = H;
        const octx = offscreen.getContext('2d');
        if (!octx) throw new Error('Canvas 2D context not available');

        // Helper: rounded rectangle path
        const roundRect = (x, y, w, h, r) => {
          octx.beginPath();
          octx.moveTo(x + r, y);
          octx.lineTo(x + w - r, y);
          octx.quadraticCurveTo(x + w, y, x + w, y + r);
          octx.lineTo(x + w, y + h - r);
          octx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
          octx.lineTo(x + r, y + h);
          octx.quadraticCurveTo(x, y + h, x, y + h - r);
          octx.lineTo(x, y + r);
          octx.quadraticCurveTo(x, y, x + r, y);
          octx.closePath();
        };

        // Helper: fit text within maxWidth by scaling font size down gracefully
        const drawFittedText = (text, x, y, maxWidth, baseSize, minSize, fontTemplate, color) => {
          let size = baseSize;
          octx.fillStyle = color;
          while (size > minSize) {
            octx.font = fontTemplate.replace('{size}', String(size));
            if (octx.measureText(text).width <= maxWidth) break;
            size -= 2;
          }
          octx.font = fontTemplate.replace('{size}', String(size));
          octx.fillText(text, x, y);
        };

        // 1. Rich Obsidian & Bordeaux Velvet Background
        const bgGrad = octx.createRadialGradient(W / 2, H * 0.38, 40, W / 2, H / 2, 920);
        bgGrad.addColorStop(0, '#2B101E');
        bgGrad.addColorStop(0.45, '#130911');
        bgGrad.addColorStop(1, '#060406');
        octx.fillStyle = bgGrad;
        octx.fillRect(0, 0, W, H);

        // Subtle warm golden spotlight halo behind center typography
        const haloGrad = octx.createRadialGradient(W / 2, 230, 10, W / 2, 230, 460);
        haloGrad.addColorStop(0, 'rgba(201, 162, 75, 0.14)');
        haloGrad.addColorStop(0.6, 'rgba(201, 162, 75, 0.04)');
        haloGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        octx.fillStyle = haloGrad;
        octx.fillRect(0, 0, W, H);

        // Subtle Art-Deco diagonal gold guilloche lattice
        octx.save();
        octx.strokeStyle = 'rgba(201, 162, 75, 0.032)';
        octx.lineWidth = 1;
        for (let i = -H; i < W + H; i += 44) {
          octx.beginPath();
          octx.moveTo(i, 0);
          octx.lineTo(i + H * 0.6, H);
          octx.stroke();
        }
        octx.restore();

        // 2. Outer & Inner Couture Double Borders + Corner Brackets
        octx.strokeStyle = 'rgba(201, 162, 75, 0.78)';
        octx.lineWidth = 2;
        octx.strokeRect(32, 32, W - 64, H - 64);

        octx.strokeStyle = 'rgba(255, 243, 220, 0.24)';
        octx.lineWidth = 1;
        octx.strokeRect(46, 46, W - 92, H - 92);

        // Four ornate 24K gold L-corner accents
        octx.strokeStyle = '#FFE6A3';
        octx.lineWidth = 3;
        const cLen = 28;
        const corners = [
          [32, 32, 1, 1],
          [W - 32, 32, -1, 1],
          [32, H - 32, 1, -1],
          [W - 32, H - 32, -1, -1]
        ];
        corners.forEach(([cx, cy, dx, dy]) => {
          octx.beginPath();
          octx.moveTo(cx, cy + dy * cLen);
          octx.lineTo(cx, cy);
          octx.lineTo(cx + dx * cLen, cy);
          octx.stroke();
        });

        // Helper to safely load or reuse DOM image assets
        const getDrawableImage = (selector, fallbackSrc) => {
          return new Promise((resolve) => {
            const el = document.querySelector(selector);
            if (el && el.complete && el.naturalWidth > 0) {
              resolve(el);
              return;
            }
            const src = (el && (el.currentSrc || el.src)) || fallbackSrc;
            if (!src) {
              resolve(null);
              return;
            }
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => resolve(el && el.naturalWidth > 0 ? el : null);
            img.src = src;
          });
        };

        const [tshseImg, tspdcImg] = await Promise.all([
          getDrawableImage('.tshse-logo-img', 'assets/TSHSE_logo_transparent.png'),
          getDrawableImage('.tspdc-crest-img', 'assets/TSPDC_logo_transparent.png')
        ]);

        // Helper: draw image preserving authentic aspect ratio with soft legibility aura
        const drawLogoProportional = (img, boxX, boxY, maxW, maxH, alignRight = false) => {
          if (!img || !img.naturalWidth || !img.naturalHeight) return;
          const ratio = img.naturalWidth / img.naturalHeight;
          let drawH = maxH;
          let drawW = drawH * ratio;
          if (drawW > maxW) {
            drawW = maxW;
            drawH = drawW / ratio;
          }
          const drawX = alignRight ? boxX + (maxW - drawW) : boxX;
          const drawY = boxY + (maxH - drawH) / 2;
          const cx = drawX + drawW / 2;
          const cy = drawY + drawH / 2;

          // Subtle soft ivory radial backlight so authentic blue wordmarks stay legible on obsidian
          const glow = octx.createRadialGradient(cx, cy, 8, cx, cy, drawW * 0.62);
          glow.addColorStop(0, 'rgba(255, 248, 236, 0.14)');
          glow.addColorStop(0.65, 'rgba(255, 248, 236, 0.04)');
          glow.addColorStop(1, 'rgba(255, 248, 236, 0)');
          octx.fillStyle = glow;
          octx.fillRect(drawX - 24, drawY - 16, drawW + 48, drawH + 32);

          octx.save();
          octx.shadowColor = 'rgba(255, 255, 255, 0.38)';
          octx.shadowBlur = 10;
          octx.drawImage(img, drawX, drawY, drawW, drawH);
          octx.restore();
        };

        // 3. Top Institutional Logos (Left: TSHSE, Right: TSPDC)
        drawLogoProportional(tshseImg, 84, 66, 290, 78, false);
        drawLogoProportional(tspdcImg, W - 84 - 290, 66, 290, 70, true);

        // 4. Center Hero Typography (Metallic Gold Gradient)
        octx.textAlign = 'center';
        octx.fillStyle = '#DFC38A';
        octx.font = '700 13px "Montserrat", sans-serif';
        octx.fillText('O F F I C I A L   V I P   A C C R E D I T A T I O N', W / 2, 108);

        const titleGrad = octx.createLinearGradient(0, 175, 0, 240);
        titleGrad.addColorStop(0, '#FFFFFF');
        titleGrad.addColorStop(0.45, '#FFF2D1');
        titleGrad.addColorStop(0.8, '#DFC38A');
        titleGrad.addColorStop(1, '#B38832');
        octx.fillStyle = titleGrad;
        octx.font = '700 62px "Cormorant Garamond", Georgia, serif';
        octx.fillText('SAMANVAY 2026–2027', W / 2, 224);

        octx.fillStyle = '#E8DCC4';
        octx.font = '600 16px "Montserrat", sans-serif';
        octx.fillText("T H E   M E T   G A L A   •   C L   M E E T", W / 2, 260);

        // Credential Reference Pill Badge
        roundRect(W / 2 - 210, 286, 420, 40, 20);
        octx.fillStyle = 'rgba(10, 6, 9, 0.88)';
        octx.fill();
        octx.strokeStyle = 'rgba(201, 162, 75, 0.72)';
        octx.lineWidth = 1.5;
        octx.stroke();

        octx.fillStyle = '#FFF3DC';
        octx.font = '700 16px "Cinzel", "Cormorant Garamond", serif';
        octx.fillText(`CREDENTIAL REF  •  ${data.refId}`, W / 2, 312);

        // 5. Accredited Institution Showcase
        octx.fillStyle = 'rgba(223, 195, 138, 0.78)';
        octx.font = '700 11px "Montserrat", sans-serif';
        octx.fillText('A C C R E D I T E D   D E L E G A T I O N', W / 2, 376);

        drawFittedText(
          data.college,
          W / 2,
          422,
          1280,
          42,
          24,
          '700 {size}px "Cormorant Garamond", Georgia, serif',
          '#FFFFFF'
        );

        // Delicate tapered gold divider below institution name
        const lineGrad = octx.createLinearGradient(320, 0, W - 320, 0);
        lineGrad.addColorStop(0, 'rgba(201, 162, 75, 0)');
        lineGrad.addColorStop(0.5, 'rgba(201, 162, 75, 0.65)');
        lineGrad.addColorStop(1, 'rgba(201, 162, 75, 0)');
        octx.strokeStyle = lineGrad;
        octx.lineWidth = 1.5;
        octx.beginPath();
        octx.moveTo(320, 448);
        octx.lineTo(W - 320, 448);
        octx.stroke();

        // 6. Airy Two-Column Delegate Panel
        roundRect(120, 476, W - 240, 178, 10);
        octx.fillStyle = 'rgba(255, 255, 255, 0.032)';
        octx.fill();
        octx.strokeStyle = 'rgba(201, 162, 75, 0.34)';
        octx.lineWidth = 1.2;
        octx.stroke();

        // Vertical Center Divider inside Delegate Panel
        octx.strokeStyle = 'rgba(201, 162, 75, 0.32)';
        octx.lineWidth = 1;
        octx.beginPath();
        octx.moveTo(W / 2, 504);
        octx.lineTo(W / 2, 626);
        octx.stroke();

        // Left Column: Contingent Leader (CL)
        const leftCX = 120 + (W - 240) * 0.25;
        octx.textAlign = 'center';
        octx.fillStyle = '#DFC38A';
        octx.font = '700 13px "Montserrat", sans-serif';
        octx.fillText('CHIEF DELEGATE  •  CONTINGENT LEADER', leftCX, 520);

        drawFittedText(
          data.clName,
          leftCX,
          568,
          560,
          34,
          20,
          '700 {size}px "Cormorant Garamond", Georgia, serif',
          '#FFFFFF'
        );

        octx.fillStyle = '#C9BFB0';
        octx.font = '500 18px "Montserrat", sans-serif';
        octx.fillText(data.clPhone ? `+91 ${data.clPhone}` : '', leftCX, 608);

        // Right Column: Assistant Contingent Leader (ACL)
        const rightCX = 120 + (W - 240) * 0.75;
        octx.fillStyle = '#DFC38A';
        octx.font = '700 13px "Montserrat", sans-serif';
        octx.fillText('ASSOCIATE DELEGATE  •  ASSISTANT LEADER', rightCX, 520);

        drawFittedText(
          data.aclName,
          rightCX,
          568,
          560,
          34,
          20,
          '700 {size}px "Cormorant Garamond", Georgia, serif',
          '#FFFFFF'
        );

        octx.fillStyle = '#C9BFB0';
        octx.font = '500 18px "Montserrat", sans-serif';
        octx.fillText(data.aclPhone ? `+91 ${data.aclPhone}` : '', rightCX, 608);

        // 7. Clean 3-Pillar Conclave Details Strip (Zero Clutter)
        const pillars = [
          { label: 'ENTITLEMENT', value: '2 Official VIP Passes', x: 320 },
          { label: 'DRESS CODE', value: 'Met Gala Couture (Mandatory)', x: W / 2 },
          { label: 'VENUE SANCTUM', value: 'Ground Floor Seminar Hall, TSPDC', x: W - 320 }
        ];
        pillars.forEach((p) => {
          octx.fillStyle = '#DFC38A';
          octx.font = '700 12px "Montserrat", sans-serif';
          octx.fillText(p.label, p.x, 712);

          octx.fillStyle = '#F5EFE2';
          octx.font = '600 17px "Montserrat", sans-serif';
          octx.fillText(p.value, p.x, 742);
        });

        // Bottom Institutional Attribution Hairline
        octx.fillStyle = 'rgba(200, 191, 176, 0.68)';
        octx.font = '500 12px "Montserrat", sans-serif';
        octx.fillText(
          'THAKUR SPECIALIZED DEGREE COLLEGE  •  IN COLLABORATION WITH TSHSE  •  KANDIVALI (WEST), MUMBAI',
          W / 2,
          818
        );

        // Trigger Instant High-Res Download safely
        const dataUrl = offscreen.toDataURL('image/png');
        const link = document.createElement('a');
        link.download = `SAMANVAY-2027-VIP-PASS-${data.refId}.png`;
        link.href = dataUrl;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          if (link.parentNode) link.parentNode.removeChild(link);
        }, 200);

        if (btnSpan) btnSpan.textContent = 'Pass Downloaded ✓';
        setTimeout(() => {
          if (btnSpan) btnSpan.textContent = originalText;
          downloadPngBtn.disabled = false;
        }, 2500);

      } catch (err) {
        console.error('Error generating pass PNG:', err);
        if (btnSpan) btnSpan.textContent = 'Download Failed';
        setTimeout(() => {
          if (btnSpan) btnSpan.textContent = originalText;
          downloadPngBtn.disabled = false;
        }, 2500);
      }
    });
  }

  // Add to Calendar (.ics) with standard RFC 5545 compliance & safe DOM attachment
  if (downloadIcsBtn) {
    downloadIcsBtn.addEventListener('click', () => {
      const data = getActiveDelegationData();
      if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) {
        alert('Calendar invite is available after registration confirmation.');
        return;
      }
      const btnSpan = downloadIcsBtn.querySelector('span');
      const originalText = btnSpan ? btnSpan.textContent : 'Add to Calendar (.ics)';

      try {
        const icsData = [
          'BEGIN:VCALENDAR',
          'VERSION:2.0',
          'PRODID:-//Samanvay 2027 Met Gala//CL Meet//EN',
          'CALSCALE:GREGORIAN',
          'METHOD:PUBLISH',
          'BEGIN:VEVENT',
          'UID:samanvay-2027-cl-meet@tspdc.in',
          'DTSTAMP:20261106T000000Z',
          'DTSTART:20261128T050000Z',
          'DTEND:20261128T100000Z',
          'SUMMARY:SAMANVAY 2027: The Met Gala — CL Meet',
          `DESCRIPTION:Official VIP Contingent Accreditation for ${data.college}. Credential Ref: ${data.refId}. Sartorial Mandate: Elegant Met Gala Themed Outfit. Venue: Ground Floor Seminar Hall, TSPDC Kandivali (West), Mumbai.`,
          'LOCATION:Ground Floor Seminar Hall, Thakur Specialized Degree College, Kandivali (West), Mumbai',
          'STATUS:CONFIRMED',
          'END:VEVENT',
          'END:VCALENDAR'
        ].join('\r\n');

        const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.style.display = 'none';
        link.href = url;
        link.download = `Samanvay-2027-CL-Meet-${data.refId}.ics`;
        document.body.appendChild(link);
        link.click();

        if (btnSpan) btnSpan.textContent = 'Calendar Event Saved ✓';
        setTimeout(() => {
          if (link.parentNode) link.parentNode.removeChild(link);
          URL.revokeObjectURL(url);
          if (btnSpan) btnSpan.textContent = originalText;
        }, 2500);
      } catch (err) {
        console.error('Error generating calendar file:', err);
      }
    });
  }

  // WhatsApp Share with universal compatibility (Mobile app & Desktop Web)
  if (shareWhatsAppBtn) {
    shareWhatsAppBtn.addEventListener('click', () => {
      const data = getActiveDelegationData();
      if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) {
        alert('WhatsApp share is available after registration confirmation.');
        return;
      }
      const text = encodeURIComponent(
        `🏛️ *SAMANVAY 2027: THE MET GALA — CL MEET*\n` +
        `Accreditation Confirmed for *${data.college}*!\n\n` +
        `✦ *Credential Ref:* ${data.refId}\n` +
        `✦ *Contingent Leader:* ${data.clName}\n` +
        `✦ *Assistant Leader:* ${data.aclName}\n\n` +
        `👔 *Dress Code:* Elegant Met Gala Themed Outfit (Mandatory)\n` +
        `📍 *Venue:* Ground Floor Seminar Hall, Thakur Specialized Degree College, Kandivali (W), Mumbai\n` +
        `🎫 *Entitlement:* 2 Official VIP Passes\n\n` +
        `Presented by Thakur Specialized Degree College.`
      );

      const waUrl = `https://wa.me/?text=${text}`;
      const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
      if (!win || win.closed || typeof win.closed === 'undefined') {
        const link = document.createElement('a');
        link.style.display = 'none';
        link.href = waUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          if (link.parentNode) link.parentNode.removeChild(link);
        }, 200);
      }
    });
  }

});
