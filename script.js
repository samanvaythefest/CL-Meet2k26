/**
 * SAMANVAY 2027 — CL MEET | MET GALA COUTURE SCRIPT
 * Award-Level Creative Development, Paparazzi Flash Engine & 3-Step Accreditation
 */
import { submitDelegation } from './src/services/googleSheets.js';
import { SHUTTER_AUDIO_BASE64 } from './assets/audio/shutterBase64.js';
import samanvayCrestUrl from './assets/samanvay-official-logo.jpg';
import tshseLogoUrl from './assets/TSHSE_logo_transparent.png';
import tspdcLogoUrl from './assets/TSPDC_logo_transparent.png';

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
        playMainInvitationEntrance();
        initScrollChoreography();
      }
    }, '-=0.25');
  }

  // Register GSAP ScrollTrigger & Editorial Choreography (respects prefers-reduced-motion)
  let scrollChoreographyInit = false;
  function playMainInvitationEntrance() {
    if (typeof gsap === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const heroEls = [
      '.institutional-header',
      '.poster-institution',
      '.main-samanvay-display',
      '.poster-met-gala-wrap',
      '.cl-meet-main-banner',
      '.hero-venue-strip',
      '.hero-cta-wrap'
    ].map(sel => document.querySelector(sel)).filter(Boolean);

    if (heroEls.length) {
      gsap.fromTo(
        heroEls,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.72,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform'
        }
      );
    }
  }

  function initScrollChoreography() {
    if (scrollChoreographyInit || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
    scrollChoreographyInit = true;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);

    // 1. Staggered reveal for the 3 Event Essentials pillars
    const eveningCards = document.querySelectorAll('.evening-card');
    if (eveningCards.length) {
      gsap.from(eveningCards, {
        scrollTrigger: {
          trigger: '.section-evening-details',
          start: 'top 84%',
          once: true
        },
        opacity: 0,
        y: 26,
        duration: 0.7,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      });
    }

    // 2. RSVP Lead & Accreditation Portal entrance
    const rsvpLead = document.querySelector('.section-rsvp .section-lead-header');
    if (rsvpLead) {
      gsap.from(rsvpLead, {
        scrollTrigger: {
          trigger: '.section-rsvp',
          start: 'top 85%',
          once: true
        },
        opacity: 0,
        y: 22,
        duration: 0.65,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      });
    }

    // 3. Footer Columns & Colossal Wordmark reveal
    const footerCols = document.querySelectorAll('.footer-col');
    if (footerCols.length) {
      gsap.from(footerCols, {
        scrollTrigger: {
          trigger: '.couture-footer',
          start: 'top 88%',
          once: true
        },
        opacity: 0,
        y: 20,
        duration: 0.65,
        stagger: 0.1,
        ease: 'power2.out',
        clearProps: 'transform,opacity'
      });
    }

    // 4. Lightweight desktop parallax on Met Gala theatrical curtains
    if (window.innerWidth >= 1024) {
      gsap.to('.met-gala-curtain', {
        y: -26,
        ease: 'none',
        scrollTrigger: {
          trigger: '#invitation-main',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1.2
        }
      });
    }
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
    initScrollChoreography();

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

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function setError(fieldId, msg) {
    const errSpan = document.getElementById(`err-${fieldId}`);
    const input = document.getElementById(fieldId);
    if (errSpan) errSpan.textContent = msg;
    if (input) {
      input.classList.add('input-error');
      const dropzone = input.closest('.couture-file-dropzone');
      if (dropzone) dropzone.classList.add('has-error');
    }
  }

  function clearError(fieldId) {
    const errSpan = document.getElementById(`err-${fieldId}`);
    const input = document.getElementById(fieldId);
    if (errSpan) errSpan.textContent = '';
    if (input) {
      input.classList.remove('input-error');
      const dropzone = input.closest('.couture-file-dropzone');
      if (dropzone) dropzone.classList.remove('has-error');
    }
  }

  function focusInvalidField(fieldId) {
    const input = document.getElementById(fieldId);
    if (input) {
      const target = input.closest('.couture-file-dropzone') || input;
      input.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
        if (idx + 1 === stepIndex) {
          node.classList.add('active');
          node.removeAttribute('tabindex');
          node.removeAttribute('role');
        } else if (idx + 1 < stepIndex) {
          node.classList.add('completed');
          node.setAttribute('tabindex', '0');
          node.setAttribute('role', 'button');
        } else {
          node.removeAttribute('tabindex');
          node.removeAttribute('role');
        }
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

  // Allow clicking or keyboard activating any previously completed step node to jump back effortlessly
  [stepNode1, stepNode2, stepNode3, stepNode4].forEach((node, idx) => {
    if (node) {
      const handleStepJump = () => {
        const targetStep = idx + 1;
        if (targetStep < currentStepIndex) {
          showStep(targetStep);
        }
      };
      node.addEventListener('click', handleStepJump);
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStepJump();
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
        dropzone.classList.remove('has-error');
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

      const clPhoto = clPhotoInput && clPhotoInput.files && clPhotoInput.files[0];
      if (!clPhoto) {
        setError('cl_photo', 'Please upload Contingent Leader’s college ID card photo.');
        firstInvalid = firstInvalid || 'cl_photo';
      } else {
        clearError('cl_photo');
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

      const aclPhoto = aclPhotoInput && aclPhotoInput.files && aclPhotoInput.files[0];
      if (!aclPhoto) {
        setError('acl_photo', 'Please upload Assistant Leader’s college ID card photo.');
        firstInvalid = firstInvalid || 'acl_photo';
      } else {
        clearError('acl_photo');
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
  const saveShareBtn = document.getElementById('save-share-pass-btn');
  const downloadIcsBtn = document.getElementById('download-ics-btn');
  const shareWhatsAppBtn = document.getElementById('share-whatsapp-btn');
  const resetRegistrationBtn = document.getElementById('reset-registration-btn');
  const actionFeedbackEl = document.getElementById('ticket-action-feedback');

  const passPreviewModal = document.getElementById('pass-preview-modal');
  const passPreviewBackdrop = document.getElementById('pass-preview-backdrop');
  const closePassPreviewBtn = document.getElementById('close-pass-preview-btn');
  const passPreviewImg = document.getElementById('pass-preview-img');
  const modalDownloadPngBtn = document.getElementById('modal-download-png-btn');
  const modalNativeShareBtn = document.getElementById('modal-native-share-btn');

  let cachedPassExport = null; // { refId, blob, url, filename }
  let feedbackTimer = null;

  const showTicketFeedback = (message, type = 'info') => {
    if (!actionFeedbackEl) return;
    if (feedbackTimer) clearTimeout(feedbackTimer);
    actionFeedbackEl.textContent = message;
    actionFeedbackEl.className = `ticket-action-feedback font-montserrat visible is-${type}`;
    feedbackTimer = setTimeout(() => {
      actionFeedbackEl.classList.remove('visible');
    }, 4200);
  };

  const clearCachedPassExport = () => {
    if (cachedPassExport && cachedPassExport.url) {
      try { URL.revokeObjectURL(cachedPassExport.url); } catch (_) {}
    }
    cachedPassExport = null;
  };

  // Controls activation of Pass Actions: only allowed when registration is CONFIRMED
  const enableTicketActions = (enabled) => {
    if (downloadPngBtn) downloadPngBtn.disabled = !enabled;
    if (saveShareBtn) saveShareBtn.disabled = !enabled;
    if (downloadIcsBtn) downloadIcsBtn.disabled = !enabled;
    if (shareWhatsAppBtn) shareWhatsAppBtn.disabled = !enabled;
  };

  // Populates Golden VIP Ticket strictly from authoritative backend data
  const renderTicket = (data) => {
    if (!data || !data.refId) return;
    if (cachedPassExport && cachedPassExport.refId !== data.refId) {
      clearCachedPassExport();
    }
    if (ticketRefId) ticketRefId.textContent = data.refId;
    if (ticketCollegeDisplay) ticketCollegeDisplay.textContent = data.college || '';
    if (ticketClDisplay) ticketClDisplay.textContent = data.clName || '';
    if (ticketClPhoneDisplay) ticketClPhoneDisplay.textContent = data.clPhone ? `+91 ${data.clPhone}` : '';
    if (ticketAclDisplay) ticketAclDisplay.textContent = data.aclName || '';
    if (ticketAclPhoneDisplay) ticketAclPhoneDisplay.textContent = data.aclPhone ? `+91 ${data.aclPhone}` : '';
  };

  // Unified Smooth 3D Flip & Viewport Alignment Choreography
  const triggerCardFlipReveal = (shouldScroll = true) => {
    if (!rsvpFlipper) return;
    requestAnimationFrame(() => {
      rsvpFlipper.classList.add('flipped');
      if (shouldScroll) {
        const rsvpSection = document.getElementById('rsvp-section');
        if (rsvpSection) {
          setTimeout(() => {
            rsvpSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 140);
        }
      }
    });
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
          triggerCardFlipReveal(false);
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
      if (!clPhotoFile) {
        setError('cl_photo', 'Please upload Contingent Leader’s college ID card photo.');
        valid = false;
      }
      if (!aclPhotoFile) {
        setError('acl_photo', 'Please upload Assistant Leader’s college ID card photo.');
        valid = false;
      }

      if (!valid) {
        if (!college || college.length < 3) {
          showStep(1);
          focusInvalidField('college_name');
        } else if (!clName || clName.length < 2 || !cleanClPhone || !/^[6-9]\d{9}$/.test(cleanClPhone) || !clPhotoFile) {
          showStep(2);
          focusInvalidField(!clName || clName.length < 2 ? 'cl_name' : (!cleanClPhone || !/^[6-9]\d{9}$/.test(cleanClPhone) ? 'cl_phone' : 'cl_photo'));
        } else {
          showStep(3);
          focusInvalidField(!aclName || aclName.length < 2 ? 'acl_name' : (!cleanAclPhone || !/^[6-9]\d{9}$/.test(cleanAclPhone) || cleanClPhone === cleanAclPhone ? 'acl_phone' : 'acl_photo'));
        }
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
          institutionSecret,
          onStatusUpdate: (statusMsg) => {
            if (btnTextEl && currentRegistrationState === RegistrationState.SUBMITTING) {
              btnTextEl.textContent = statusMsg;
            }
          }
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
            globalError.className = 'form-global-error warning font-montserrat';
            const safeExhaustedMsg = escapeHtml(result.message || 'All 101 VIP Credential allocations (IDs 199-299) have been granted.');
            globalError.innerHTML = `<strong>✦ Conclave Capacity Reached:</strong> ${safeExhaustedMsg}<br><p style="margin-top:0.6rem;font-size:0.8rem;color:#E6DCB8;">For delegation inquiries or observer accreditations, please contact the festival secretariat at <strong>samanvay@tspdc.in</strong> or <strong>+91 93215 21258</strong>.</p>`;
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
            const safeDuplicateMsg = escapeHtml(result.message || 'A delegation with this contact number is already accredited.');
            globalError.innerHTML = `<strong>✦ Delegation Already Accredited:</strong> ${safeDuplicateMsg}<br><button type="button" id="btn-view-existing-ticket" class="font-quicksand" style="margin-top:0.8rem;padding:0.45rem 1.2rem;border-radius:4px;background:#C9A24B;color:#150A10;font-weight:700;font-size:0.82rem;border:none;cursor:pointer;display:inline-flex;align-items:center;gap:0.4rem;">✦ View Issued VIP Pass &amp; Credentials →</button>`;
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
                currentRegistrationState = RegistrationState.CONFIRMED;
                try {
                  sessionStorage.setItem('samanvay_confirmed_registration', JSON.stringify(confirmedRegistration));
                } catch (_) {}

                renderTicket(confirmedRegistration);
                enableTicketActions(true);
                triggerCardFlipReveal(true);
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

        // Smooth Flip 3D Card Reveal
        triggerCardFlipReveal(true);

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
        if (clPhotoDropzone) clPhotoDropzone.classList.remove('has-file', 'has-error');
        if (aclPhotoDropzone) aclPhotoDropzone.classList.remove('has-file', 'has-error');
        clearError('cl_photo');
        clearError('acl_photo');
        if (clPreviewThumb) clPreviewThumb.removeAttribute('src');
        if (aclPreviewThumb) aclPreviewThumb.removeAttribute('src');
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
            const safeRetryMsg = escapeHtml(err.message || 'Temporary network interruption.');
            globalError.innerHTML = `<strong>✦ Network Timeout / Uncertainty:</strong> ${safeRetryMsg}<br><span style="margin-top:0.4rem;display:inline-block;color:#E6DCB8;font-size:0.8rem;">Your details have been preserved. Click <strong>"Retry Accreditation Submission"</strong> below to securely verify or complete your registration using your existing request key.</span>`;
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
     8. PASS ACTIONS: 1600x1132 (1.414:1) PNG EXPORT, SAVE/PREVIEW, ICS, WHATSAPP, RESET
     Strictly rendered from verified backend data only.
     ========================================================================== */

  async function ensureCoutureFontsLoaded() {
    if (!document.fonts) return;
    const fontLoads = [
      document.fonts.load('400 44px "Libre Baskerville"'),
      document.fonts.load('italic 400 44px "Libre Baskerville"'),
      document.fonts.load('700 102px "Libre Baskerville"'),
      document.fonts.load('700 22px "Libre Baskerville"'),
      document.fonts.load('700 62px "Bodoni Moda"'),
      document.fonts.load('900 62px "Bodoni Moda"'),
      document.fonts.load('700 36px "Cormorant Garamond"'),
      document.fonts.load('700 18px "Cinzel"'),
      document.fonts.load('800 18px "Cinzel"'),
      document.fonts.load('600 16px "Montserrat"'),
      document.fonts.load('700 16px "Montserrat"'),
      document.fonts.ready
    ];
    await Promise.race([
      Promise.allSettled(fontLoads),
      new Promise((resolve) => setTimeout(resolve, 3500))
    ]);
  }

  async function loadUntaintedCanvasImage(url, domSelector) {
    // 1. Try fetching as same-origin Blob so canvas export is never tainted
    if (url) {
      try {
        const res = await fetch(url, { cache: 'force-cache' });
        if (res.ok) {
          const blob = await res.blob();
          const objUrl = URL.createObjectURL(blob);
          try {
            const img = await new Promise((resolve, reject) => {
              const image = new Image();
              image.onload = () => resolve(image);
              image.onerror = reject;
              image.src = objUrl;
            });
            if (typeof img.decode === 'function') {
              await img.decode().catch(() => {});
            }
            return { img, cleanup: () => URL.revokeObjectURL(objUrl) };
          } catch (err) {
            URL.revokeObjectURL(objUrl);
          }
        }
      } catch (_) {}
    }

    // 2. Fallback to already-decoded DOM element
    const el = domSelector ? document.querySelector(domSelector) : null;
    if (el && el.complete && el.naturalWidth > 0) {
      return { img: el, cleanup: () => {} };
    }

    // 3. Final fallback via Image with crossOrigin
    if (url) {
      try {
        const img = await new Promise((resolve, reject) => {
          const image = new Image();
          image.crossOrigin = 'anonymous';
          image.onload = () => resolve(image);
          image.onerror = reject;
          image.src = url;
        });
        return { img, cleanup: () => {} };
      } catch (_) {}
    }
    return { img: null, cleanup: () => {} };
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => {
          if (blob && blob.size > 0) {
            resolve(blob);
            return;
          }
          try {
            const dataUrl = canvas.toDataURL('image/png');
            const parts = dataUrl.split(',');
            const bin = atob(parts[1] || '');
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
            resolve(new Blob([bytes], { type: 'image/png' }));
          } catch (err) {
            reject(err);
          }
        }, 'image/png', 1.0);
      } else {
        try {
          const dataUrl = canvas.toDataURL('image/png');
          const parts = dataUrl.split(',');
          const bin = atob(parts[1] || '');
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          resolve(new Blob([bytes], { type: 'image/png' }));
        } catch (err) {
          reject(err);
        }
      }
    });
  }

  function triggerBlobDownload(blob, filename, revokeDelayMs = 60000) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.download = filename;
    link.href = url;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (link.parentNode) link.parentNode.removeChild(link);
      URL.revokeObjectURL(url);
    }, revokeDelayMs);
  }

  async function generatePassPngExport(data) {
    if (cachedPassExport && cachedPassExport.refId === data.refId && cachedPassExport.blob) {
      return cachedPassExport;
    }

    await ensureCoutureFontsLoaded();

    // Exact 1.54:1 Compact Golden Card-Pass High-Resolution Export Canvas
    const W = 1600;
    const H = 1040;
    const offscreen = document.createElement('canvas');
    offscreen.width = W;
    offscreen.height = H;
    const octx = offscreen.getContext('2d');
    if (!octx) throw new Error('Canvas 2D context is not available on this browser.');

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

    const drawFittedSingleLine = (text, x, y, maxWidth, baseSize, minSize, fontTemplate, color) => {
      const safeText = String(text || '—');
      let size = baseSize;
      octx.fillStyle = color;
      while (size > minSize) {
        octx.font = fontTemplate.replace('{size}', String(size));
        if (octx.measureText(safeText).width <= maxWidth) break;
        size -= 2;
      }
      octx.font = fontTemplate.replace('{size}', String(size));
      let display = safeText;
      if (octx.measureText(display).width > maxWidth) {
        while (display.length > 3 && octx.measureText(display + '…').width > maxWidth) {
          display = display.slice(0, -1);
        }
        display += '…';
      }
      octx.fillText(display, x, y);
    };

    const drawWrappedHeading = (text, centerX, startY, maxWidth, baseSize, minSize, lineHeightRatio, fontTemplate, color) => {
      const safeText = String(text || '—').trim();
      octx.fillStyle = color;
      for (let size = baseSize; size >= minSize; size -= 2) {
        octx.font = fontTemplate.replace('{size}', String(size));
        if (octx.measureText(safeText).width <= maxWidth) {
          octx.fillText(safeText, centerX, startY);
          return startY;
        }
      }
      // Wrap onto up to 2 balanced lines at readable size
      const wrapSize = Math.max(minSize, baseSize - 8);
      octx.font = fontTemplate.replace('{size}', String(wrapSize));
      const words = safeText.split(/\s+/);
      let line1 = '';
      let line2 = '';
      for (const word of words) {
        const test = line1 ? `${line1} ${word}` : word;
        if (octx.measureText(test).width <= maxWidth) {
          line1 = test;
        } else {
          line2 = line2 ? `${line2} ${word}` : word;
        }
      }
      if (!line2) {
        octx.fillText(line1, centerX, startY);
        return startY;
      }
      if (octx.measureText(line2).width > maxWidth) {
        while (line2.length > 3 && octx.measureText(line2 + '…').width > maxWidth) {
          line2 = line2.slice(0, -1);
        }
        line2 += '…';
      }
      const lineStep = Math.round(wrapSize * lineHeightRatio);
      octx.fillText(line1, centerX, startY - Math.round(lineStep * 0.35));
      octx.fillText(line2, centerX, startY + Math.round(lineStep * 0.65));
      return startY + Math.round(lineStep * 0.65);
    };

    // 1. 24K Vibrant Burnished Metallic Gold Surface
    const bgGrad = octx.createRadialGradient(W * 0.48, H * 0.40, 60, W / 2, H / 2, 1020);
    bgGrad.addColorStop(0, '#FCE282');
    bgGrad.addColorStop(0.36, '#EAB83E');
    bgGrad.addColorStop(0.68, '#CE9422');
    bgGrad.addColorStop(1, '#98650F');
    octx.fillStyle = bgGrad;
    octx.fillRect(0, 0, W, H);

    const sheenGrad = octx.createLinearGradient(0, 0, W, H);
    sheenGrad.addColorStop(0, 'rgba(255, 240, 168, 0.42)');
    sheenGrad.addColorStop(0.22, 'rgba(168, 114, 18, 0.16)');
    sheenGrad.addColorStop(0.42, 'rgba(255, 236, 150, 0.58)');
    sheenGrad.addColorStop(0.60, 'rgba(188, 128, 24, 0.24)');
    sheenGrad.addColorStop(0.78, 'rgba(255, 232, 138, 0.48)');
    sheenGrad.addColorStop(1, 'rgba(132, 82, 10, 0.28)');
    octx.fillStyle = sheenGrad;
    octx.fillRect(0, 0, W, H);

    // Subtle Metallic Brushed Foil Micro-Grain
    octx.save();
    octx.strokeStyle = 'rgba(122, 76, 12, 0.06)';
    octx.lineWidth = 1;
    for (let gx = 4; gx < W; gx += 6) {
      octx.beginPath();
      octx.moveTo(gx, 0);
      octx.lineTo(gx, H);
      octx.stroke();
    }
    octx.restore();

    // Subtle Lower Art-Deco Geometric Contour Hairlines (Left Edge)
    octx.save();
    octx.strokeStyle = 'rgba(104, 62, 6, 0.24)';
    octx.lineWidth = 1.6;
    octx.lineCap = 'round';
    [
      [14, 708, 76, 756, 134, 852, 122, 988],
      [8, 756, 64, 798, 114, 886, 102, 1002],
      [4, 804, 52, 842, 94, 920, 82, 1016]
    ].forEach(([x0, y0, cx1, cy1, cx2, cy2, x1, y1]) => {
      octx.beginPath();
      octx.moveTo(x0, y0);
      octx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1);
      octx.stroke();
    });
    octx.restore();

    // Subtle Engraved Royal Guilloché Crest Watermark Behind Centerpiece
    octx.save();
    octx.globalAlpha = 0.11;
    octx.strokeStyle = '#5C3806';
    const wmX = W * 0.49;
    const wmY = H * 0.43;
    octx.lineWidth = 2;
    octx.setLineDash([7, 9]);
    octx.beginPath();
    octx.arc(wmX, wmY, 225, 0, Math.PI * 2);
    octx.stroke();
    octx.setLineDash([]);
    octx.lineWidth = 1.4;
    octx.beginPath();
    octx.arc(wmX, wmY, 190, 0, Math.PI * 2);
    octx.stroke();
    octx.setLineDash([3, 6]);
    octx.beginPath();
    octx.arc(wmX, wmY, 156, 0, Math.PI * 2);
    octx.stroke();
    octx.setLineDash([]);
    [
      [wmX, wmY - 230, wmX + 18, wmY - 178, wmX, wmY - 158, wmX - 18, wmY - 178],
      [wmX, wmY + 230, wmX + 18, wmY + 178, wmX, wmY + 158, wmX - 18, wmY + 178],
      [wmX - 230, wmY, wmX - 178, wmY - 18, wmX - 158, wmY, wmX - 178, wmY + 18],
      [wmX + 230, wmY, wmX + 178, wmY - 18, wmX + 158, wmY, wmX + 178, wmY + 18]
    ].forEach(([x0, y0, x1, y1, x2, y2, x3, y3]) => {
      octx.beginPath();
      octx.moveTo(x0, y0);
      octx.lineTo(x1, y1);
      octx.lineTo(x2, y2);
      octx.lineTo(x3, y3);
      octx.closePath();
      octx.stroke();
    });
    octx.restore();

    // 2. Left Flowing Burgundy Velvet Silk Drape + Champagne Gold Trim
    octx.save();
    octx.shadowColor = 'rgba(45, 5, 12, 0.35)';
    octx.shadowBlur = 18;
    octx.shadowOffsetX = 6;
    const leftVelvetGrad = octx.createLinearGradient(0, 0, 170, H);
    leftVelvetGrad.addColorStop(0, '#3D0610');
    leftVelvetGrad.addColorStop(0.45, '#6B0F1F');
    leftVelvetGrad.addColorStop(0.75, '#4A0814');
    leftVelvetGrad.addColorStop(1, '#260309');
    octx.beginPath();
    octx.moveTo(0, 0);
    octx.lineTo(154, 0);
    octx.bezierCurveTo(108, 88, 48, 195, 62, 330);
    octx.bezierCurveTo(76, 470, 134, 598, 86, 768);
    octx.bezierCurveTo(54, 874, 22, 960, 0, H);
    octx.closePath();
    octx.fillStyle = leftVelvetGrad;
    octx.fill();
    octx.restore();

    // Inner deep silk fold
    octx.beginPath();
    octx.moveTo(0, 0);
    octx.lineTo(96, 0);
    octx.bezierCurveTo(64, 106, 20, 225, 36, 372);
    octx.bezierCurveTo(50, 515, 94, 638, 48, 814);
    octx.bezierCurveTo(30, 888, 12, 965, 0, H);
    octx.closePath();
    octx.fillStyle = 'rgba(18, 2, 6, 0.44)';
    octx.fill();

    // Gold velvet rim stroke
    const rimGrad = octx.createLinearGradient(0, 0, 0, H);
    rimGrad.addColorStop(0, '#FFE8B0');
    rimGrad.addColorStop(0.5, '#C89D54');
    rimGrad.addColorStop(1, '#8A6124');
    octx.strokeStyle = rimGrad;
    octx.lineWidth = 3.5;
    octx.beginPath();
    octx.moveTo(154, 0);
    octx.bezierCurveTo(108, 88, 48, 195, 62, 330);
    octx.bezierCurveTo(76, 470, 134, 598, 86, 768);
    octx.bezierCurveTo(54, 874, 22, 960, 0, H);
    octx.stroke();

    // 3. Bottom-Right Burgundy Velvet Corner Drape
    octx.save();
    octx.shadowColor = 'rgba(45, 5, 12, 0.35)';
    octx.shadowBlur = 18;
    const rightCornerGrad = octx.createLinearGradient(1260, H, W, 670);
    rightCornerGrad.addColorStop(0, '#2A030B');
    rightCornerGrad.addColorStop(0.55, '#690F1F');
    rightCornerGrad.addColorStop(1, '#3A050F');
    octx.beginPath();
    octx.moveTo(W, 674);
    octx.bezierCurveTo(1520, 790, 1410, 910, 1245, H);
    octx.lineTo(W, H);
    octx.closePath();
    octx.fillStyle = rightCornerGrad;
    octx.fill();
    octx.strokeStyle = '#C89D54';
    octx.lineWidth = 2.5;
    octx.stroke();
    octx.restore();

    // 4. Double Antique Gold Hairline Frames & Ornate Corner Flourishes
    octx.strokeStyle = 'rgba(92, 54, 6, 0.72)';
    octx.lineWidth = 2;
    octx.strokeRect(20, 20, W - 40, H - 40);

    octx.strokeStyle = 'rgba(92, 54, 6, 0.36)';
    octx.lineWidth = 1;
    octx.strokeRect(30, 30, W - 60, H - 60);

    octx.strokeStyle = '#6E3F04';
    octx.lineWidth = 3;
    const fLen = 28;
    [
      [30, 30, 1, 1],
      [W - 30, 30, -1, 1],
      [30, H - 30, 1, -1]
    ].forEach(([cx, cy, dx, dy]) => {
      octx.beginPath();
      octx.moveTo(cx, cy + dy * fLen);
      octx.lineTo(cx, cy);
      octx.lineTo(cx + dx * fLen, cy);
      octx.stroke();
    });

    // 5. Right Vertical Burgundy Satin Ribbon ("VIP PASS") + 3D Wax Seal "S"
    const ribX = W - 154;
    const ribW = 94;
    const ribH = 682;
    octx.save();
    octx.shadowColor = 'rgba(30, 3, 8, 0.34)';
    octx.shadowBlur = 16;
    const ribGrad = octx.createLinearGradient(ribX, 0, ribX + ribW, 0);
    ribGrad.addColorStop(0, '#30040C');
    ribGrad.addColorStop(0.32, '#6A0F20');
    ribGrad.addColorStop(0.52, '#7E1428');
    ribGrad.addColorStop(0.78, '#530917');
    ribGrad.addColorStop(1, '#29030A');
    octx.fillStyle = ribGrad;
    octx.fillRect(ribX, 0, ribW, ribH);
    octx.restore();

    octx.strokeStyle = '#F2C95D';
    octx.lineWidth = 2.5;
    octx.beginPath();
    octx.moveTo(ribX, 0);
    octx.lineTo(ribX, ribH);
    octx.moveTo(ribX + ribW, 0);
    octx.lineTo(ribX + ribW, ribH);
    octx.stroke();

    // Vertical "VIP PASS" + ✦ on Ribbon
    octx.save();
    octx.translate(ribX + ribW / 2, ribH * 0.44);
    octx.rotate(-Math.PI / 2);
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillStyle = '#F3DEC0';
    octx.font = '700 28px "Cinzel", Georgia, serif';
    octx.fillText('V I P   P A S S', 0, 0);
    octx.restore();

    octx.textAlign = 'center';
    octx.fillStyle = '#E7C383';
    octx.font = '700 22px "Cinzel", Georgia, serif';
    octx.fillText('✦', ribX + ribW / 2, ribH - 125);

    // 3D Embossed Burgundy Wax Seal ("S")
    const sealCX = ribX + ribW / 2;
    const sealCY = ribH + 22;
    const sealR = 72;
    octx.save();
    octx.shadowColor = 'rgba(24, 3, 7, 0.52)';
    octx.shadowBlur = 18;
    octx.shadowOffsetY = 6;
    const sealOuterGrad = octx.createRadialGradient(sealCX - 22, sealCY - 22, 8, sealCX, sealCY, sealR);
    sealOuterGrad.addColorStop(0, '#9B2135');
    sealOuterGrad.addColorStop(0.45, '#6D0F1F');
    sealOuterGrad.addColorStop(0.84, '#460611');
    sealOuterGrad.addColorStop(1, '#2B0208');
    octx.beginPath();
    octx.arc(sealCX, sealCY, sealR, 0, Math.PI * 2);
    octx.fillStyle = sealOuterGrad;
    octx.fill();
    octx.restore();

    octx.strokeStyle = '#5A0B18';
    octx.lineWidth = 4;
    octx.beginPath();
    octx.arc(sealCX, sealCY, sealR, 0, Math.PI * 2);
    octx.stroke();

    const sealInnerGrad = octx.createRadialGradient(sealCX - 14, sealCY - 14, 4, sealCX, sealCY, sealR * 0.74);
    sealInnerGrad.addColorStop(0, '#821528');
    sealInnerGrad.addColorStop(0.7, '#580A17');
    sealInnerGrad.addColorStop(1, '#3E050E');
    octx.beginPath();
    octx.arc(sealCX, sealCY, sealR * 0.74, 0, Math.PI * 2);
    octx.fillStyle = sealInnerGrad;
    octx.fill();
    octx.strokeStyle = 'rgba(230, 191, 128, 0.78)';
    octx.lineWidth = 2;
    octx.stroke();

    const sGrad = octx.createLinearGradient(0, sealCY - 28, 0, sealCY + 28);
    sGrad.addColorStop(0, '#FFF3D4');
    sGrad.addColorStop(0.55, '#E0B873');
    sGrad.addColorStop(1, '#A67936');
    octx.fillStyle = sGrad;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.font = '700 62px "Libre Baskerville", Georgia, serif';
    octx.fillText('S', sealCX, sealCY + 2);
    octx.textBaseline = 'alphabetic';

    // Bottom-Right Metallic Gold Security Barcode
    const bcBars = [3, 5, 2, 6, 3, 2, 5, 4, 2, 6, 3, 2, 5, 3, 6, 2, 4, 3, 5, 2, 4, 6, 2, 3];
    const bcStartX = W - 210;
    const bcY = H - 58;
    octx.fillStyle = 'rgba(24, 3, 7, 0.45)';
    octx.fillRect(bcStartX - 8, bcY - 6, 174, 40);
    let bx = bcStartX;
    const bcGrad = octx.createLinearGradient(0, bcY, 0, bcY + 28);
    bcGrad.addColorStop(0, '#F6DFAF');
    bcGrad.addColorStop(0.65, '#C89D54');
    bcGrad.addColorStop(1, '#8D6424');
    octx.fillStyle = bcGrad;
    bcBars.forEach((bw, idx) => {
      const bh = idx % 3 === 0 ? 28 : idx % 2 === 0 ? 23 : 26;
      octx.fillRect(bx, bcY + (28 - bh), bw, bh);
      bx += bw + 3;
    });

    // 6. Top Institutional Header: Feathered Blended Gold-Silk Halo (Untouched Existing Logos)
    const contentLeft = 176;
    const contentRight = W - 186;
    const contentWidth = contentRight - contentLeft; // 1238px
    const contentCenterX = contentLeft + contentWidth / 2;

    const bandY = 44;
    const bandH = 104;
    octx.save();
    const bandGrad = octx.createLinearGradient(contentLeft - 16, 0, contentRight + 16, 0);
    bandGrad.addColorStop(0, 'rgba(255, 248, 212, 0.06)');
    bandGrad.addColorStop(0.18, 'rgba(255, 249, 224, 0.56)');
    bandGrad.addColorStop(0.5, 'rgba(255, 250, 232, 0.64)');
    bandGrad.addColorStop(0.82, 'rgba(255, 249, 224, 0.56)');
    bandGrad.addColorStop(1, 'rgba(255, 248, 212, 0.06)');
    octx.fillStyle = bandGrad;
    octx.fillRect(contentLeft - 16, bandY, contentWidth + 32, bandH);

    // Subtle fading bottom hairline beneath header logos
    const hRuleGrad = octx.createLinearGradient(contentLeft, 0, contentRight, 0);
    hRuleGrad.addColorStop(0, 'rgba(92, 54, 6, 0)');
    hRuleGrad.addColorStop(0.2, 'rgba(92, 54, 6, 0.45)');
    hRuleGrad.addColorStop(0.8, 'rgba(92, 54, 6, 0.45)');
    hRuleGrad.addColorStop(1, 'rgba(92, 54, 6, 0)');
    octx.strokeStyle = hRuleGrad;
    octx.lineWidth = 1.4;
    octx.beginPath();
    octx.moveTo(contentLeft, bandY + bandH);
    octx.lineTo(contentRight, bandY + bandH);
    octx.stroke();
    octx.restore();

    const [samanvayRes, tshseRes, tspdcRes] = await Promise.all([
      loadUntaintedCanvasImage(samanvayCrestUrl, '.t-logo-samanvay'),
      loadUntaintedCanvasImage(tshseLogoUrl, '.t-logo-tshse'),
      loadUntaintedCanvasImage(tspdcLogoUrl, '.t-logo-tspdc')
    ]);

    try {
      const slotY = bandY + bandH / 2;
      // Slot 1: Official Samanvay Emblem + SAMANVAY / THE MET GALA Lockup
      if (samanvayRes.img) {
        const cx = contentLeft + 46;
        const cy = slotY;
        const r = 39;
        octx.save();
        octx.beginPath();
        octx.arc(cx, cy, r, 0, Math.PI * 2);
        octx.fillStyle = '#0B0907';
        octx.fill();
        octx.restore();

        octx.save();
        octx.beginPath();
        octx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
        octx.clip();
        octx.drawImage(samanvayRes.img, cx - r, cy - r, r * 2, r * 2);
        octx.restore();

        octx.beginPath();
        octx.arc(cx, cy, r, 0, Math.PI * 2);
        octx.strokeStyle = '#C89D54';
        octx.lineWidth = 2.4;
        octx.stroke();

        octx.textAlign = 'left';
        octx.fillStyle = '#2B171A';
        octx.font = '700 21px "Libre Baskerville", Georgia, serif';
        octx.fillText('SAMANVAY', cx + r + 14, cy - 2);
        octx.fillStyle = '#6B5338';
        octx.font = '600 11px "Montserrat", sans-serif';
        octx.fillText('T H E   M E T   G A L A', cx + r + 14, cy + 16);
      }

      // Vertical Divider 1
      const div1X = contentLeft + 340;
      octx.strokeStyle = 'rgba(138, 96, 36, 0.42)';
      octx.lineWidth = 1.4;
      octx.beginPath();
      octx.moveTo(div1X, slotY - 36);
      octx.lineTo(div1X, slotY + 36);
      octx.stroke();

      // Helper: Draw untouched transparent institutional PNG preserving exact aspect ratio
      const drawLogoInBox = (img, boxX, boxW, centerY, maxH) => {
        if (!img || !img.naturalWidth || !img.naturalHeight) return;
        const ratio = img.naturalWidth / img.naturalHeight;
        let dh = maxH;
        let dw = dh * ratio;
        if (dw > boxW) {
          dw = boxW;
          dh = dw / ratio;
        }
        const dx = boxX + (boxW - dw) / 2;
        const dy = centerY - dh / 2;
        octx.drawImage(img, dx, dy, dw, dh);
      };

      // Slot 2: Untouched TSHSE Logo
      drawLogoInBox(tshseRes.img, div1X + 16, 424, slotY, 84);

      // Vertical Divider 2
      const div2X = div1X + 456;
      octx.beginPath();
      octx.moveTo(div2X, slotY - 36);
      octx.lineTo(div2X, slotY + 36);
      octx.stroke();

      // Slot 3: Untouched TSPDC Logo
      drawLogoInBox(tspdcRes.img, div2X + 16, contentRight - (div2X + 16), slotY, 84);
    } finally {
      samanvayRes.cleanup();
      tshseRes.cleanup();
      tspdcRes.cleanup();
    }

    // 7. Main Centerpiece Typography (Libre Baskerville Font System + New Crimson-Gold Foil Gradients)
    octx.textAlign = 'center';
    octx.fillStyle = '#2E0B0E';
    octx.font = '700 16px "Cinzel", Georgia, serif';
    octx.fillText("✦   C O N T I N G E N T   L E A D E R S '   M E E T   2 0 2 6 – 2 7   ✦", contentCenterX, 172);

    const samGrad = octx.createLinearGradient(0, 182, 0, 272);
    samGrad.addColorStop(0, '#9C132A');
    samGrad.addColorStop(0.34, '#630616');
    samGrad.addColorStop(0.50, '#AD213A');
    samGrad.addColorStop(0.74, '#45040F');
    samGrad.addColorStop(1, '#200105');
    octx.save();
    octx.shadowColor = 'rgba(255, 242, 184, 0.72)';
    octx.shadowBlur = 0;
    octx.shadowOffsetY = 2;
    octx.fillStyle = samGrad;
    octx.font = '700 84px "Libre Baskerville", "Cormorant Garamond", Georgia, serif';
    octx.fillText('SAMANVAY', contentCenterX, 254);
    octx.restore();

    // Flanked "The Met Gala" in Italic Libre Baskerville with Crimson-Bronze Foil Gradient
    const metGrad = octx.createLinearGradient(0, 272, 0, 316);
    metGrad.addColorStop(0, '#9E1930');
    metGrad.addColorStop(0.46, '#5E0918');
    metGrad.addColorStop(0.78, '#B86B14');
    metGrad.addColorStop(1, '#522904');
    octx.save();
    octx.shadowColor = 'rgba(255, 242, 184, 0.68)';
    octx.shadowBlur = 0;
    octx.shadowOffsetY = 1.5;
    octx.fillStyle = metGrad;
    octx.font = 'italic 400 40px "Libre Baskerville", "Cormorant Garamond", Georgia, serif';
    const galaHalfW = octx.measureText('The Met Gala').width / 2 + 42;
    octx.fillText('The Met Gala', contentCenterX, 310);
    octx.restore();

    octx.strokeStyle = 'rgba(88, 50, 6, 0.65)';
    octx.lineWidth = 1.5;
    octx.beginPath();
    octx.moveTo(contentLeft + 74, 297);
    octx.lineTo(contentCenterX - galaHalfW, 297);
    octx.moveTo(contentCenterX + galaHalfW, 297);
    octx.lineTo(contentRight - 74, 297);
    octx.stroke();

    octx.fillStyle = '#5E3604';
    octx.font = '700 12px "Cinzel", serif';
    octx.fillText('◆', contentCenterX - galaHalfW + 14, 301);
    octx.fillText('◆', contentCenterX + galaHalfW - 14, 301);

    // "GOLDEN INVITE PASS" + REF Pill
    octx.font = '700 18px "Cinzel", Georgia, serif';
    const officialTxt = 'G O L D E N   I N V I T E   P A S S';
    const officialW = octx.measureText(officialTxt).width;
    const pillW = 278;
    const totalRowW = officialW + 18 + pillW;
    const rowStartX = contentCenterX - totalRowW / 2;

    octx.textAlign = 'left';
    octx.fillStyle = '#21080B';
    octx.fillText(officialTxt, rowStartX, 354);

    const pillX = rowStartX + officialW + 18;
    roundRect(pillX, 329, pillW, 32, 16);
    const pillGrad = octx.createLinearGradient(0, 329, 0, 361);
    pillGrad.addColorStop(0, '#24060D');
    pillGrad.addColorStop(1, '#110306');
    octx.fillStyle = pillGrad;
    octx.fill();
    octx.strokeStyle = '#FFE28A';
    octx.lineWidth = 1.6;
    octx.stroke();

    octx.textAlign = 'center';
    octx.fillStyle = '#FFF6D6';
    octx.font = '700 14.5px "Cinzel", Georgia, serif';
    octx.fillText(`REF  •  ${data.refId}`, pillX + pillW / 2, 351);

    // Accredited College Display (Libre Baskerville Uppercase)
    drawWrappedHeading(
      String(data.college || '').toUpperCase(),
      contentCenterX,
      398,
      contentWidth - 40,
      23,
      18,
      1.16,
      '700 {size}px "Libre Baskerville", Georgia, serif',
      '#21080B'
    );

    // 8. Two-Column Royal Met-Gala Crimson-Burgundy Gold-Rimmed Delegate Plates
    const boxGap = 26;
    const boxW = (contentWidth - boxGap) / 2;
    const boxY = 434;
    const boxH = 172;

    const drawPhoneHandsetIcon = (cx, cy) => {
      octx.save();
      octx.translate(cx, cy);
      octx.fillStyle = '#F7D572';
      octx.beginPath();
      octx.moveTo(-7, -7);
      octx.quadraticCurveTo(-8, -3, -4, 2);
      octx.quadraticCurveTo(0, 6, 5, 7);
      octx.lineTo(7, 4);
      octx.lineTo(3, 2);
      octx.lineTo(1.5, 3.5);
      octx.quadraticCurveTo(-1, 2, -2.5, 0.5);
      octx.quadraticCurveTo(-4, -1, -3.5, -2.5);
      octx.lineTo(-2, -4);
      octx.lineTo(-4, -8);
      octx.closePath();
      octx.fill();
      octx.restore();
    };

    const drawDelegatePlate = (bxPos, roleLabel, name, phone) => {
      octx.save();
      const plateGrad = octx.createLinearGradient(bxPos, boxY, bxPos + boxW, boxY + boxH);
      plateGrad.addColorStop(0, 'rgba(104, 14, 32, 0.96)');
      plateGrad.addColorStop(0.54, 'rgba(74, 7, 20, 0.97)');
      plateGrad.addColorStop(1, 'rgba(45, 3, 11, 0.99)');
      roundRect(bxPos, boxY, boxW, boxH, 10);
      octx.fillStyle = plateGrad;
      octx.fill();
      octx.strokeStyle = '#F6D265';
      octx.lineWidth = 2;
      octx.stroke();

      roundRect(bxPos + 7, boxY + 7, boxW - 14, boxH - 14, 7);
      octx.strokeStyle = 'rgba(255, 232, 162, 0.42)';
      octx.lineWidth = 1;
      octx.stroke();
      octx.restore();

      const cx = bxPos + boxW / 2;
      octx.textAlign = 'center';
      octx.fillStyle = '#F7D572';
      octx.font = '700 15px "Cinzel", Georgia, serif';
      octx.fillText(roleLabel, cx, boxY + 38);

      const ruleGrad = octx.createLinearGradient(cx - 50, 0, cx + 50, 0);
      ruleGrad.addColorStop(0, 'rgba(247, 213, 114, 0)');
      ruleGrad.addColorStop(0.5, 'rgba(247, 213, 114, 0.86)');
      ruleGrad.addColorStop(1, 'rgba(247, 213, 114, 0)');
      octx.strokeStyle = ruleGrad;
      octx.lineWidth = 1.4;
      octx.beginPath();
      octx.moveTo(cx - 50, boxY + 52);
      octx.lineTo(cx + 50, boxY + 52);
      octx.stroke();

      drawFittedSingleLine(
        name,
        cx,
        boxY + 102,
        boxW - 44,
        32,
        20,
        '700 {size}px "Libre Baskerville", "Cormorant Garamond", Georgia, serif',
        '#FFF8E6'
      );

      const phoneStr = phone ? `+91 ${phone}` : '—';
      octx.font = '600 20px "Montserrat", sans-serif';
      const phoneW = octx.measureText(phoneStr).width;
      const iconGap = 24;
      const totalPhoneW = iconGap + phoneW;
      const phoneStartX = cx - totalPhoneW / 2;
      if (phone) {
        drawPhoneHandsetIcon(phoneStartX + 7, boxY + 139);
      }
      octx.textAlign = 'left';
      octx.fillStyle = '#FCE9BD';
      octx.fillText(phoneStr, phone ? phoneStartX + iconGap : cx - phoneW / 2, boxY + 146);
      octx.textAlign = 'center';
    };

    drawDelegatePlate(contentLeft, '✦  CONTINGENT LEADER (CL)', data.clName, data.clPhone);
    drawDelegatePlate(contentLeft + boxW + boxGap, '✦  ASSISTANT LEADER (ACL)', data.aclName, data.aclPhone);

    // 8.5 Open Integrated Bold Straight Date Typography (Directly on Metallic Gold, Zero Box)
    const dateBandCenterY = 666;
    const dateText = '1 9 T H   D E C E M B E R   2 0 2 6';
    octx.font = '900 34px "Cinzel", Georgia, serif';
    const dateTextW = octx.measureText(dateText).width;
    const dateFlankOffset = dateTextW / 2 + 54;

    const dateRuleL = octx.createLinearGradient(contentLeft + 20, 0, contentCenterX - dateFlankOffset, 0);
    dateRuleL.addColorStop(0, 'rgba(88, 50, 6, 0)');
    dateRuleL.addColorStop(1, 'rgba(88, 50, 6, 0.62)');
    octx.strokeStyle = dateRuleL;
    octx.lineWidth = 1.5;
    octx.beginPath();
    octx.moveTo(contentLeft + 20, dateBandCenterY - 2);
    octx.lineTo(contentCenterX - dateFlankOffset, dateBandCenterY - 2);
    octx.stroke();

    const dateRuleR = octx.createLinearGradient(contentCenterX + dateFlankOffset, 0, contentRight - 20, 0);
    dateRuleR.addColorStop(0, 'rgba(88, 50, 6, 0.62)');
    dateRuleR.addColorStop(1, 'rgba(88, 50, 6, 0)');
    octx.strokeStyle = dateRuleR;
    octx.beginPath();
    octx.moveTo(contentCenterX + dateFlankOffset, dateBandCenterY - 2);
    octx.lineTo(contentRight - 20, dateBandCenterY - 2);
    octx.stroke();

    octx.fillStyle = '#7D0D20';
    octx.font = '700 20px "Cinzel", Georgia, serif';
    octx.textAlign = 'center';
    octx.fillText('✦', contentCenterX - dateFlankOffset + 22, dateBandCenterY + 5);
    octx.fillText('✦', contentCenterX + dateFlankOffset - 22, dateBandCenterY + 5);

    const dateGrad = octx.createLinearGradient(0, dateBandCenterY - 26, 0, dateBandCenterY + 14);
    dateGrad.addColorStop(0, '#8E1025');
    dateGrad.addColorStop(0.52, '#520613');
    dateGrad.addColorStop(1, '#260208');
    octx.save();
    octx.shadowColor = 'rgba(255, 240, 176, 0.8)';
    octx.shadowBlur = 0;
    octx.shadowOffsetY = 2;
    octx.fillStyle = dateGrad;
    octx.font = '900 34px "Cinzel", Georgia, serif';
    octx.fillText(dateText, contentCenterX, dateBandCenterY + 10);
    octx.restore();

    // 9. 3-Column Enlarged Conclave Logistics Strip with Circular Gold Icons
    const logY = 736;
    const colW = contentWidth / 3;
    const logDiv1 = contentLeft + colW;
    const logDiv2 = contentLeft + colW * 2;

    octx.strokeStyle = 'rgba(88, 50, 6, 0.48)';
    octx.lineWidth = 1.6;
    octx.beginPath();
    octx.moveTo(logDiv1, logY - 12);
    octx.lineTo(logDiv1, logY + 106);
    octx.moveTo(logDiv2, logY - 12);
    octx.lineTo(logDiv2, logY + 106);
    octx.stroke();

    const drawCircularBadge = (cx, cy, iconType) => {
      octx.save();
      octx.fillStyle = 'rgba(255, 244, 200, 0.65)';
      octx.beginPath();
      octx.arc(cx, cy, 20, 0, Math.PI * 2);
      octx.fill();
      octx.strokeStyle = '#593305';
      octx.lineWidth = 2;
      octx.stroke();

      octx.strokeStyle = '#2D0B10';
      octx.lineWidth = 2;
      octx.beginPath();
      if (iconType === 'pin') {
        octx.arc(cx, cy - 2.5, 6.5, Math.PI, 0);
        octx.lineTo(cx, cy + 9.5);
        octx.closePath();
        octx.stroke();
        octx.beginPath();
        octx.arc(cx, cy - 2.5, 2.4, 0, Math.PI * 2);
      } else if (iconType === 'hanger') {
        octx.arc(cx, cy - 6, 3, Math.PI, 0);
        octx.moveTo(cx, cy - 3);
        octx.lineTo(cx - 9.5, cy + 5);
        octx.lineTo(cx + 9.5, cy + 5);
        octx.closePath();
      } else {
        octx.moveTo(cx, cy - 9.5);
        octx.lineTo(cx + 3, cy - 3);
        octx.lineTo(cx + 9.5, cy);
        octx.lineTo(cx + 3, cy + 3);
        octx.lineTo(cx, cy + 9.5);
        octx.lineTo(cx - 3, cy + 3);
        octx.lineTo(cx - 9.5, cy);
        octx.lineTo(cx - 3, cy - 3);
        octx.closePath();
      }
      octx.stroke();
      octx.restore();
    };

    const logisticsCols = [
      { cx: contentLeft + colW * 0.5, icon: 'pin', label: 'VENUE', l1: 'Ground Floor Seminar Hall,', l2: 'TSPDC' },
      { cx: contentLeft + colW * 1.5, icon: 'hanger', label: 'DRESS CODE', l1: 'Met Gala Couture', l2: '(Mandatory)' },
      { cx: contentLeft + colW * 2.5, icon: 'spark', label: 'ENTITLEMENT', l1: '2 VIP Passes • Table Reserved', l2: '' }
    ];

    logisticsCols.forEach((col) => {
      octx.font = '700 19.5px "Cinzel", Georgia, serif';
      const lblW = octx.measureText(col.label).width;
      const headW = 42 + 10 + lblW;
      const badgeCX = col.cx - headW / 2 + 20;
      drawCircularBadge(badgeCX, logY + 9, col.icon);

      octx.textAlign = 'left';
      octx.fillStyle = '#24090C';
      octx.fillText(col.label, badgeCX + 29, logY + 16);

      octx.textAlign = 'center';
      octx.fillStyle = '#160507';
      octx.font = '600 22.5px "Montserrat", sans-serif';
      octx.fillText(col.l1, col.cx, logY + 58);
      if (col.l2) {
        octx.fillText(col.l2, col.cx, logY + 89);
      }
    });

    // 10. Enlarged Bottom Motto Line Flanked by Horizontal Rules
    const mottoY = 958;
    const mottoText = 'A   N I G H T   O F   F A S H I O N   •   C U L T U R E   •   D I S T I N C T I O N';
    octx.textAlign = 'center';
    octx.fillStyle = '#260D11';
    octx.font = '700 17.5px "Cinzel", Georgia, serif';
    octx.fillText(mottoText, contentCenterX, mottoY);

    const mottoHalfW = octx.measureText(mottoText).width / 2 + 22;
    octx.strokeStyle = 'rgba(92, 58, 18, 0.45)';
    octx.lineWidth = 1.4;
    octx.beginPath();
    octx.moveTo(contentLeft, mottoY - 5);
    octx.lineTo(contentCenterX - mottoHalfW, mottoY - 5);
    octx.moveTo(contentCenterX + mottoHalfW, mottoY - 5);
    octx.lineTo(contentRight, mottoY - 5);
    octx.stroke();

    // Die-Cut Scalloped Edge Notches (Top Layer to Match Ticket Die-Cut Silhouette)
    const drawSideNotch = (nx) => {
      octx.save();
      octx.beginPath();
      octx.ellipse(nx, H / 2, 18, 30, 0, 0, Math.PI * 2);
      octx.fillStyle = '#0B0709';
      octx.fill();
      octx.strokeStyle = '#F6D265';
      octx.lineWidth = 3;
      octx.stroke();
      octx.restore();
    };
    drawSideNotch(0);
    drawSideNotch(W);

    const blob = await canvasToPngBlob(offscreen);
    const filename = `SAMANVAY-2027-VIP-PASS-${data.refId}.png`;
    clearCachedPassExport();
    const objectUrl = URL.createObjectURL(blob);
    cachedPassExport = { refId: data.refId, blob, url: objectUrl, filename };
    return cachedPassExport;
  }

  async function handleDownloadPngClick(triggerBtn) {
    const data = getActiveDelegationData();
    if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) {
      showTicketFeedback('VIP Pass can only be exported after accreditation confirmation.', 'error');
      return;
    }

    const activeBtn = triggerBtn || downloadPngBtn;
    const btnSpan = activeBtn ? activeBtn.querySelector('span') : null;
    const originalText = btnSpan ? btnSpan.textContent : 'Download VIP Pass (PNG)';

    if (btnSpan) btnSpan.textContent = 'Crafting VIP Pass...';
    if (activeBtn) activeBtn.disabled = true;
    showTicketFeedback('Rendering high-resolution 1600×1040 Golden Invite Pass...', 'info');

    try {
      const exported = await generatePassPngExport(data);
      triggerBlobDownload(exported.blob, exported.filename);
      if (btnSpan) btnSpan.textContent = 'Pass Downloaded ✓';
      showTicketFeedback(`Saved ${exported.filename} (1600×1040 Landscape Golden Pass).`, 'success');
      setTimeout(() => {
        if (btnSpan) btnSpan.textContent = originalText;
        if (activeBtn) activeBtn.disabled = false;
      }, 2400);
    } catch (err) {
      console.error('Error generating pass PNG:', err);
      if (btnSpan) btnSpan.textContent = 'Retry Download';
      showTicketFeedback('Could not generate PNG automatically. Try "Save / Preview Pass".', 'error');
      setTimeout(() => {
        if (btnSpan) btnSpan.textContent = originalText;
        if (activeBtn) activeBtn.disabled = false;
      }, 2500);
    }
  }

  if (downloadPngBtn) {
    downloadPngBtn.addEventListener('click', () => handleDownloadPngClick(downloadPngBtn));
  }

  // Save / Preview Pass Modal + Mobile Web Share API
  function closePassPreviewModal() {
    if (passPreviewModal) {
      passPreviewModal.hidden = true;
      document.body.style.overflow = '';
    }
  }

  if (closePassPreviewBtn) {
    closePassPreviewBtn.addEventListener('click', closePassPreviewModal);
  }
  if (passPreviewBackdrop) {
    passPreviewBackdrop.addEventListener('click', closePassPreviewModal);
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && passPreviewModal && !passPreviewModal.hidden) {
      closePassPreviewModal();
    }
  });

  if (saveShareBtn) {
    saveShareBtn.addEventListener('click', async () => {
      const data = getActiveDelegationData();
      if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) {
        showTicketFeedback('VIP Pass preview is available after registration confirmation.', 'error');
        return;
      }

      const btnSpan = saveShareBtn.querySelector('span');
      const originalText = btnSpan ? btnSpan.textContent : 'Save / Preview Pass';
      if (btnSpan) btnSpan.textContent = 'Preparing Preview...';
      saveShareBtn.disabled = true;

      try {
        const exported = await generatePassPngExport(data);
        if (passPreviewImg) {
          passPreviewImg.src = exported.url;
        }

        // Check Web Share API Level 2 file sharing support (Android Chrome / iOS Safari)
        let canShareFile = false;
        if (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' && typeof File !== 'undefined') {
          try {
            const testFile = new File([exported.blob], exported.filename, { type: 'image/png' });
            canShareFile = navigator.canShare({ files: [testFile] });
          } catch (_) {
            canShareFile = false;
          }
        }
        if (modalNativeShareBtn) {
          modalNativeShareBtn.hidden = !canShareFile;
        }

        if (passPreviewModal) {
          passPreviewModal.hidden = false;
          document.body.style.overflow = 'hidden';
        }
        showTicketFeedback('High-resolution landscape pass preview ready.', 'success');
      } catch (err) {
        console.error('Error opening pass preview:', err);
        showTicketFeedback('Failed to render pass preview. Please try again.', 'error');
      } finally {
        if (btnSpan) btnSpan.textContent = originalText;
        saveShareBtn.disabled = false;
      }
    });
  }

  if (modalDownloadPngBtn) {
    modalDownloadPngBtn.addEventListener('click', () => handleDownloadPngClick(modalDownloadPngBtn));
  }

  if (modalNativeShareBtn) {
    modalNativeShareBtn.addEventListener('click', async () => {
      const data = getActiveDelegationData();
      if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) return;
      try {
        const exported = await generatePassPngExport(data);
        const shareFile = new File([exported.blob], exported.filename, { type: 'image/png' });
        await navigator.share({
          title: `SAMANVAY 2027 VIP Pass — ${data.refId}`,
          text: `Official Met Gala CL Meet VIP Pass for ${data.college} (${data.refId})`,
          files: [shareFile]
        });
        showTicketFeedback('VIP Pass shared / saved via device sheet ✓', 'success');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        console.error('Native share failed:', err);
        showTicketFeedback('Device share cancelled or unavailable. Use Download PNG instead.', 'info');
      }
    });
  }

  // Add to Calendar (.ics) with standard RFC 5545 escaping & safe DOM attachment
  function escapeIcsText(val) {
    return String(val || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  if (downloadIcsBtn) {
    downloadIcsBtn.addEventListener('click', () => {
      const data = getActiveDelegationData();
      if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) {
        showTicketFeedback('Calendar invite is available after registration confirmation.', 'error');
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
          `UID:samanvay-2027-${data.refId}@tspdc.in`,
          'DTSTAMP:20261210T000000Z',
          'DTSTART:20261219T050000Z',
          'DTEND:20261219T100000Z',
          'SUMMARY:SAMANVAY 2027: The Met Gala — CL Meet',
          `DESCRIPTION:${escapeIcsText(`Official VIP Contingent Accreditation for ${data.college}. Credential Ref: ${data.refId}. Conclave Date: 19th December 2026. Sartorial Mandate: Elegant Met Gala Themed Outfit. Venue: Ground Floor Seminar Hall, TSPDC Kandivali (West), Mumbai.`)}`,
          'LOCATION:Ground Floor Seminar Hall\\, Thakur Specialized Degree College\\, Kandivali (West)\\, Mumbai',
          'STATUS:CONFIRMED',
          'END:VEVENT',
          'END:VCALENDAR'
        ].join('\r\n');

        const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
        triggerBlobDownload(blob, `Samanvay-2027-CL-Meet-${data.refId}.ics`, 15000);

        if (btnSpan) btnSpan.textContent = 'Calendar Event Saved ✓';
        showTicketFeedback('Calendar event (.ics) downloaded ✓', 'success');
        setTimeout(() => {
          if (btnSpan) btnSpan.textContent = originalText;
        }, 2500);
      } catch (err) {
        console.error('Error generating calendar file:', err);
        showTicketFeedback('Unable to generate calendar file. Please retry.', 'error');
      }
    });
  }

  // WhatsApp Share with single-trigger navigation (prevents noopener null double-open)
  if (shareWhatsAppBtn) {
    shareWhatsAppBtn.addEventListener('click', () => {
      const data = getActiveDelegationData();
      if (!data || currentRegistrationState !== RegistrationState.CONFIRMED) {
        showTicketFeedback('WhatsApp share is available after registration confirmation.', 'error');
        return;
      }
      const btnSpan = shareWhatsAppBtn.querySelector('span');
      const originalText = btnSpan ? btnSpan.textContent : 'Share on WhatsApp';

      try {
        const text = encodeURIComponent(
          `🏛️ *SAMANVAY 2027: THE MET GALA — CL MEET*\n` +
          `Accreditation Confirmed for *${data.college}*!\n\n` +
          `✦ *Credential Ref:* ${data.refId}\n` +
          `✦ *Contingent Leader:* ${data.clName}\n` +
          `✦ *Assistant Leader:* ${data.aclName}\n\n` +
          `📅 *Date:* 19th December 2026\n` +
          `👔 *Dress Code:* Elegant Met Gala Themed Outfit (Mandatory)\n` +
          `📍 *Venue:* Ground Floor Seminar Hall, Thakur Specialized Degree College, Kandivali (W), Mumbai\n` +
          `🎫 *Entitlement:* 2 Official VIP Passes\n\n` +
          `Presented by Thakur Specialized Degree College.`
        );

        const waUrl = `https://wa.me/?text=${text}`;
        const link = document.createElement('a');
        link.style.display = 'none';
        link.href = waUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          if (link.parentNode) link.parentNode.removeChild(link);
        }, 500);

        if (btnSpan) btnSpan.textContent = 'Opening WhatsApp ✓';
        showTicketFeedback('WhatsApp share sheet opened ✓', 'success');
        setTimeout(() => {
          if (btnSpan) btnSpan.textContent = originalText;
        }, 2400);
      } catch (err) {
        console.error('Error sharing on WhatsApp:', err);
        showTicketFeedback('Unable to launch WhatsApp. Please try again.', 'error');
      }
    });
  }

  // Register Another Delegation (Clean State & UI Reset)
  if (resetRegistrationBtn) {
    resetRegistrationBtn.addEventListener('click', () => {
      try {
        sessionStorage.removeItem('samanvay_confirmed_registration');
        sessionStorage.removeItem(DRAFT_KEY);
      } catch (_) {}

      confirmedRegistration = null;
      activeIdempotencyKey = null;
      currentRegistrationState = RegistrationState.IDLE;
      clearCachedPassExport();
      closePassPreviewModal();

      enableTicketActions(false);
      if (ticketRefId) ticketRefId.textContent = '—';
      if (ticketCollegeDisplay) ticketCollegeDisplay.textContent = '—';
      if (ticketClDisplay) ticketClDisplay.textContent = '—';
      if (ticketClPhoneDisplay) ticketClPhoneDisplay.textContent = '—';
      if (ticketAclDisplay) ticketAclDisplay.textContent = '—';
      if (ticketAclPhoneDisplay) ticketAclPhoneDisplay.textContent = '—';

      if (rsvpForm) rsvpForm.reset();
      [collegeInput, clNameInput, clPhoneInput, aclNameInput, aclPhoneInput, clPhotoInput, aclPhotoInput].forEach((inp) => {
        if (inp) clearError(inp.id);
      });
      if (clPhotoDropzone) clPhotoDropzone.classList.remove('has-file', 'has-error');
      if (aclPhotoDropzone) aclPhotoDropzone.classList.remove('has-file', 'has-error');
      if (clPreviewThumb) clPreviewThumb.removeAttribute('src');
      if (aclPreviewThumb) aclPreviewThumb.removeAttribute('src');
      if (passPreviewImg) passPreviewImg.removeAttribute('src');
      if (clPreviewStrip) clPreviewStrip.style.display = 'none';
      if (clDropzoneContent) clDropzoneContent.style.display = 'flex';
      if (aclPreviewStrip) aclPreviewStrip.style.display = 'none';
      if (aclDropzoneContent) aclDropzoneContent.style.display = 'flex';
      if (globalError) {
        globalError.style.display = 'none';
        globalError.textContent = '';
      }
      if (btnBackToStep3) btnBackToStep3.disabled = false;
      if (submitBtn) {
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
        const btnTextEl = submitBtn.querySelector('.btn-text');
        if (btnTextEl) {
          btnTextEl.textContent = btnTextEl.dataset.original || 'Confirm Registration & Issue VIP Pass';
        }
      }

      updatePlaceCard();
      showStep(1);
      if (rsvpFlipper) rsvpFlipper.classList.remove('flipped');
      const rsvpSectionEl = document.getElementById('rsvp-section');
      if (rsvpSectionEl) {
        rsvpSectionEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }

});
