(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STORAGE_KEY = 'ujwal_portfolio_v2';
  const PASS_HASH_KEY = 'ujwal_owner_hash_v1';
  const GH_TOKEN_KEY = 'ujwal_gh_token_v1';
  const GH_REPO = 'ujinex-510/ujwal-portfolio';
  // Default SHA-256 of "UJINEX-510"
  const DEFAULT_PASS_HASH = '361b723911e7ea8492e13856e71151c751889b910835a202989e081cee528e0a';

  // -------------------------------------------------------
  // 1. TOPOGRAPHIC CONTOUR BACKGROUND
  // -------------------------------------------------------
  const contourImg = document.getElementById('contour-img');
  if (contourImg && window.CONTOUR_SVG_DATA_URI) {
    contourImg.src = window.CONTOUR_SVG_DATA_URI;
  }

  // -------------------------------------------------------
  // 2. DATA STORE (DEFAULT + LOCALSTORAGE + OPTIONAL JSON)
  // -------------------------------------------------------
  function cloneDefault() {
    return JSON.parse(JSON.stringify(window.DEFAULT_PORTFOLIO_DATA));
  }

  function normalizeData(raw) {
    const base = cloneDefault();
    const merged = { ...base, ...(raw && typeof raw === 'object' ? raw : {}) };
    if (!Array.isArray(merged.education)) merged.education = base.education;
    if (!Array.isArray(merged.wardrobe)) merged.wardrobe = base.wardrobe;
    if (!Array.isArray(merged.projects)) merged.projects = base.projects;
    if (!Array.isArray(merged.hackathons)) merged.hackathons = base.hackathons;
    if (!Array.isArray(merged.certifications)) merged.certifications = base.certifications;
    if (!Array.isArray(merged.galleryItems)) {
      merged.galleryItems = Array.isArray(merged.linkedinPosts) ? merged.linkedinPosts : base.galleryItems;
    }
    return merged;
  }

  let portfolioData = cloneDefault();
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      portfolioData = normalizeData(JSON.parse(saved));
    }
  } catch (_) {}

  // Optionally pick up deployed portfolio-data.json if no local edits exist
  if (!localStorage.getItem(STORAGE_KEY) && location.protocol.startsWith('http')) {
    fetch('portfolio-data.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json && typeof json === 'object') {
          portfolioData = normalizeData(json);
          renderAllSections();
          syncLinkedInFeed();
        }
      })
      .catch(() => {});
  } else {
    setTimeout(syncLinkedInFeed, 50);
  }

  function toLinkedInEmbedUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    if (val.includes('linkedin.com/embed/feed/update/')) return val;
    const urnMatch = val.match(/urn:li:(activity|share|ugcPost):\d+/i);
    if (urnMatch) return `https://www.linkedin.com/embed/feed/update/${urnMatch[0]}`;
    const actMatch = val.match(/(activity|share|ugcPost)[:-](\d{10,})/i);
    if (actMatch) return `https://www.linkedin.com/embed/feed/update/urn:li:${actMatch[1].toLowerCase() === 'ugcpost' ? 'ugcPost' : actMatch[1].toLowerCase()}:${actMatch[2]}`;
    return '';
  }

  function parseRssXmlItems(xmlText) {
    try {
      const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
      const items = Array.from(doc.querySelectorAll('item, entry'));
      return items.map((node) => {
        const title = node.querySelector('title')?.textContent?.trim() || 'LinkedIn Update';
        const linkEl = node.querySelector('link');
        const url = linkEl?.getAttribute('href') || linkEl?.textContent?.trim() || '';
        const date = node.querySelector('pubDate, published, updated')?.textContent?.trim() || 'LINKEDIN SYNC';
        const rawDesc = node.querySelector('description, summary, content')?.textContent || '';
        const excerpt = rawDesc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
        const enc = node.querySelector('enclosure[url], media\\:content[url]')?.getAttribute('url') || '';
        return { title, url, date, excerpt, image: enc };
      });
    } catch (_) {
      return [];
    }
  }

  function syncLinkedInFeed() {
    const syncUrl = String(portfolioData.linkedinSyncUrl || '').trim();
    const statusEl = document.getElementById('linkedin-sync-status');
    if (!syncUrl) {
      if (statusEl) {
        statusEl.innerHTML = 'Linked to <strong>linkedin.com/in/ujjwal-sinha-803a1a428</strong> — paste any LinkedIn post URL in Owner Studio to embed it live, or connect an automated RSS/JSON feed in Sync Settings.';
      }
      return { ok: true, msg: '' };
    }

    // If user pasted an individual LinkedIn post URL into Sync Settings, embed it directly!
    const directEmbed = toLinkedInEmbedUrl(syncUrl);
    if (directEmbed) {
      const exists = portfolioData.galleryItems.some((x) => x.postUrl === syncUrl || x.embedUrl === directEmbed);
      if (!exists) {
        portfolioData.galleryItems.unshift({
          id: 'gal-' + Date.now(),
          category: 'HACKATHONS',
          date: 'LINKEDIN POST',
          title: 'LinkedIn Post Dispatch',
          excerpt: 'Embedded directly from LinkedIn.',
          tags: ['#LinkedIn'],
          image: '',
          embedUrl: directEmbed,
          postUrl: syncUrl
        });
        saveData();
      }
      if (statusEl) statusEl.textContent = 'LinkedIn post URL embedded in Gallery ✓';
      return Promise.resolve({ ok: true, msg: 'LinkedIn post URL embedded directly in Gallery ✓' });
    }

    // Detect raw LinkedIn profile URL (which browsers cannot scrape directly due to LinkedIn auth/CORS)
    if (/^https?:\/\/(www\.)?linkedin\.com\//i.test(syncUrl)) {
      const msg = 'LinkedIn blocks direct browser scraping of profile pages. Paste a Make/Zapier/RSS.app JSON/RSS feed URL here, OR paste a specific LinkedIn post URL in "+ MEMORY / GALLERY".';
      if (statusEl) statusEl.textContent = msg;
      return Promise.resolve({ ok: false, msg });
    }

    if (statusEl) statusEl.textContent = 'Syncing LinkedIn feed...';
    return fetch(syncUrl)
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const text = await r.text();
        const trimmed = text.trim();
        if (trimmed.startsWith('<')) return parseRssXmlItems(trimmed);
        const json = JSON.parse(trimmed);
        return Array.isArray(json) ? json : (Array.isArray(json?.items) ? json.items : []);
      })
      .then((rows) => {
        if (!rows.length) {
          const msg = 'Feed reached, but 0 posts were returned.';
          if (statusEl) statusEl.textContent = msg;
          return { ok: true, msg };
        }
        const existingUrls = new Set(portfolioData.galleryItems.map((x) => x.postUrl));
        let added = 0;
        rows.forEach((item, i) => {
          const postUrl = item.url || item.link || item.postUrl || '';
          if (!postUrl || existingUrls.has(postUrl)) return;
          existingUrls.add(postUrl);
          portfolioData.galleryItems.unshift({
            id: 'sync-' + Date.now() + '-' + i,
            category: 'MEMORIES',
            date: String(item.date || item.pubDate || 'LINKEDIN SYNC').slice(0, 24),
            title: item.title || 'LinkedIn Update',
            excerpt: item.excerpt || item.description || item.content || '',
            tags: Array.isArray(item.tags) ? item.tags : ['#LinkedIn'],
            image: item.image || item.thumbnail || '',
            embedUrl: toLinkedInEmbedUrl(postUrl),
            postUrl
          });
          added++;
        });
        if (added > 0) saveData();
        const msg = `Auto-sync active (${rows.length} feed items checked, ${added} new).`;
        if (statusEl) statusEl.textContent = msg;
        return { ok: true, msg };
      })
      .catch(() => {
        const msg = 'Feed could not be fetched from browser (check that the URL returns CORS-enabled JSON or RSS XML).';
        if (statusEl) statusEl.textContent = msg;
        return { ok: false, msg };
      });
  }

  let lastSaveError = '';
  function saveData() {
    lastSaveError = '';
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolioData));
    } catch (err) {
      lastSaveError = 'Browser storage is full — photo may be too large to persist across reloads. Use "PUBLISH TO GITHUB ↑" or "EXPORT JSON ⤓" to save permanently.';
    }
    renderAllSections();
    return !lastSaveError;
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // -------------------------------------------------------
  // 3. OPENING LOADER + HORIZONTAL SLICE-GLITCH WIPE
  // -------------------------------------------------------
  const loader = document.getElementById('loader');
  const slicesWrap = document.getElementById('loader-slices');
  const loaderBar = document.getElementById('loader-bar');
  const loaderPct = document.getElementById('loader-pct');

  function runLoader() {
    if (!loader || prefersReducedMotion) {
      if (loader) loader.classList.add('is-done');
      return;
    }

    const sliceCount = 12;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < sliceCount; i++) {
      const slice = document.createElement('div');
      slice.className = 'loader-slice';
      const dir = i % 2 === 0 ? '108%' : '-108%';
      const delay = (i * 23) % 240;
      slice.style.setProperty('--wipe-dir', dir);
      slice.style.transitionDelay = `${delay}ms`;
      frag.appendChild(slice);
    }
    slicesWrap.appendChild(frag);

    const start = performance.now();
    const duration = 560;

    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const pct = Math.round(t * 100);
      loaderBar.style.width = `${pct}%`;
      loaderPct.textContent = String(pct).padStart(3, '0') + '%';
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        loader.classList.add('is-wiping');
        setTimeout(() => {
          loader.classList.add('is-done');
        }, 780);
      }
    }
    requestAnimationFrame(tick);
  }
  runLoader();

  // -------------------------------------------------------
  // 4. MAGNETIC REPEL PARALLAX (HERO ELEMENTS EXCEPT PORTRAIT)
  // -------------------------------------------------------
  const repelItems = Array.from(document.querySelectorAll('.repel')).map((el) => ({
    el,
    strength: parseFloat(el.dataset.repel || '12'),
    cx: 0,
    cy: 0
  }));

  const teleCoords = document.getElementById('tele-coords');
  let targetNx = 0;
  let targetNy = 0;

  if (!prefersReducedMotion) {
    window.addEventListener('pointermove', (e) => {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      targetNx = (e.clientX / vw) * 2 - 1;
      targetNy = (e.clientY / vh) * 2 - 1;
      if (teleCoords) {
        teleCoords.textContent = `${targetNx.toFixed(2)} , ${targetNy.toFixed(2)}`;
      }
    }, { passive: true });

    window.addEventListener('pointerleave', () => {
      targetNx = 0;
      targetNy = 0;
    });

    function animateRepel() {
      const active = window.innerWidth >= 768 && window.scrollY < window.innerHeight;
      for (const item of repelItems) {
        const goalX = active ? -targetNx * item.strength : 0;
        const goalY = active ? -targetNy * item.strength : 0;
        item.cx += (goalX - item.cx) * 0.11;
        item.cy += (goalY - item.cy) * 0.11;
        item.el.style.transform = `translate3d(${item.cx.toFixed(2)}px, ${item.cy.toFixed(2)}px, 0)`;
      }
      requestAnimationFrame(animateRepel);
    }
    requestAnimationFrame(animateRepel);
  }

  // -------------------------------------------------------
  // 5. UNMASK TRAIL ENGINE (WEBGL + 2D FALLBACK, 1:1 HOODIE)
  // -------------------------------------------------------
  const portraitBox = document.getElementById('portrait-box');
  const canvas = document.getElementById('unmask-canvas');
  const fallbackImg = document.getElementById('portrait-fallback');
  const maskToggleBtn = document.getElementById('mask-toggle');
  const maskStateLabel = document.getElementById('mask-state-label');
  const teleStatus = document.getElementById('tele-status');

  let staticUnmasked = false;

  function setStaticUnmask(flag) {
    staticUnmasked = flag;
    if (maskStateLabel) maskStateLabel.textContent = staticUnmasked ? 'REVEAL' : 'TRAIL';
    if (maskToggleBtn) maskToggleBtn.classList.toggle('is-active', staticUnmasked);
    if (fallbackImg) {
      fallbackImg.src = staticUnmasked ? 'assets/ujwal-unmasked.png' : 'assets/ujwal-masked.png';
    }
    if (teleStatus) {
      teleStatus.textContent = staticUnmasked ? 'STATIC // UNMASKED' : 'READY // MASKED';
    }
  }

  if (maskToggleBtn) {
    maskToggleBtn.addEventListener('click', () => setStaticUnmask(!staticUnmasked));
  }

  if (!prefersReducedMotion && canvas && portraitBox) {
    const imgA = new Image();
    const imgB = new Image();
    imgA.crossOrigin = 'anonymous';
    imgB.crossOrigin = 'anonymous';

    let loadedCount = 0;
    const onLoadOne = () => {
      loadedCount++;
      if (loadedCount === 2) initUnmaskRenderer(imgA, imgB);
    };
    imgA.onload = onLoadOne;
    imgB.onload = onLoadOne;
    imgA.src = 'assets/ujwal-masked.png';
    imgB.src = 'assets/ujwal-unmasked.png';
  }

  function initUnmaskRenderer(imgA, imgB) {
    const TW = 256;
    const TH = 256;
    const trailCanvas = document.createElement('canvas');
    trailCanvas.width = TW;
    trailCanvas.height = TH;
    const tCtx = trailCanvas.getContext('2d');

    let isPointerInside = false;
    let lastPt = null;
    let pointerActiveUntil = 0;

    function stampBlob(u, v, radiusPx = 36) {
      const cx = u * TW;
      const cy = v * TH;
      const grad = tCtx.createRadialGradient(cx, cy, radiusPx * 0.12, cx, cy, radiusPx);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.58)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      tCtx.globalCompositeOperation = 'lighter';
      tCtx.fillStyle = grad;
      tCtx.beginPath();
      tCtx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
      tCtx.fill();
    }

    function paintSegment(u, v) {
      if (lastPt) {
        const dx = u - lastPt.u;
        const dy = v - lastPt.v;
        const dist = Math.hypot(dx * TW, dy * TH);
        const steps = Math.max(1, Math.min(24, Math.ceil(dist / 7)));
        for (let i = 1; i <= steps; i++) {
          const s = i / steps;
          stampBlob(lastPt.u + dx * s, lastPt.v + dy * s, 34);
        }
      } else {
        stampBlob(u, v, 38);
      }
      lastPt = { u, v };
      pointerActiveUntil = performance.now() + 850;
    }

    function pointerToUV(e) {
      const r = portraitBox.getBoundingClientRect();
      return {
        u: (e.clientX - r.left) / (r.width || 1),
        v: (e.clientY - r.top) / (r.height || 1)
      };
    }

    portraitBox.addEventListener('pointerenter', (e) => {
      isPointerInside = true;
      lastPt = null;
      const { u, v } = pointerToUV(e);
      paintSegment(u, v);
    });
    portraitBox.addEventListener('pointermove', (e) => {
      isPointerInside = true;
      const { u, v } = pointerToUV(e);
      paintSegment(u, v);
    });
    portraitBox.addEventListener('pointerdown', (e) => {
      isPointerInside = true;
      lastPt = null;
      const { u, v } = pointerToUV(e);
      paintSegment(u, v);
    });
    portraitBox.addEventListener('pointerleave', () => {
      isPointerInside = false;
      lastPt = null;
    });
    portraitBox.addEventListener('pointerup', () => {
      lastPt = null;
    });

    let glMode = false;
    try {
      const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true });
      if (gl) glMode = setupWebGL(gl, imgA, imgB, trailCanvas);
    } catch (_) {
      glMode = false;
    }

    const ctx2d = !glMode ? canvas.getContext('2d') : null;
    const maskWork = !glMode ? document.createElement('canvas') : null;
    const mwCtx = maskWork ? maskWork.getContext('2d') : null;
    const rimWork = !glMode ? document.createElement('canvas') : null;
    const rwCtx = rimWork ? rimWork.getContext('2d') : null;

    function syncSize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(portraitBox.clientWidth * dpr));
      const h = Math.max(1, Math.round(portraitBox.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        if (maskWork) { maskWork.width = w; maskWork.height = h; }
        if (rimWork) { rimWork.width = w; rimWork.height = h; }
      }
    }
    syncSize();
    window.addEventListener('resize', syncSize);
    portraitBox.classList.add('has-canvas');

    let prevTime = performance.now();
    function frame(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const fadeAlpha = Math.min(1, dt / 0.36);
      tCtx.globalCompositeOperation = 'destination-out';
      tCtx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha.toFixed(4)})`;
      tCtx.fillRect(0, 0, TW, TH);

      const painting = !staticUnmasked && (isPointerInside || now < pointerActiveUntil);
      portraitBox.classList.toggle('is-painting', painting);
      if (teleStatus && !staticUnmasked) {
        teleStatus.textContent = painting ? 'UNMASKING // LIVE' : 'READY // MASKED';
      }

      if (glMode && glMode.draw) {
        glMode.draw(now * 0.001, staticUnmasked ? 1.0 : 0.0);
      } else if (ctx2d && mwCtx && rwCtx) {
        draw2DFallback(ctx2d, mwCtx, maskWork, rwCtx, rimWork, canvas, imgA, imgB, trailCanvas, staticUnmasked);
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function setupWebGL(gl, imgA, imgB, trailCanvas) {
    const vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        vUv.y = 1.0 - vUv.y;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;
    const fsSrc = `
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D uMasked;
      uniform sampler2D uUnmasked;
      uniform sampler2D uTrail;
      uniform float uTime;
      uniform float uForceReveal;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        vec4 colA = texture2D(uMasked, vUv);
        vec4 colB = texture2D(uUnmasked, vUv);
        float alpha = max(colA.a, colB.a);
        if (alpha < 0.01) discard;

        float trail = texture2D(uTrail, vUv).a;
        float n1 = noise(vUv * 14.0 + vec2(uTime * 0.7, -uTime * 0.55));
        float n2 = noise(vUv * 29.0 - vec2(uTime * 0.45, uTime * 0.65));
        float blob = (n1 * 0.65 + n2 * 0.35 - 0.5) * 0.24;

        float rawMask = clamp(trail + (trail > 0.02 ? blob : 0.0), 0.0, 1.0);
        float reveal = max(uForceReveal, smoothstep(0.22, 0.54, rawMask));

        float rimBand = smoothstep(0.14, 0.36, rawMask) * (1.0 - smoothstep(0.38, 0.66, rawMask));
        rimBand *= (1.0 - uForceReveal);

        vec3 baseRgb = mix(colA.rgb, colB.rgb, reveal);
        vec3 cherry = vec3(0.878, 0.192, 0.247);
        vec3 finalRgb = mix(baseRgb, cherry, clamp(rimBand * 1.15, 0.0, 0.92));
        gl_FragColor = vec4(finalRgb, alpha);
      }
    `;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return false;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;

    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    function createTex(unit, img) {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      return tex;
    }

    try {
      createTex(0, imgA);
      createTex(1, imgB);
    } catch (_) {
      return false;
    }

    const texTrail = gl.createTexture();
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, texTrail);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    gl.uniform1i(gl.getUniformLocation(prog, 'uMasked'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'uUnmasked'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'uTrail'), 2);
    const uTimeLoc = gl.getUniformLocation(prog, 'uTime');
    const uForceLoc = gl.getUniformLocation(prog, 'uForceReveal');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    return {
      draw(timeSec, forceReveal) {
        gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, texTrail);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trailCanvas);

        gl.uniform1f(uTimeLoc, timeSec);
        gl.uniform1f(uForceLoc, forceReveal);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }

  function draw2DFallback(ctx, mwCtx, maskWork, rcCtx, rimClip, outCanvas, imgA, imgB, trailCanvas, forceReveal) {
    const w = outCanvas.width;
    const h = outCanvas.height;
    ctx.clearRect(0, 0, w, h);

    if (forceReveal) {
      ctx.drawImage(imgB, 0, 0, w, h);
      return;
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(imgA, 0, 0, w, h);

    mwCtx.globalCompositeOperation = 'source-over';
    mwCtx.clearRect(0, 0, w, h);
    mwCtx.filter = 'drop-shadow(0 0 6px #E0313F)';
    mwCtx.drawImage(trailCanvas, 0, 0, w, h);
    mwCtx.filter = 'none';
    mwCtx.globalCompositeOperation = 'source-in';
    mwCtx.fillStyle = '#E0313F';
    mwCtx.fillRect(0, 0, w, h);

    rcCtx.globalCompositeOperation = 'source-over';
    rcCtx.clearRect(0, 0, w, h);
    rcCtx.drawImage(imgA, 0, 0, w, h);
    rcCtx.globalCompositeOperation = 'source-in';
    rcCtx.drawImage(maskWork, 0, 0, w, h);
    ctx.drawImage(rimClip, 0, 0, w, h);

    mwCtx.globalCompositeOperation = 'source-over';
    mwCtx.clearRect(0, 0, w, h);
    mwCtx.drawImage(trailCanvas, 0, 0, w, h);
    mwCtx.globalCompositeOperation = 'source-in';
    mwCtx.drawImage(imgB, 0, 0, w, h);
    ctx.drawImage(maskWork, 0, 0, w, h);
  }

  // -------------------------------------------------------
  // 6. DYNAMIC SECTION RENDERERS (WARDROBE, DOSSIER, HACKS, GALLERY)
  // -------------------------------------------------------
  let activeWardrobeFilter = 'ALL';
  let activeWardrobeId = 'w-python';
  let activeGalleryFilter = 'ALL';

  function renderAllSections() {
    renderHeroStats();
    renderWardrobe();
    renderDossier();
    renderHackathons();
    renderGallery();
    if (activeModule) openModule(activeModule);
  }

  function renderHeroStats() {
    const sh = document.getElementById('stat-hackathons');
    const sc = document.getElementById('stat-certs');
    const sp = document.getElementById('stat-projects');
    if (sh) sh.textContent = `${portfolioData.hackathons.length} HACKATHONS`;
    if (sc) sc.textContent = `${portfolioData.certifications.length} CERTS`;
    if (sp) sp.textContent = `${portfolioData.projects.length} DEPLOYED`;
  }

  function renderWardrobe() {
    const rack = document.getElementById('wardrobe-rack');
    const inspector = document.getElementById('wardrobe-inspector');
    const rackCount = document.getElementById('rack-count-label');
    if (!rack || !inspector) return;

    const items = portfolioData.wardrobe.filter(
      (g) => activeWardrobeFilter === 'ALL' || g.category === activeWardrobeFilter
    );
    if (rackCount) {
      rackCount.textContent = `LOADOUT: ${String(items.length).padStart(2, '0')} UNITS`;
    }

    if (!items.some((g) => g.id === activeWardrobeId) && items.length) {
      activeWardrobeId = items[0].id;
    }

    rack.innerHTML = items.map((g) => `
      <button
        type="button"
        class="garment-card ${g.id === activeWardrobeId ? 'is-selected' : ''}"
        data-garment-id="${esc(g.id)}"
      >
        <span class="garment-code">${esc(g.code)}</span>
        <h3 class="garment-title">${esc(g.title)}</h3>
        <p class="garment-sub">${esc(g.subtitle)}</p>
        <div class="garment-tags">
          ${(g.tags || []).map((t) => `<span class="garment-tag">${esc(t)}</span>`).join('')}
        </div>
      </button>
    `).join('');

    const sel = items.find((g) => g.id === activeWardrobeId) || items[0];
    if (sel) {
      let actionHtml = '';
      if (sel.actionType === 'link') {
        actionHtml = `<a class="btn-red" href="${esc(sel.actionTarget)}" target="_blank" rel="noopener noreferrer">${esc(sel.actionLabel)}</a>`;
      } else if (sel.actionType === 'scroll') {
        actionHtml = `<a class="btn-red" href="${esc(sel.actionTarget)}">${esc(sel.actionLabel)}</a>`;
      } else if (sel.actionType === 'cert') {
        actionHtml = `<button type="button" class="btn-red" data-inspect-cert-id="${esc(sel.actionTarget)}">${esc(sel.actionLabel)}</button>`;
      } else if (sel.actionType === 'unmask') {
        actionHtml = `<button type="button" class="btn-red" id="wardrobe-unmask-jump">${esc(sel.actionLabel)}</button>`;
      }

      inspector.innerHTML = `
        <div class="wi-info">
          <div class="wi-kicker">${esc(sel.code)} · ${esc(sel.category)}</div>
          <h3 class="wi-title">${esc(sel.title)} — ${esc(sel.subtitle)}</h3>
          <p class="wi-desc">${esc(sel.spec)}</p>
        </div>
        <div>${actionHtml}</div>
      `;
    }

    rack.querySelectorAll('[data-garment-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeWardrobeId = btn.dataset.garmentId;
        renderWardrobe();
      });
    });

    const certBtn = inspector.querySelector('[data-inspect-cert-id]');
    if (certBtn) {
      certBtn.addEventListener('click', () => {
        const c = portfolioData.certifications.find((x) => x.id === certBtn.dataset.inspectCertId);
        if (c) openLightbox(c.image, c.title, `${c.issuer} · ${c.date}`, c.verifyUrl);
      });
    }

    const unmaskJump = document.getElementById('wardrobe-unmask-jump');
    if (unmaskJump) {
      unmaskJump.addEventListener('click', () => {
        setStaticUnmask(true);
        document.getElementById('hero-stage')?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  }

  document.querySelectorAll('[data-wfilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeWardrobeFilter = btn.dataset.wfilter;
      document.querySelectorAll('[data-wfilter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderWardrobe();
    });
  });

  function renderDossier() {
    const eduList = document.getElementById('education-list');
    const prjList = document.getElementById('projects-list');
    const crtList = document.getElementById('certs-list');

    if (eduList) {
      eduList.innerHTML = portfolioData.education.map((e) => `
        <article class="arch-card">
          <div class="arch-card-top">
            <h3 class="arch-card-title">${esc(e.title)}</h3>
            <span class="spec-badge is-neutral" style="color:#111012;border-color:rgba(17,16,18,.28);background:rgba(17,16,18,.08)">${esc(e.badge)}</span>
          </div>
          <p class="arch-card-sub">${esc(e.institution)}</p>
          <div class="arch-meta">${esc(e.meta)}</div>
        </article>
      `).join('');
    }

    if (prjList) {
      prjList.innerHTML = portfolioData.projects.map((p) => `
        <article class="arch-card is-dark">
          <div class="arch-card-top">
            <h3 class="arch-card-title">${esc(p.title)}</h3>
            <span class="spec-badge">${esc(p.status)}</span>
          </div>
          <p class="arch-card-sub">${esc(p.description)}</p>
          <div class="arch-meta">${esc(p.stack)}</div>
          ${p.url ? `
            <div class="spec-link-row">
              <a class="spec-action" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">OPEN PROJECT ↗</a>
            </div>
          ` : ''}
        </article>
      `).join('') + `
        <article class="arch-card">
          <div class="arch-card-top">
            <h3 class="arch-card-title">More Projects Incoming</h3>
            <span class="spec-badge is-neutral" style="color:#111012;border-color:rgba(17,16,18,.28);background:rgba(17,16,18,.08)">PIPELINE</span>
          </div>
          <p class="arch-card-sub">Additional full-stack web and agentic AI builds are in active development.</p>
        </article>
      `;
    }

    if (crtList) {
      crtList.innerHTML = portfolioData.certifications.map((c) => `
        <article class="cert-card-full">
          ${c.image ? `
            <button
              type="button"
              class="cert-thumb-btn"
              data-lb-img="${esc(c.image)}"
              data-lb-title="${esc(c.title)}"
              data-lb-sub="${esc(c.issuer)} · ${esc(c.date)}"
              data-lb-url="${esc(c.verifyUrl || '#')}"
              aria-label="Inspect ${esc(c.title)}"
            >
              <img src="${esc(c.image)}" alt="${esc(c.title)}">
            </button>
          ` : `<div class="cert-thumb-btn" style="display:grid;place-items:center;background:#141518;color:#E0313F;font-family:var(--font-mono);font-size:10px;">CERT</div>`}
          <div>
            <div class="spec-card-top">
              <h3 class="spec-card-title">${esc(c.title)}</h3>
              <span class="spec-badge">${esc(c.issuer)}</span>
            </div>
            <p class="spec-card-sub">${esc(c.date)} · ${esc(c.category)}</p>
            <div class="spec-link-row">
              ${c.verifyUrl ? `<a class="spec-action" href="${esc(c.verifyUrl)}" target="_blank" rel="noopener noreferrer">VERIFY ↗</a>` : ''}
              ${c.image ? `
                <button
                  type="button"
                  class="spec-action"
                  data-lb-img="${esc(c.image)}"
                  data-lb-title="${esc(c.title)}"
                  data-lb-sub="${esc(c.issuer)} · ${esc(c.date)}"
                  data-lb-url="${esc(c.verifyUrl || '#')}"
                >INSPECT</button>
              ` : ''}
            </div>
          </div>
        </article>
      `).join('');

      wireLightboxTriggers(crtList);
    }
  }

  function renderHackathons() {
    const hackList = document.getElementById('hackathons-list');
    if (!hackList) return;
    hackList.innerHTML = portfolioData.hackathons.map((h) => `
      <article class="arch-card is-dark">
        <div class="arch-card-top">
          <h3 class="arch-card-title">${esc(h.title)}</h3>
          <span class="spec-badge">${esc(h.badge)}</span>
        </div>
        <p class="arch-card-sub">${esc(h.description)}</p>
        <div class="arch-meta">EVENT // ${esc(h.date)}</div>
      </article>
    `).join('');
  }

  function renderGallery() {
    const list = document.getElementById('gallery-list');
    if (!list) return;

    const items = portfolioData.galleryItems || portfolioData.linkedinPosts || [];
    const posts = items.filter(
      (p) => activeGalleryFilter === 'ALL' || p.category === activeGalleryFilter
    );

    list.innerHTML = posts.map((p) => {
      const embedSrc = p.embedUrl || toLinkedInEmbedUrl(p.postUrl);
      let mediaHtml = '';
      if (embedSrc) {
        mediaHtml = `<iframe class="li-embed-frame" src="${esc(embedSrc)}" title="${esc(p.title)}" loading="lazy" allowfullscreen></iframe>`;
      } else if (p.image) {
        mediaHtml = `
          <img
            src="${esc(p.image)}"
            alt="${esc(p.title)}"
            data-lb-img="${esc(p.image)}"
            data-lb-title="${esc(p.title)}"
            data-lb-sub="GALLERY · ${esc(p.date)}"
            data-lb-url="${esc(p.postUrl || 'https://www.linkedin.com/in/ujjwal-sinha-803a1a428/')}"
          >
        `;
      } else {
        mediaHtml = `
          <div class="li-media-placeholder">
            <span class="li-media-kicker">GALLERY // ${esc(p.category)}</span>
            <span class="li-media-mark">UJWAL // MEMORY</span>
          </div>
        `;
      }

      return `
        <article class="li-card">
          <div class="li-media ${embedSrc ? 'has-embed' : ''}">
            ${mediaHtml}
          </div>
          <div class="li-body">
            <div class="li-top">
              <span class="li-cat">${esc(p.category)}</span>
              <span class="li-date">${esc(p.date)}</span>
            </div>
            <h3 class="li-title">${esc(p.title)}</h3>
            <p class="li-excerpt">${esc(p.excerpt)}</p>
            <div class="li-tags">
              ${(p.tags || []).map((t) => `<span>${esc(t)}</span>`).join('')}
            </div>
            <div class="li-foot">
              ${p.postUrl ? `
                <a class="spec-action" href="${esc(p.postUrl)}" target="_blank" rel="noopener noreferrer">
                  OPEN LINK ↗
                </a>
              ` : '<span class="spec-meta">PERSONAL MEMORY</span>'}
            </div>
          </div>
        </article>
      `;
    }).join('');

    wireLightboxTriggers(list);
  }

  document.querySelectorAll('[data-gfilter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGalleryFilter = btn.dataset.gfilter;
      document.querySelectorAll('[data-gfilter]').forEach((b) => b.classList.toggle('is-active', b === btn));
      renderGallery();
    });
  });

  // -------------------------------------------------------
  // 7. QUICK SPEC DRAWER (HERO HOTSPOTS)
  // -------------------------------------------------------
  const specBackdrop = document.getElementById('spec-backdrop');
  const specPanel = document.getElementById('spec-panel');
  const specBody = document.getElementById('spec-body');
  const specClose = document.getElementById('spec-close');
  const specTabs = Array.from(document.querySelectorAll('#spec-panel .spec-tab'));
  let activeModule = null;

  function buildModuleHtml(name) {
    if (name === 'profile') {
      return {
        kicker: '01 // OPERATOR DOSSIER',
        title: 'Ujwal Kumar Sinha',
        lead: 'Computer Science undergraduate building full-stack systems, Python tooling, and agentic AI prototypes.',
        body: portfolioData.education.map((e) => `
          <div class="spec-card">
            <div class="spec-card-top">
              <h3 class="spec-card-title">${esc(e.title)}</h3>
              <span class="spec-badge is-neutral">${esc(e.badge)}</span>
            </div>
            <p class="spec-card-sub">${esc(e.institution)}</p>
            <div class="spec-meta">${esc(e.meta)}</div>
          </div>
        `).join('')
      };
    }
    if (name === 'projects') {
      return {
        kicker: '02 // DEPLOYED BUILDS',
        title: 'Projects',
        lead: 'Software builds deployed to GitHub.',
        body: portfolioData.projects.map((p) => `
          <div class="spec-card">
            <div class="spec-card-top">
              <h3 class="spec-card-title">${esc(p.title)}</h3>
              <span class="spec-badge">${esc(p.status)}</span>
            </div>
            <p class="spec-card-sub">${esc(p.description)}</p>
            <div class="spec-meta">${esc(p.stack)}</div>
            ${p.url ? `<div class="spec-link-row"><a class="spec-action" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">OPEN ↗</a></div>` : ''}
          </div>
        `).join('')
      };
    }
    if (name === 'hackathons') {
      return {
        kicker: '03 // FIELD DEPLOYMENTS',
        title: 'Hackathons',
        lead: 'National, Agentic AI, and Cloud sprint participation.',
        body: portfolioData.hackathons.map((h) => `
          <div class="spec-card">
            <div class="spec-card-top">
              <h3 class="spec-card-title">${esc(h.title)}</h3>
              <span class="spec-badge">${esc(h.badge)}</span>
            </div>
            <p class="spec-card-sub">${esc(h.description)}</p>
          </div>
        `).join('')
      };
    }
    if (name === 'certs') {
      return {
        kicker: '04 // VERIFIED CREDENTIALS',
        title: 'Certifications',
        lead: 'Click any preview to inspect full size.',
        body: portfolioData.certifications.map((c) => `
          <div class="cert-item">
            ${c.image ? `
              <button type="button" class="cert-thumb-btn" data-lb-img="${esc(c.image)}" data-lb-title="${esc(c.title)}" data-lb-sub="${esc(c.issuer)} · ${esc(c.date)}" data-lb-url="${esc(c.verifyUrl || '#')}">
                <img src="${esc(c.image)}" alt="${esc(c.title)}">
              </button>
            ` : '<div></div>'}
            <div>
              <div class="spec-card-top">
                <h3 class="spec-card-title">${esc(c.title)}</h3>
                <span class="spec-badge">${esc(c.issuer)}</span>
              </div>
              <p class="spec-card-sub">${esc(c.date)} · ${esc(c.category)}</p>
              <div class="spec-link-row">
                ${c.verifyUrl ? `<a class="spec-action" href="${esc(c.verifyUrl)}" target="_blank" rel="noopener noreferrer">VERIFY ↗</a>` : ''}
                ${c.image ? `<button type="button" class="spec-action" data-lb-img="${esc(c.image)}" data-lb-title="${esc(c.title)}" data-lb-sub="${esc(c.issuer)} · ${esc(c.date)}" data-lb-url="${esc(c.verifyUrl || '#')}">INSPECT</button>` : ''}
              </div>
            </div>
          </div>
        `).join('')
      };
    }
    return {
      kicker: '05 // DIRECT UPLINK',
      title: 'Contact & Profiles',
      lead: 'Connect via Email, GitHub, or LinkedIn.',
      body: `
        <div class="spec-card">
          <div class="spec-card-top"><h3 class="spec-card-title">Email</h3><span class="spec-badge">PRIMARY</span></div>
          <p class="spec-card-sub">ujjwalsinha510@gmail.com</p>
          <div class="spec-link-row">
            <a class="spec-action" href="mailto:ujjwalsinha510@gmail.com">SEND EMAIL ↗</a>
          </div>
        </div>
        <div class="spec-card">
          <div class="spec-card-top"><h3 class="spec-card-title">GitHub</h3></div>
          <p class="spec-card-sub">github.com/ujinex-510</p>
          <div class="spec-link-row"><a class="spec-action" href="https://github.com/ujinex-510" target="_blank" rel="noopener noreferrer">OPEN GITHUB ↗</a></div>
        </div>
        <div class="spec-card">
          <div class="spec-card-top"><h3 class="spec-card-title">LinkedIn</h3></div>
          <p class="spec-card-sub">linkedin.com/in/ujjwal-sinha-803a1a428</p>
          <div class="spec-link-row"><a class="spec-action" href="https://www.linkedin.com/in/ujjwal-sinha-803a1a428/" target="_blank" rel="noopener noreferrer">OPEN LINKEDIN ↗</a></div>
        </div>
      `
    };
  }

  function openModule(name) {
    activeModule = name;
    const m = buildModuleHtml(name);
    specBody.innerHTML = `
      <div>
        <div class="spec-kicker">${m.kicker}</div>
        <h2 class="spec-title" id="spec-title">${m.title}</h2>
        <p class="spec-lead">${m.lead}</p>
      </div>
      ${m.body}
    `;
    specTabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.panel === name));
    specBackdrop.hidden = false;
    specPanel.hidden = false;
    wireLightboxTriggers(specBody);
  }

  function closePanel() {
    activeModule = null;
    specBackdrop.hidden = true;
    specPanel.hidden = true;
  }

  document.querySelectorAll('[data-panel]').forEach((btn) => {
    btn.addEventListener('click', () => openModule(btn.dataset.panel));
  });
  if (specClose) specClose.addEventListener('click', closePanel);
  if (specBackdrop) specBackdrop.addEventListener('click', closePanel);

  // -------------------------------------------------------
  // 8. CERTIFICATE / MEDIA LIGHTBOX
  // -------------------------------------------------------
  const lb = document.getElementById('cert-lightbox');
  const lbImg = document.getElementById('lb-img');
  const lbTitle = document.getElementById('lb-title');
  const lbEyebrow = document.getElementById('lb-eyebrow');
  const lbVerify = document.getElementById('lb-verify');
  const lbClose = document.getElementById('lb-close');

  function openLightbox(src, title, sub, url) {
    lbImg.src = src;
    lbTitle.textContent = title || 'Preview';
    lbEyebrow.textContent = sub || 'CREDENTIAL PREVIEW';
    lbVerify.href = url || '#';
    lb.hidden = false;
  }

  function wireLightboxTriggers(root) {
    root.querySelectorAll('[data-lb-img]').forEach((el) => {
      el.addEventListener('click', () => {
        openLightbox(el.dataset.lbImg, el.dataset.lbTitle, el.dataset.lbSub, el.dataset.lbUrl);
      });
    });
  }

  if (lbClose) lbClose.addEventListener('click', () => { lb.hidden = true; });
  if (lb) lb.addEventListener('click', (e) => { if (e.target === lb) lb.hidden = true; });

  // Copy email button in footer
  const footerCopyBtn = document.getElementById('footer-copy-email');
  if (footerCopyBtn) {
    footerCopyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText('ujjwalsinha510@gmail.com');
        footerCopyBtn.textContent = 'COPIED ✓';
        setTimeout(() => { footerCopyBtn.textContent = 'COPY EMAIL'; }, 1600);
      } catch (_) {
        footerCopyBtn.textContent = 'ujjwalsinha510@gmail.com';
      }
    });
  }

  // -------------------------------------------------------
  // 9. PASSCODE-LOCKED OWNER-ONLY UPDATE STUDIO
  // -------------------------------------------------------
  const ownerBackdrop = document.getElementById('owner-backdrop');
  const ownerModal = document.getElementById('owner-modal');
  const ownerClose = document.getElementById('owner-close');
  const ownerOpenBtn = document.getElementById('owner-open-btn');
  const mobileOwnerBtn = document.getElementById('mobile-owner-btn');
  const ownerLockBadge = document.getElementById('owner-lock-badge');
  const ownerAuthView = document.getElementById('owner-auth-view');
  const ownerCmsView = document.getElementById('owner-cms-view');
  const ownerAuthForm = document.getElementById('owner-auth-form');
  const ownerPassInput = document.getElementById('owner-pass-input');
  const ownerAuthMsg = document.getElementById('owner-auth-msg');
  const cmsPane = document.getElementById('cms-pane');

  let ownerUnlocked = false;
  let activeCmsTab = 'gallery';

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(str);
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    return str === 'UJINEX-510' ? DEFAULT_PASS_HASH : '';
  }

  function getStoredPassHash() {
    return localStorage.getItem(PASS_HASH_KEY) || DEFAULT_PASS_HASH;
  }

  function openOwnerModal(tab) {
    if (tab) activeCmsTab = tab;
    setCmsNotice('');
    ownerBackdrop.hidden = false;
    ownerModal.hidden = false;
    syncOwnerView();
  }

  function closeOwnerModal() {
    ownerBackdrop.hidden = true;
    ownerModal.hidden = true;
  }

  function syncOwnerView() {
    ownerAuthView.hidden = ownerUnlocked;
    ownerCmsView.hidden = !ownerUnlocked;
    ownerLockBadge.textContent = ownerUnlocked ? 'UNLOCKED // OWNER SESSION ACTIVE' : 'LOCKED // OWNER AUTH REQUIRED';
    if (ownerOpenBtn) {
      ownerOpenBtn.classList.toggle('is-unlocked', ownerUnlocked);
      ownerOpenBtn.textContent = ownerUnlocked ? '🔓 OWNER LIVE' : '🔒 OWNER';
    }
    if (ownerUnlocked) renderCmsTab();
  }

  if (ownerOpenBtn) ownerOpenBtn.addEventListener('click', () => openOwnerModal());
  if (mobileOwnerBtn) mobileOwnerBtn.addEventListener('click', () => openOwnerModal());
  document.querySelectorAll('[data-open-owner]').forEach((btn) => {
    btn.addEventListener('click', () => openOwnerModal(btn.dataset.openOwner));
  });
  if (ownerClose) ownerClose.addEventListener('click', closeOwnerModal);
  if (ownerBackdrop) ownerBackdrop.addEventListener('click', closeOwnerModal);

  if (ownerAuthForm) {
    ownerAuthForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = ownerPassInput.value.trim();
      const hash = await sha256Hex(val);
      if (hash && hash === getStoredPassHash()) {
        ownerUnlocked = true;
        ownerAuthMsg.textContent = '';
        ownerPassInput.value = '';
        syncOwnerView();
      } else {
        ownerAuthMsg.textContent = 'ACCESS DENIED — Invalid owner passcode.';
      }
    });
  }

  document.getElementById('owner-logout-btn')?.addEventListener('click', () => {
    ownerUnlocked = false;
    syncOwnerView();
  });

  document.getElementById('export-json-btn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(portfolioData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'portfolio-data.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('reset-data-btn')?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    portfolioData = cloneDefault();
    renderAllSections();
    setCmsNotice('Reset to default portfolio data ✓');
    renderCmsTab();
  });

  document.querySelectorAll('[data-cms-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      activeCmsTab = tab.dataset.cmsTab;
      setCmsNotice('');
      document.querySelectorAll('[data-cms-tab]').forEach((t) => t.classList.toggle('is-active', t === tab));
      renderCmsTab();
    });
  });

  function compressImageFile(file, maxDim = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const rawUrl = String(reader.result || '');
        const img = new Image();
        img.onerror = () => resolve(rawUrl);
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          try {
            resolve(c.toDataURL('image/jpeg', quality));
          } catch (_) {
            resolve(rawUrl);
          }
        };
        img.src = rawUrl;
      };
      reader.readAsDataURL(file);
    });
  }

  let cmsNotice = null;
  function setCmsNotice(text, isError = false, jumpSelector = '') {
    cmsNotice = text ? { text, isError, jumpSelector } : null;
  }

  async function publishToGitHub() {
    let token = localStorage.getItem(GH_TOKEN_KEY) || '';
    if (!token) {
      setCmsNotice('Save a GitHub Fine-Grained Token (Contents: Read & Write on ujinex-510/ujwal-portfolio) in "LINKEDIN SYNC & SECURITY" first, or use EXPORT JSON ⤓.', true);
      activeCmsTab = 'sync';
      renderCmsTab();
      return;
    }
    setCmsNotice('Publishing portfolio-data.json to GitHub...');
    renderCmsTab();
    try {
      const apiUrl = `https://api.github.com/repos/${GH_REPO}/contents/portfolio-data.json`;
      const headers = {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`
      };
      const getRes = await fetch(apiUrl, { headers });
      let sha = undefined;
      if (getRes.ok) {
        const meta = await getRes.json();
        sha = meta.sha;
      } else if (getRes.status === 401 || getRes.status === 403) {
        throw new Error('GitHub token rejected (check Contents: Read & Write permission).');
      }
      const jsonStr = JSON.stringify(portfolioData, null, 2);
      const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
      const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Update portfolio-data.json from Owner Studio',
          content: b64,
          branch: 'main',
          ...(sha ? { sha } : {})
        })
      });
      if (!putRes.ok) {
        const errBody = await putRes.json().catch(() => ({}));
        throw new Error(errBody.message || `GitHub API error ${putRes.status}`);
      }
      setCmsNotice('Published to GitHub main branch ✓ (GitHub Pages updates in ~1 min).');
    } catch (err) {
      setCmsNotice(err.message || 'Failed to publish to GitHub.', true);
    }
    renderCmsTab();
  }

  document.getElementById('publish-github-btn')?.addEventListener('click', publishToGitHub);

  function renderCmsTab() {
    if (!cmsPane) return;
    document.querySelectorAll('[data-cms-tab]').forEach((t) => t.classList.toggle('is-active', t.dataset.cmsTab === activeCmsTab));

    const noticeHtml = cmsNotice ? `
      <div class="cms-status ${cmsNotice.isError ? 'is-error' : ''}">
        <span>${esc(cmsNotice.text)}</span>
        ${cmsNotice.jumpSelector ? `<button type="button" class="spec-action" data-cms-jump="${esc(cmsNotice.jumpSelector)}">VIEW ON PAGE ↓</button>` : ''}
      </div>
    ` : '';

    if (activeCmsTab === 'hackathons') {
      cmsPane.innerHTML = `${noticeHtml}
        <form id="cms-add-hack" class="cms-form">
          <div class="cms-grid-2">
            <div><label class="field-label">HACKATHON NAME</label><input class="hud-input" name="title" placeholder="e.g. Google Solution Challenge" required></div>
            <div><label class="field-label">BADGE / LEVEL</label><input class="hud-input" name="badge" placeholder="e.g. FINALIST / NATIONAL" required></div>
          </div>
          <div class="cms-grid-2">
            <div><label class="field-label">ORG / DATE</label><input class="hud-input" name="date" placeholder="e.g. DEC 2026" required></div>
            <div><label class="field-label">SUMMARY</label><input class="hud-input" name="description" placeholder="What you built or explored..." required></div>
          </div>
          <button type="submit" class="btn-red">+ ADD HACKATHON</button>
        </form>
        <div class="cms-existing">
          ${portfolioData.hackathons.map((h) => `
            <div class="cms-item-row">
              <div><strong>${esc(h.title)}</strong> <span class="spec-meta">· ${esc(h.badge)}</span></div>
              <button type="button" class="cms-del-btn" data-del-type="hackathons" data-del-id="${esc(h.id)}">DELETE</button>
            </div>
          `).join('')}
        </div>
      `;
      document.getElementById('cms-add-hack').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        if (!Array.isArray(portfolioData.hackathons)) portfolioData.hackathons = [];
        portfolioData.hackathons.unshift({
          id: 'hck-' + Date.now(),
          title: fd.get('title'),
          badge: fd.get('badge'),
          date: fd.get('date'),
          description: fd.get('description')
        });
        const ok = saveData();
        setCmsNotice(ok ? 'Hackathon added ✓' : lastSaveError, !ok, '#hackathons');
        renderCmsTab();
      });
    } else if (activeCmsTab === 'projects') {
      cmsPane.innerHTML = `${noticeHtml}
        <form id="cms-add-proj" class="cms-form">
          <div class="cms-grid-2">
            <div><label class="field-label">PROJECT TITLE</label><input class="hud-input" name="title" placeholder="e.g. AI Study Assistant" required></div>
            <div><label class="field-label">STATUS</label><input class="hud-input" name="status" placeholder="e.g. DEPLOYED ON GITHUB" required></div>
          </div>
          <div class="cms-grid-2">
            <div><label class="field-label">TECH STACK</label><input class="hud-input" name="stack" placeholder="e.g. Python · React · FastAPI" required></div>
            <div><label class="field-label">REPO / LIVE URL</label><input class="hud-input" name="url" placeholder="https://github.com/ujinex-510/..."></div>
          </div>
          <div><label class="field-label">DESCRIPTION</label><textarea class="hud-textarea" name="description" rows="2" placeholder="Brief summary..." required></textarea></div>
          <button type="submit" class="btn-red">+ ADD PROJECT</button>
        </form>
        <div class="cms-existing">
          ${portfolioData.projects.map((p) => `
            <div class="cms-item-row">
              <div><strong>${esc(p.title)}</strong> <span class="spec-meta">· ${esc(p.status)}</span></div>
              <button type="button" class="cms-del-btn" data-del-type="projects" data-del-id="${esc(p.id)}">DELETE</button>
            </div>
          `).join('')}
        </div>
      `;
      document.getElementById('cms-add-proj').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        if (!Array.isArray(portfolioData.projects)) portfolioData.projects = [];
        portfolioData.projects.unshift({
          id: 'prj-' + Date.now(),
          title: fd.get('title'),
          status: fd.get('status'),
          stack: fd.get('stack'),
          url: fd.get('url'),
          description: fd.get('description')
        });
        const ok = saveData();
        setCmsNotice(ok ? 'Project added ✓' : lastSaveError, !ok, '#dossier');
        renderCmsTab();
      });
    } else if (activeCmsTab === 'certs') {
      cmsPane.innerHTML = `${noticeHtml}
        <form id="cms-add-cert" class="cms-form">
          <div class="cms-grid-2">
            <div><label class="field-label">CERTIFICATE TITLE</label><input class="hud-input" name="title" placeholder="e.g. AWS Cloud Practitioner" required></div>
            <div><label class="field-label">ISSUER</label><input class="hud-input" name="issuer" placeholder="e.g. AWS · Coursera" required></div>
          </div>
          <div class="cms-grid-2">
            <div><label class="field-label">DATE</label><input class="hud-input" name="date" placeholder="e.g. Dec 2026" required></div>
            <div><label class="field-label">CATEGORY</label><input class="hud-input" name="category" placeholder="e.g. Cloud / AI" required></div>
          </div>
          <div class="cms-grid-2">
            <div><label class="field-label">VERIFICATION URL</label><input class="hud-input" name="verifyUrl" placeholder="https://coursera.org/verify/..."></div>
            <div><label class="field-label">UPLOAD CERT IMAGE (OPTIONAL)</label><input class="hud-input" type="file" name="imageFile" accept="image/*"></div>
          </div>
          <button type="submit" class="btn-red">+ ADD CERTIFICATION</button>
        </form>
        <div class="cms-existing">
          ${portfolioData.certifications.map((c) => `
            <div class="cms-item-row">
              <div><strong>${esc(c.title)}</strong> <span class="spec-meta">· ${esc(c.issuer)}</span></div>
              <button type="button" class="cms-del-btn" data-del-type="certifications" data-del-id="${esc(c.id)}">DELETE</button>
            </div>
          `).join('')}
        </div>
      `;
      document.getElementById('cms-add-cert').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const file = fd.get('imageFile');
        let imgUrl = '';
        if (file && file.size > 0) imgUrl = await compressImageFile(file);
        if (!Array.isArray(portfolioData.certifications)) portfolioData.certifications = [];
        portfolioData.certifications.unshift({
          id: 'cert-' + Date.now(),
          title: fd.get('title'),
          issuer: fd.get('issuer'),
          date: fd.get('date'),
          category: fd.get('category'),
          verifyUrl: fd.get('verifyUrl'),
          image: imgUrl
        });
        const ok = saveData();
        setCmsNotice(ok ? 'Certification added ✓' : lastSaveError, !ok, '#dossier');
        renderCmsTab();
      });
    } else if (activeCmsTab === 'gallery') {
      if (!Array.isArray(portfolioData.galleryItems)) portfolioData.galleryItems = [];
      const items = portfolioData.galleryItems;
      cmsPane.innerHTML = `${noticeHtml}
        <form id="cms-add-gal" class="cms-form">
          <div class="cms-grid-2">
            <div><label class="field-label">MEMORY / POST TITLE</label><input class="hud-input" name="title" placeholder="e.g. Winning Moment at Hackathon" required></div>
            <div>
              <label class="field-label">CATEGORY</label>
              <select class="hud-select" name="category">
                <option value="MEMORIES">MEMORIES</option>
                <option value="HACKATHONS">HACKATHONS</option>
                <option value="PROJECTS">PROJECTS</option>
                <option value="CERTIFICATIONS">CERTIFICATIONS</option>
              </select>
            </div>
          </div>
          <div class="cms-grid-2">
            <div><label class="field-label">DATE / LABEL</label><input class="hud-input" name="date" placeholder="e.g. DEC 2026" required></div>
            <div><label class="field-label">LINKEDIN POST URL (OPTIONAL — AUTO EMBEDS!)</label><input class="hud-input" name="postUrl" placeholder="https://www.linkedin.com/posts/... or feed/update/urn:li:activity:..."></div>
          </div>
          <div><label class="field-label">STORY / MEMORY CAPTION</label><textarea class="hud-textarea" name="excerpt" rows="2" placeholder="Write what made this moment memorable..." required></textarea></div>
          <div class="cms-grid-2">
            <div><label class="field-label">TAGS (COMMA SEPARATED)</label><input class="hud-input" name="tags" placeholder="#Memory, #Campus, #Hackathon"></div>
            <div><label class="field-label">UPLOAD PHOTO (AUTO-COMPRESSED)</label><input class="hud-input" type="file" name="imageFile" accept="image/*"></div>
          </div>
          <button type="submit" class="btn-red">+ ADD TO GALLERY</button>
        </form>
        <div class="cms-existing">
          ${items.map((p) => `
            <div class="cms-item-row">
              <div><strong>${esc(p.title)}</strong> <span class="spec-meta">· ${esc(p.category)}</span></div>
              <button type="button" class="cms-del-btn" data-del-type="galleryItems" data-del-id="${esc(p.id)}">DELETE</button>
            </div>
          `).join('')}
        </div>
      `;
      document.getElementById('cms-add-gal').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const file = fd.get('imageFile');
        let imgUrl = '';
        if (file && file.size > 0) imgUrl = await compressImageFile(file);
        const rawTags = String(fd.get('tags') || '');
        const tags = rawTags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t) => (t.startsWith('#') ? t : `#${t}`));
        const postUrl = String(fd.get('postUrl') || '').trim();
        activeGalleryFilter = 'ALL';
        document.querySelectorAll('[data-gfilter]').forEach((b) => b.classList.toggle('is-active', b.dataset.gfilter === 'ALL'));
        portfolioData.galleryItems.unshift({
          id: 'gal-' + Date.now(),
          category: fd.get('category'),
          date: fd.get('date'),
          title: fd.get('title'),
          excerpt: fd.get('excerpt'),
          tags,
          image: imgUrl,
          embedUrl: toLinkedInEmbedUrl(postUrl),
          postUrl
        });
        const ok = saveData();
        setCmsNotice(ok ? 'Memory added to Gallery ✓' : lastSaveError, !ok, '#gallery');
        renderCmsTab();
      });
    } else if (activeCmsTab === 'sync') {
      const savedToken = localStorage.getItem(GH_TOKEN_KEY) || '';
      cmsPane.innerHTML = `${noticeHtml}
        <form id="cms-sync-form" class="cms-form">
          <div class="spec-kicker">AUTOMATIC LINKEDIN FEED BRIDGE</div>
          <p class="spec-card-sub">
            LinkedIn blocks direct unauthenticated browser scraping of personal profiles (<code>linkedin.com/in/...</code>). To auto-import new LinkedIn posts, paste a <strong>Make / Zapier / n8n / RSS.app JSON or RSS feed URL</strong> below, OR paste any single <strong>LinkedIn Post URL</strong> directly to embed it in your Gallery.
          </p>
          <div>
            <label class="field-label">LINKEDIN JSON / RSS FEED URL OR POST URL</label>
            <input class="hud-input" name="syncUrl" value="${esc(portfolioData.linkedinSyncUrl || '')}" placeholder="https://rss.app/feeds/...json or https://www.linkedin.com/posts/...">
          </div>
          <button type="submit" class="btn-red">SAVE &amp; SYNC NOW</button>
        </form>
        <hr style="border:0;border-top:1px solid rgba(233,234,236,0.12);width:100%;">
        <form id="cms-gh-form" class="cms-form">
          <div class="spec-kicker">ONE-CLICK GITHUB AUTO-PUBLISH</div>
          <p class="spec-card-sub">
            Optional: save a GitHub Fine-Grained Token (with <strong>Contents: Read &amp; Write</strong> on <code>${GH_REPO}</code>) in this browser so <strong>PUBLISH TO GITHUB ↑</strong> pushes your new Gallery memories, Hackathons, Projects &amp; Certs live to GitHub Pages automatically.
          </p>
          <div>
            <label class="field-label">GITHUB PERSONAL ACCESS TOKEN (LOCAL BROWSER ONLY)</label>
            <input class="hud-input" type="password" name="ghToken" value="${esc(savedToken)}" placeholder="github_pat_...">
          </div>
          <button type="submit" class="btn-red">SAVE GITHUB TOKEN</button>
        </form>
        <hr style="border:0;border-top:1px solid rgba(233,234,236,0.12);width:100%;">
        <form id="cms-change-pass" class="cms-form">
          <div class="spec-kicker">OWNER PASSCODE</div>
          <p class="spec-card-sub">Update your Owner Studio passcode in this browser (stored as a SHA-256 hash).</p>
          <div><label class="field-label">NEW OWNER PASSCODE</label><input class="hud-input" type="password" name="newPass" placeholder="Minimum 6 characters" minlength="6" required></div>
          <button type="submit" class="btn-red">UPDATE PASSCODE</button>
          <p class="auth-hint" id="pass-update-msg"></p>
        </form>
      `;
      document.getElementById('cms-sync-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        portfolioData.linkedinSyncUrl = String(fd.get('syncUrl') || '').trim();
        saveData();
        const res = await syncLinkedInFeed();
        if (res && res.msg) setCmsNotice(res.msg, !res.ok, '#gallery');
        else setCmsNotice('Sync settings saved ✓');
        renderCmsTab();
      });
      document.getElementById('cms-gh-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const tok = String(fd.get('ghToken') || '').trim();
        if (tok) localStorage.setItem(GH_TOKEN_KEY, tok);
        else localStorage.removeItem(GH_TOKEN_KEY);
        setCmsNotice(tok ? 'GitHub token saved in this browser ✓ Click "PUBLISH TO GITHUB ↑" anytime.' : 'GitHub token cleared.');
        renderCmsTab();
      });
      document.getElementById('cms-change-pass').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const nextPass = String(fd.get('newPass') || '').trim();
        if (nextPass.length < 6) return;
        const nextHash = await sha256Hex(nextPass);
        localStorage.setItem(PASS_HASH_KEY, nextHash);
        document.getElementById('pass-update-msg').textContent = 'PASSCODE UPDATED ✓';
        e.target.reset();
      });
    }

    cmsPane.querySelectorAll('[data-cms-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sel = btn.dataset.cmsJump;
        closeOwnerModal();
        document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth' });
      });
    });

    cmsPane.querySelectorAll('[data-del-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.delType;
        const id = btn.dataset.delId;
        portfolioData[key] = portfolioData[key].filter((item) => item.id !== id);
        saveData();
        setCmsNotice('Item removed ✓');
        renderCmsTab();
      });
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (lb && !lb.hidden) lb.hidden = true;
      else if (ownerModal && !ownerModal.hidden) closeOwnerModal();
      else if (activeModule) closePanel();
    }
  });

  // Initial render
  renderAllSections();
})();
