// 1. Scrollspy & Hero Chrome Visibility: Native scroll-target-group + IntersectionObserver fallback
const navLinks = Array.from(document.querySelectorAll('.pill-nav a'));
const sections = Array.from(document.querySelectorAll('main > section[id]'));
const heroSection = document.getElementById('start');
const supportsScrollTargetGroup = CSS.supports('scroll-target-group: auto');

const syncAriaCurrent = () => {
  if (!supportsScrollTargetGroup) return;
  const isHero = document.body.classList.contains('is-hero');
  const current = isHero ? null : document.querySelector('.pill-nav a:target-current');
  for (const link of navLinks) {
    link.setAttribute('aria-current', link === current ? 'true' : 'false');
  }
};

if (heroSection) {
  const heroObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        document.body.classList.toggle('is-hero', entry.isIntersecting && entry.intersectionRatio >= 0.55);
        syncAriaCurrent();
      }
    },
    { threshold: [0, 0.55, 0.8] },
  );
  heroObserver.observe(heroSection);
}

if (supportsScrollTargetGroup) {
  syncAriaCurrent();
  document.addEventListener('scrollend', syncAriaCurrent, { passive: true });
} else {
  const spyObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = entry.target.getAttribute('id');
        for (const link of navLinks) {
          const isMatch = link.getAttribute('href') === `#${id}`;
          link.classList.toggle('target-current', isMatch);
          link.setAttribute('aria-current', isMatch ? 'true' : 'false');
        }
      }
    },
    { rootMargin: '-45% 0px -45% 0px', threshold: 0 },
  );
  for (const section of sections) {
    spyObserver.observe(section);
  }
}

// 2. Reduced-Motion & Lazy-Load Video Fallback
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

// Jump Profile and Contact nav pills directly to their settled runway end so all skill/social logos appear
for (const link of navLinks) {
  const hash = link.getAttribute('href');
  if (hash !== '#profile' && hash !== '#contact') continue;
  link.addEventListener('click', (e) => {
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    e.preventDefault();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const stage = target.querySelector('.profile-sticky-stage, .contact-sticky-stage');
    const stageH = stage ? stage.offsetHeight : vh;
    const sectionTop = window.scrollY + target.getBoundingClientRect().top;
    const endScrollY = Math.max(sectionTop, sectionTop + target.offsetHeight - Math.max(vh, stageH) - 2);
    window.scrollTo({
      top: endScrollY,
      behavior: reducedMotionQuery.matches ? 'auto' : 'smooth',
    });
    history.replaceState(null, '', hash);
  });
}
function syncReducedMotion(prefersReduced) {
  for (const video of document.querySelectorAll('video[autoplay]')) {
    if (prefersReduced) {
      video.removeAttribute('autoplay');
      video.pause();
    }
  }
}
syncReducedMotion(reducedMotionQuery.matches);
reducedMotionQuery.addEventListener('change', (e) => syncReducedMotion(e.matches));

if (!Object.hasOwn(HTMLMediaElement.prototype, 'loading')) {
  const lazyVideos = document.querySelectorAll('video[loading="lazy"]');
  const mediaObserver = new IntersectionObserver(
    (entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const video = entry.target;
        if (video.dataset.poster) {
          video.poster = video.dataset.poster;
          delete video.dataset.poster;
        }
        if (video.dataset.preload) {
          video.preload = video.dataset.preload;
          delete video.dataset.preload;
        }
        video.load();
        observer.unobserve(video);
      }
    },
    { rootMargin: '200px 0px' },
  );

  for (const video of lazyVideos) {
    if (video.hasAttribute('poster')) {
      video.dataset.poster = video.getAttribute('poster');
      video.removeAttribute('poster');
    }
    if (video.hasAttribute('preload') && video.getAttribute('preload') !== 'none') {
      video.dataset.preload = video.getAttribute('preload');
    }
    video.preload = 'none';
    mediaObserver.observe(video);
  }
}

// 3. Native <dialog> Lightbox & closedby="any" Fallback + Invoker Commands Fallback
const mediaDialog = document.getElementById('media-dialog');
const optionsDialog = document.getElementById('options-dialog');
const dialogTitle = document.getElementById('dialog-title');
const dialogCaption = document.getElementById('dialog-caption');
const dialogStage = document.getElementById('dialog-stage');

if (!('commandForElement' in HTMLButtonElement.prototype)) {
  for (const btn of document.querySelectorAll('button[command="show-modal"][commandfor]')) {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('commandfor'));
      if (target instanceof HTMLDialogElement && !target.open) {
        target.showModal();
      }
    });
  }
}

if (!('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = outside(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e, dialog)) dialog.close();
    });
  }
}

mediaDialog.addEventListener('close', () => {
  const activeVideo = dialogStage.querySelector('video');
  if (activeVideo) {
    activeVideo.pause();
    activeVideo.removeAttribute('src');
    activeVideo.load();
  }
  mediaDialog.classList.remove('is-photo-mode', 'is-insta-mode');
  dialogStage.replaceChildren();
  mediaDialog.returnValue = '';
});

optionsDialog.addEventListener('close', () => {
  optionsDialog.returnValue = '';
});

function toInstagramEmbedUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (!/instagram\.com$/i.test(parsed.hostname)) return '';
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    if (!cleanPath || cleanPath === '/') return '';
    if (/\/embed$/i.test(cleanPath)) return `https://www.instagram.com${cleanPath}/`;
    return `https://www.instagram.com${cleanPath}/embed/`;
  } catch {
    return '';
  }
}

const prefetchedEmbeds = new Set();

function warmInstagramEmbed(trigger) {
  const rawUrl = trigger.dataset.instaUrl || '';
  const embedUrl = toInstagramEmbedUrl(rawUrl);
  if (!embedUrl || prefetchedEmbeds.has(embedUrl)) return;
  prefetchedEmbeds.add(embedUrl);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.as = 'document';
  link.href = embedUrl;
  document.head.appendChild(link);
}

function openMediaLightbox(trigger) {
  const type = trigger.dataset.lightboxType;
  const title = trigger.dataset.title || 'Preview';
  const caption = trigger.dataset.caption || '';
  const src = trigger.dataset.src;
  const poster = trigger.dataset.poster || '';
  const rawInstaUrl = trigger.dataset.instaUrl || '';
  const instaEmbedUrl = toInstagramEmbedUrl(rawInstaUrl);

  dialogStage.replaceChildren();

  if (type === 'video') {
    mediaDialog.classList.remove('is-photo-mode', 'is-insta-mode');
    dialogTitle.textContent = title;
    dialogCaption.textContent = caption;
    const video = document.createElement('video');
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.width = Number(trigger.dataset.width) || 1280;
    video.height = Number(trigger.dataset.height) || 720;
    if (poster) video.poster = poster;
    const source = document.createElement('source');
    source.src = src;
    source.type = 'video/mp4';
    video.appendChild(source);
    dialogStage.appendChild(video);
    mediaDialog.showModal();
    video.play().catch(() => {});
  } else if (instaEmbedUrl) {
    mediaDialog.classList.add('is-photo-mode', 'is-insta-mode');
    dialogTitle.textContent = title;
    dialogCaption.textContent = '';

    const grid = document.createElement('div');
    grid.className = 'insta-showcase-grid';

    const previewPane = document.createElement('div');
    previewPane.className = 'insta-preview-pane';
    const previewImg = document.createElement('img');
    previewImg.src = src;
    previewImg.alt = title;
    previewImg.draggable = false;
    previewPane.appendChild(previewImg);

    const embedPane = document.createElement('div');
    embedPane.className = 'insta-embed-pane';

    const bar = document.createElement('div');
    bar.className = 'insta-embed-bar';
    const badge = document.createElement('span');
    badge.className = 'insta-embed-badge';
    badge.innerHTML = '<span class="insta-embed-dot" aria-hidden="true"></span>INSTAGRAM';
    const extLink = document.createElement('a');
    extLink.className = 'insta-open-link';
    extLink.href = rawInstaUrl;
    extLink.target = '_blank';
    extLink.rel = 'noopener noreferrer';
    extLink.textContent = 'OPEN PAGE ↗';
    bar.append(badge, extLink);

    const wrap = document.createElement('div');
    wrap.className = 'insta-embed-wrap';
    const loader = document.createElement('div');
    loader.className = 'insta-embed-loader';
    loader.textContent = 'LOADING INSTAGRAM…';

    const frame = document.createElement('iframe');
    frame.className = 'dialog-insta-iframe';
    frame.src = instaEmbedUrl;
    frame.title = title;
    frame.loading = 'eager';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.setAttribute('allowtransparency', 'true');
    frame.addEventListener('load', () => wrap.classList.add('is-loaded'), { once: true });

    wrap.append(loader, frame);
    embedPane.append(bar, wrap);
    grid.append(previewPane, embedPane);
    dialogStage.appendChild(grid);
    mediaDialog.showModal();
  } else {
    mediaDialog.classList.add('is-photo-mode');
    mediaDialog.classList.remove('is-insta-mode');
    dialogTitle.textContent = title;
    dialogCaption.textContent = '';
    const img = document.createElement('img');
    img.src = src;
    img.alt = title;
    img.draggable = false;
    dialogStage.appendChild(img);
    mediaDialog.showModal();
  }
}

for (const trigger of document.querySelectorAll('[data-lightbox-type]')) {
  trigger.addEventListener('click', () => openMediaLightbox(trigger));
  if (trigger.dataset.instaUrl) {
    trigger.addEventListener('pointerenter', () => warmInstagramEmbed(trigger), { passive: true });
    trigger.addEventListener('focus', () => warmInstagramEmbed(trigger));
  }
}

// 4. Unified Pill Slider Filter Bar & Sequential Scroll Reveals
const filterBar = document.querySelector('.filter-bar');
const filterButtons = Array.from(document.querySelectorAll('.filter-pill'));
const photoGroup = document.querySelector('[data-media-group="photo"]');
const videoGroup = document.querySelector('[data-media-group="video"]');

function syncFilterSliderThumb(activeBtn) {
  if (!filterBar || !activeBtn) return;
  const x = activeBtn.offsetLeft;
  const w = activeBtn.offsetWidth;
  if (w > 0) {
    filterBar.style.setProperty('--slider-x', `${x}px`);
    filterBar.style.setProperty('--slider-w', `${w}px`);
    if (!filterBar.classList.contains('is-slider-ready')) {
      requestAnimationFrame(() => filterBar.classList.add('is-slider-ready'));
    }
  }
}

function initScrollReveals() {
  const profileSection = document.getElementById('profile');
  const profileStickyStage = profileSection?.querySelector('.profile-sticky-stage');
  const skillsRow = document.querySelector('.skills-row');
  const skillBadges = skillsRow ? Array.from(skillsRow.querySelectorAll('.skill-badge')) : [];
  const sampleCards = Array.from(document.querySelectorAll('#project .bento-card, #project .video-card'));

  const syncStickyTop = () => {
    if (!profileStickyStage || !profileSection) return;
    const stageH = profileStickyStage.offsetHeight;
    const offset = Math.min(0, window.innerHeight - stageH);
    profileStickyStage.style.setProperty('--sticky-top', `${offset}px`);
    profileSection.style.setProperty('--stage-h', `${stageH}px`);
  };
  syncStickyTop();
  window.addEventListener('resize', syncStickyTop, { passive: true });
  if (profileStickyStage && 'ResizeObserver' in window) {
    new ResizeObserver(syncStickyTop).observe(profileStickyStage);
  }

  const supportsViewTimeline = CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)');

  const setupSkillsFallback = () => {
    if (!skillsRow || !profileSection || supportsViewTimeline || reducedMotionQuery.matches) return;
    skillsRow.classList.add('scroll-fallback');
    let scrollRaf = 0;

    const updateFallback = () => {
      scrollRaf = 0;
      const rect = profileSection.getBoundingClientRect();
      const totalRunway = Math.max(1, profileSection.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -rect.top / totalRunway));

      for (let i = 0; i < skillBadges.length; i++) {
        const start = 0.02 + i * 0.12;
        const end = 0.28 + i * 0.12;
        const p = Math.max(0, Math.min(1, (progress - start) / (end - start)));
        skillBadges[i].style.setProperty('--p', p.toFixed(3));
      }
    };

    const onScroll = () => {
      if (!scrollRaf) scrollRaf = requestAnimationFrame(updateFallback);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateFallback();
  };
  setupSkillsFallback();

  const revealSampleNow = (card) => {
    card.dataset.revealed = 'true';
    card.classList.remove('sample-reveal-pending');
    card.classList.add('sample-revealed');
  };

  if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) {
    for (const card of sampleCards) revealSampleNow(card);
    return () => {};
  }

  let nextRevealAt = 0;
  const revealTimers = new WeakMap();

  const scheduleSampleReveal = (card) => {
    if (card.dataset.revealed === 'true' || revealTimers.has(card)) return;
    const now = performance.now();
    const targetTime = Math.max(now, nextRevealAt);
    nextRevealAt = targetTime + 90;
    const delay = Math.max(0, targetTime - now);
    const timer = setTimeout(() => {
      revealTimers.delete(card);
      revealSampleNow(card);
    }, delay);
    revealTimers.set(card, timer);
  };

  for (const card of sampleCards) {
    card.classList.add('sample-reveal-pending');
  }

  const sortVisualOrder = (a, b) => {
    const dy = Math.round((a.getBoundingClientRect().top - b.getBoundingClientRect().top) / 48);
    return dy !== 0 ? dy : a.getBoundingClientRect().left - b.getBoundingClientRect().left;
  };

  const sampleObserver = new IntersectionObserver(
    (entries, observer) => {
      const entering = entries
        .filter((entry) => entry.isIntersecting && entry.target.dataset.revealed !== 'true')
        .map((entry) => entry.target)
        .sort(sortVisualOrder);

      for (const card of entering) {
        observer.unobserve(card);
        scheduleSampleReveal(card);
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
  );

  for (const card of sampleCards) {
    sampleObserver.observe(card);
  }

  reducedMotionQuery.addEventListener('change', (e) => {
    if (!e.matches) return;
    skillsRow?.classList.remove('scroll-fallback');
    for (const badge of skillBadges) badge.style.removeProperty('--p');
    for (const card of sampleCards) {
      const pendingTimer = revealTimers.get(card);
      if (pendingTimer) {
        clearTimeout(pendingTimer);
        revealTimers.delete(card);
      }
      sampleObserver.unobserve(card);
      revealSampleNow(card);
    }
  });

  return () => {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const visibleUnrevealed = sampleCards
      .filter((card) => {
        if (card.dataset.revealed === 'true' || revealTimers.has(card)) return false;
        const group = card.closest('[data-media-group]');
        if (group?.classList.contains('is-hidden')) return false;
        const rect = card.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.top < vh * 0.96 && rect.bottom > 0;
      })
      .sort(sortVisualOrder);

    for (const card of visibleUnrevealed) {
      sampleObserver.unobserve(card);
      scheduleSampleReveal(card);
    }
  };
}

const refreshSampleReveals = initScrollReveals();

function applyMediaFilter(filter) {
  let activeBtn = null;
  for (const btn of filterButtons) {
    const active = btn.dataset.filter === filter;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    if (active) activeBtn = btn;
  }
  syncFilterSliderThumb(activeBtn);

  photoGroup?.classList.toggle('is-hidden', filter === 'video');
  videoGroup?.classList.toggle('is-hidden', filter === 'photo');
  refreshSampleReveals();
}

for (const btn of filterButtons) {
  btn.addEventListener('click', () => applyMediaFilter(btn.dataset.filter));
}

if (filterBar) {
  const getActiveFilterBtn = () => filterBar.querySelector('.filter-pill[aria-pressed="true"]') || filterButtons[0];
  syncFilterSliderThumb(getActiveFilterBtn());
  document.fonts?.ready.then(() => syncFilterSliderThumb(getActiveFilterBtn()));
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => syncFilterSliderThumb(getActiveFilterBtn())).observe(filterBar);
  }
}

// 5. Options Dialog Live Customization
const optName = document.getElementById('opt-name');
const optRole = document.getElementById('opt-role');
const optYear = document.getElementById('opt-year');
const optEmbers = document.getElementById('opt-embers');
const optTags = document.getElementById('opt-tags');

optName.addEventListener('input', () => {
  const val = optName.value.trim() || 'ANKUSH KASHYAP';
  document.getElementById('profile-heading').textContent = val.toUpperCase();
});

optRole.addEventListener('input', () => {
  const val = optRole.value.trim() || 'CONTENT CREATOR';
  document.querySelector('.hero-role span:last-child').textContent = val.toUpperCase();
});

optYear.addEventListener('input', () => {
  const val = optYear.value.trim() || '2025';
  const heroYear = document.querySelector('.hero-year');
  const thankYouYear = document.querySelector('.thank-you-year');
  if (heroYear) heroYear.textContent = val;
  if (thankYouYear) thankYouYear.textContent = val;
});

optEmbers.addEventListener('change', () => {
  document.body.classList.toggle('hide-embers', !optEmbers.checked);
});

optTags.addEventListener('change', () => {
  document.body.classList.toggle('hide-sample-tags', !optTags.checked);
});

// 6. Copy Social Handles with Accessible Status Toast
const toastEl = document.getElementById('toast-status');
let toastTimer;

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove('is-visible');
  }, 2400);
}

for (const row of document.querySelectorAll('.social-row[data-copy]')) {
  row.addEventListener('click', async () => {
    const handle = row.dataset.copy;
    try {
      await navigator.clipboard.writeText(handle);
      showToast(`Copied ${handle} to clipboard`);
    } catch {
      showToast(`Handle: ${handle}`);
    }
  });
}

// 7. Interactive High-Detail Monochrome Binary-Bit Portrait
function initBinaryPortrait() {
  const stage = document.getElementById('binary-portrait-stage');
  const trigger = stage?.querySelector('.binary-portrait-trigger');
  const sourceImg = document.getElementById('binary-source-img');
  const canvas = document.getElementById('binary-portrait-canvas');
  if (!stage || !trigger || !sourceImg || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 456;
  const H = 570;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Pre-bake crisp monochrome '0' and '1' sprites scaled cleanly on a 3px integer grid
  function createDigitSprite(digit) {
    const s = document.createElement('canvas');
    s.width = 20;
    s.height = 20;
    const sctx = s.getContext('2d');
    sctx.fillStyle = '#ffffff';
    sctx.font = '700 18px ui-monospace, "Cascadia Mono", Consolas, monospace';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText(digit, 10, 10.5);
    return s;
  }

  const step = 3;
  const sprite0 = createDigitSprite('0');
  const sprite1 = createDigitSprite('1');

  const restingCanvas = document.createElement('canvas');
  restingCanvas.width = W * dpr;
  restingCanvas.height = H * dpr;
  const rctx = restingCanvas.getContext('2d');
  rctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  let particles = [];
  let rowBuckets = [];
  const activeParticles = [];
  let rafId = 0;
  let pausedByVisibility = false;
  let cachedRect = null;
  let dirtyBounds = null;
  let needsParticleScan = false;
  const pointer = { x: -9999, y: -9999, active: false };
  const radius = 52;
  const radiusSq = radius * radius;
  const holeRatio = 0.18;

  function buildParticlesFromImage() {
    const offscreen = document.createElement('canvas');
    offscreen.width = W;
    offscreen.height = H;
    const octx = offscreen.getContext('2d', { willReadFrequently: true });
    if (!octx) return false;

    const iw = sourceImg.naturalWidth || W;
    const ih = sourceImg.naturalHeight || H;
    const scale = Math.max(W / iw, H / ih);
    const drawW = iw * scale;
    const drawH = ih * scale;
    const offsetX = (W - drawW) * 0.5;
    const offsetY = 0;

    octx.drawImage(sourceImg, offsetX, offsetY, drawW, drawH);

    let pixels;
    try {
      pixels = octx.getImageData(0, 0, W, H).data;
    } catch {
      return false;
    }

    const lumMap = new Float32Array(W * H);
    for (let i = 0; i < W * H; i++) {
      const p = i * 4;
      lumMap[i] = (0.299 * pixels[p] + 0.587 * pixels[p + 1] + 0.114 * pixels[p + 2]) / 255;
    }

    const nextParticles = [];
    const nextBuckets = Array.from({ length: Math.ceil(H / step) }, () => []);
    rctx.clearRect(0, 0, W, H);

    const upperFullY = H * 0.28;
    const upperFadeEndY = H * 0.38;

    for (let y = 2; y < H - 2; y += step) {
      const fadeY = y > H * 0.8 ? Math.max(0, 1 - (y - H * 0.8) / (H * 0.2)) : 1;
      if (fadeY <= 0.05) continue;
      const rowIdx = Math.floor(y / step);

      let upperWeight = 0;
      if (y <= upperFullY) {
        upperWeight = 1;
      } else if (y < upperFadeEndY) {
        const t = (y - upperFullY) / (upperFadeEndY - upperFullY);
        upperWeight = 1 - t * t * (3 - 2 * t);
      }

      for (let x = 2; x < W - 2; x += step) {
        const idx = y * W + x;
        const centerLum = lumMap[idx];
        const avgNeighbor =
          (lumMap[idx - 2] + lumMap[idx + 2] + lumMap[idx - W * 2] + lumMap[idx + W * 2]) * 0.25;
        const sharpened = Math.max(0, Math.min(1, centerLum + (centerLum - avgNeighbor) * 1.65));

        if (sharpened < 0.065) continue;

        const baseT = (sharpened - 0.065) / 0.935;
        const norm = Math.pow(baseT, 0.58);
        const upperNorm = Math.pow(Math.min(1, baseT * 1.55), 0.42);

        const bodyAlpha = Math.min(1, (0.24 + norm * 0.76) * fadeY);
        const upperAlpha = Math.min(1, (0.48 + upperNorm * 0.52) * fadeY);
        const alpha = bodyAlpha + (upperAlpha - bodyAlpha) * upperWeight;

        const bodySize = 2.3 + norm * 0.72;
        const upperSize = 2.18 + upperNorm * 0.54;
        const size = bodySize + (upperSize - bodySize) * upperWeight;

        const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        const bit = (hash & 1) === 1 ? 1 : 0;
        const centerAngle = ((hash & 7) * Math.PI) / 4;

        const p = {
          homeX: x,
          homeY: y,
          x,
          y,
          size,
          bit,
          alpha,
          isActive: false,
          centerUx: Math.cos(centerAngle),
          centerUy: Math.sin(centerAngle),
        };

        nextParticles.push(p);
        nextBuckets[rowIdx].push(p);

        rctx.globalAlpha = alpha;
        rctx.drawImage(bit === 1 ? sprite1 : sprite0, x - size * 0.5, y - size * 0.5, size, size);
      }
    }

    rctx.globalAlpha = 1;
    if (nextParticles.length === 0) return false;
    particles = nextParticles;
    rowBuckets = nextBuckets;
    activeParticles.length = 0;
    dirtyBounds = null;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(restingCanvas, 0, 0, W, H);
    trigger.classList.add('is-binary-ready');
    return true;
  }

  function activateNearbyParticles() {
    if (reducedMotionQuery.matches || !pointer.active || rowBuckets.length === 0) return;
    const minRow = Math.max(0, Math.floor((pointer.y - radius) / step));
    const maxRow = Math.min(rowBuckets.length - 1, Math.floor((pointer.y + radius) / step));

    for (let r = minRow; r <= maxRow; r++) {
      const bucket = rowBuckets[r];
      for (let i = 0; i < bucket.length; i++) {
        const p = bucket[i];
        if (p.isActive) continue;
        const dx = p.homeX - pointer.x;
        if (dx > radius || dx < -radius) continue;
        const dy = p.homeY - pointer.y;
        if (dx * dx + dy * dy < radiusSq) {
          p.isActive = true;
          activeParticles.push(p);
        }
      }
    }
  }

  function renderFrame() {
    rafId = 0;
    if (pausedByVisibility || particles.length === 0) return;

    if (needsParticleScan) {
      needsParticleScan = false;
      activateNearbyParticles();
    }

    // Restore only the dirty patch touched on previous frame using clip for DPI-safe crispness
    if (dirtyBounds) {
      const dx = Math.max(0, Math.floor(dirtyBounds.minX));
      const dy = Math.max(0, Math.floor(dirtyBounds.minY));
      const dw = Math.min(W - dx, Math.ceil(dirtyBounds.maxX) - dx);
      const dh = Math.min(H - dy, Math.ceil(dirtyBounds.maxY) - dy);
      if (dw > 0 && dh > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(dx, dy, dw, dh);
        ctx.clip();
        ctx.clearRect(dx, dy, dw, dh);
        ctx.drawImage(restingCanvas, 0, 0, W, H);
        ctx.restore();
      }
    } else {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(restingCanvas, 0, 0, W, H);
    }

    const reduceMotion = reducedMotionQuery.matches;
    if (reduceMotion) {
      for (let i = 0; i < activeParticles.length; i++) {
        const p = activeParticles[i];
        p.x = p.homeX;
        p.y = p.homeY;
        p.isActive = false;
      }
      activeParticles.length = 0;
      dirtyBounds = null;
      return;
    }

    let needsNextFrame = false;
    let nextMinX = W;
    let nextMinY = H;
    let nextMaxX = 0;
    let nextMaxY = 0;

    // Update only active particles; drop those settled back at home
    for (let i = activeParticles.length - 1; i >= 0; i--) {
      const p = activeParticles[i];
      let targetX = p.homeX;
      let targetY = p.homeY;

      if (pointer.active) {
        const dx = p.homeX - pointer.x;
        const dy = p.homeY - pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < radiusSq) {
          const dist = Math.sqrt(distSq);
          const ux = dist > 0.01 ? dx / dist : p.centerUx;
          const uy = dist > 0.01 ? dy / dist : p.centerUy;
          const u = dist / radius;
          const oneMinusU = 1 - u;
          const pushDist = radius * holeRatio * oneMinusU * (1 + 1.8 * u);
          targetX = p.homeX + ux * pushDist;
          targetY = p.homeY + uy * pushDist;
        }
      }

      p.x += (targetX - p.x) * 0.22;
      p.y += (targetY - p.y) * 0.22;

      const pad = p.size * 1.8 + 4;
      if (p.homeX - pad < nextMinX) nextMinX = p.homeX - pad;
      if (p.homeY - pad < nextMinY) nextMinY = p.homeY - pad;
      if (p.homeX + pad > nextMaxX) nextMaxX = p.homeX + pad;
      if (p.homeY + pad > nextMaxY) nextMaxY = p.homeY + pad;
      if (p.x - pad < nextMinX) nextMinX = p.x - pad;
      if (p.y - pad < nextMinY) nextMinY = p.y - pad;
      if (p.x + pad > nextMaxX) nextMaxX = p.x + pad;
      if (p.y + pad > nextMaxY) nextMaxY = p.y + pad;

      const remaining = Math.abs(targetX - p.x) + Math.abs(targetY - p.y);
      if (remaining < 0.14) {
        p.x = targetX;
        p.y = targetY;
        if (targetX === p.homeX && targetY === p.homeY) {
          p.isActive = false;
          activeParticles[i] = activeParticles[activeParticles.length - 1];
          activeParticles.pop();
        }
      } else {
        needsNextFrame = true;
      }
    }

    // Pass 1: erase resting cells for moving/displaced particles
    for (let i = 0; i < activeParticles.length; i++) {
      const p = activeParticles[i];
      ctx.clearRect(p.homeX - 1.5, p.homeY - 1.5, 3, 3);
    }

    // Pass 2: draw symmetrically spread active binary digits with convex bulge swell
    for (let i = 0; i < activeParticles.length; i++) {
      const p = activeParticles[i];
      const disp = Math.hypot(p.x - p.homeX, p.y - p.homeY);
      const dispRatio = Math.min(1, disp / (radius * 0.22));
      const drawSize = p.size * (1 + 0.34 * dispRatio);
      ctx.globalAlpha = Math.min(1, Math.max(dispRatio * 0.68, p.alpha) + (1 - p.alpha) * 0.8 * dispRatio);
      ctx.drawImage(
        p.bit === 1 ? sprite1 : sprite0,
        p.x - drawSize * 0.5,
        p.y - drawSize * 0.5,
        drawSize,
        drawSize,
      );
    }

    ctx.globalAlpha = 1;
    dirtyBounds = activeParticles.length > 0 ? { minX: nextMinX, minY: nextMinY, maxX: nextMaxX, maxY: nextMaxY } : null;

    if (needsNextFrame) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  function scheduleRender() {
    if (!pausedByVisibility && !rafId && particles.length > 0) {
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  const invalidateRect = () => {
    cachedRect = null;
  };
  window.addEventListener('scroll', invalidateRect, { passive: true });
  window.addEventListener('resize', invalidateRect, { passive: true });

  function updatePointer(event) {
    if (!cachedRect) cachedRect = canvas.getBoundingClientRect();
    if (!cachedRect.width || !cachedRect.height) return;
    pointer.x = ((event.clientX - cachedRect.left) / cachedRect.width) * W;
    pointer.y = ((event.clientY - cachedRect.top) / cachedRect.height) * H;
    pointer.active = true;
    needsParticleScan = true;
    scheduleRender();
  }

  trigger.addEventListener('pointerenter', (event) => {
    cachedRect = canvas.getBoundingClientRect();
    updatePointer(event);
  });
  trigger.addEventListener('pointermove', updatePointer);
  trigger.addEventListener('pointerleave', () => {
    pointer.active = false;
    scheduleRender();
  });

  if ('contentVisibility' in document.documentElement.style) {
    stage.addEventListener('contentvisibilityautostatechange', (event) => {
      pausedByVisibility = event.skipped;
      if (pausedByVisibility && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!pausedByVisibility) {
        scheduleRender();
      }
    });
  } else {
    const visObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          pausedByVisibility = !entry.isIntersecting;
          if (pausedByVisibility && rafId) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          } else if (!pausedByVisibility) {
            scheduleRender();
          }
        }
      },
      { rootMargin: '200px' },
    );
    visObserver.observe(stage);
  }

  const startWhenLoaded = () => {
    if (buildParticlesFromImage()) {
      scheduleRender();
    }
  };

  if (sourceImg.complete && sourceImg.naturalWidth > 0) {
    startWhenLoaded();
  } else {
    sourceImg.addEventListener('load', startWhenLoaded, { once: true });
  }
}

function initSnowfall() {
  const backField = document.getElementById('snow-back');
  const midField = document.getElementById('snow-mid');
  const frontField = document.getElementById('snow-front');
  if (!backField || !midField || !frontField) return;

  // Four intricate hexagonal winter snow-crystal designs
  const crystalSvgs = [
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 10L7.5 9.5l.5-3M19.5 14l-3 .5-.5 3M19.5 10l-3-.5-.5-3M4.5 14l3 .5.5 3"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"><path d="M12 1.5v21M2.9 6.75l18.2 10.5M21.1 6.75L2.9 17.25"/><polygon points="12,8 15.5,10 15.5,14 12,16 8.5,14 8.5,10" stroke-width="1.15"/><path d="M10 4l2 2 2-2M10 20l2-2 2 2"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/><circle cx="12" cy="12" r="2.6" stroke-width="1.1"/></svg>',
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9 5l3 2.6L15 5M9 19l3-2.6L15 19M5.5 11.2l3-.8-.2-3M18.5 12.8l-3 .8.2 3M18.5 11.2l-3-.8.2-3M5.5 12.8l3 .8-.2 3"/></svg>',
  ];

  function populateLayer(container, count, minSize, maxSize, minDur, maxDur, minAlpha, maxAlpha, nearBlur) {
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const flake = document.createElement('span');
      flake.className = nearBlur ? 'snowflake is-near' : 'snowflake';
      const t = ((i * 7 + 3) % count) / Math.max(1, count - 1);
      const size = (minSize + t * (maxSize - minSize)).toFixed(1);
      const left = ((i * 31 + 9) % 96) + 2;
      const dur = (minDur + ((i * 13) % 7) * ((maxDur - minDur) / 6)).toFixed(1);
      const delay = -(((i * 3.9 + 1.2) % maxDur)).toFixed(1);
      const drift = ((i % 2 === 0 ? 1 : -1) * (12 + (i % 22))).toFixed(0);
      const spinEnd = i % 2 === 0 ? 360 : -360;
      const opacity = (minAlpha + t * (maxAlpha - minAlpha)).toFixed(2);
      flake.innerHTML = crystalSvgs[i % crystalSvgs.length];
      flake.style.width = `${size}px`;
      flake.style.height = `${size}px`;
      flake.style.left = `${left}%`;
      flake.style.opacity = opacity;
      flake.style.setProperty('--dur', `${dur}s`);
      flake.style.setProperty('--delay', `${delay}s`);
      flake.style.setProperty('--drift', `${drift}px`);
      flake.style.setProperty('--spin-half', `${spinEnd / 2}deg`);
      flake.style.setProperty('--spin-end', `${spinEnd}deg`);
      if (nearBlur) {
        const blurPx = (0.9 + t * 1.5).toFixed(1);
        flake.style.setProperty('--blur', `${blurPx}px`);
      }
      fragment.appendChild(flake);
    }
    container.appendChild(fragment);
  }

  // Lean snowflake counts for smooth 60fps compositing across all pages
  populateLayer(backField, 14, 6, 11, 15, 22, 0.22, 0.42, false);
  populateLayer(midField, 14, 13, 22, 10, 15, 0.36, 0.62, false);
  populateLayer(frontField, 8, 28, 52, 6.2, 9.5, 0.2, 0.44, true);
}

function initImageDownloadProtection() {
  for (const img of document.querySelectorAll('img')) {
    img.draggable = false;
  }

  document.addEventListener('contextmenu', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest('video')) return;
    if (
      target.closest(
        'img, picture, .bento-card, .chibi-card, .reel-card, .contact-avatar-btn, .archive-card, #profile-binary-portrait, #media-dialog .dialog-stage'
      )
    ) {
      e.preventDefault();
    }
  });

  document.addEventListener('dragstart', (e) => {
    const target = e.target;
    if (!(target instanceof Element)) return;
    if (target.closest('img, picture, canvas, .bento-card, .chibi-card, .reel-card, #media-dialog')) {
      e.preventDefault();
    }
  });
}

function initContactOrbit() {
  const contactSection = document.getElementById('contact');
  if (!contactSection) return;
  const stickyStage = contactSection.querySelector('.contact-sticky-stage');
  const arcSvg = contactSection.querySelector('.contact-arc-svg');
  const items = Array.from(contactSection.querySelectorAll('.social-stack li'));
  const endAngles = [-122, -158, -194];
  const radius = 138;

  const syncStageTop = () => {
    if (!stickyStage) return;
    const stageH = stickyStage.offsetHeight;
    const offset = Math.min(0, window.innerHeight - stageH);
    stickyStage.style.setProperty('--contact-sticky-top', `${offset}px`);
    contactSection.style.setProperty('--contact-stage-h', `${stageH}px`);
  };
  syncStageTop();
  window.addEventListener('resize', syncStageTop, { passive: true });
  if (stickyStage && 'ResizeObserver' in window) {
    new ResizeObserver(syncStageTop).observe(stickyStage);
  }

  let rafId = 0;
  let initialized = false;
  let currentProgress = 1;
  let targetProgress = 1;

  // Quintic smootherstep for gentle, continuous slow fade & curve entry
  const easeSmooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);

  const computeTargetProgress = () => {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    if (reducedMotionQuery.matches) return 1;
    const rect = contactSection.getBoundingClientRect();
    const totalRunway = Math.max(1, contactSection.offsetHeight - vh);
    const raw = (vh * 0.36 - rect.top) / (totalRunway * 0.88 + vh * 0.36);
    return Math.max(0, Math.min(1, raw));
  };

  const renderProgress = (progress) => {
    if (window.innerWidth <= 680) {
      if (arcSvg) {
        arcSvg.style.opacity = '';
        arcSvg.style.transform = '';
      }
      for (const item of items) {
        item.style.opacity = '';
        item.style.transform = '';
        item.style.pointerEvents = '';
      }
      return;
    }

    if (arcSvg) {
      const tArc = Math.max(0, Math.min(1, progress / 0.58));
      const eArc = easeSmooth(tArc);
      const opacityArc = Math.pow(eArc, 1.3);
      const deg = (1 - eArc) * 145;
      arcSvg.style.opacity = opacityArc.toFixed(3);
      arcSvg.style.transform = `rotate(${deg.toFixed(2)}deg)`;
    }

    for (let i = 0; i < items.length; i++) {
      // Stagger Gmail -> YouTube -> Instagram so leading icons clear earlier slots without overlapping
      const orderIndex = items.length - 1 - i;
      const start = 0.05 + orderIndex * 0.12;
      const t = Math.max(0, Math.min(1, (progress - start) / 0.56));
      const e = easeSmooth(t);
      const opacity = Math.pow(e, 1.35);
      const endDeg = endAngles[i] ?? -122;
      const deg = endDeg + 115 - 115 * e;
      const rad = (deg * Math.PI) / 180;
      const x = (radius * Math.cos(rad)).toFixed(2);
      const y = (radius * Math.sin(rad)).toFixed(2);
      const scale = (0.72 + 0.28 * e).toFixed(3);
      items[i].style.opacity = opacity.toFixed(3);
      items[i].style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
      items[i].style.pointerEvents = opacity > 0.2 ? 'auto' : 'none';
    }
  };

  const tick = () => {
    rafId = 0;
    const diff = targetProgress - currentProgress;
    if (Math.abs(diff) <= 0.0008 || reducedMotionQuery.matches) {
      currentProgress = targetProgress;
      renderProgress(currentProgress);
      return;
    }
    currentProgress += diff * 0.085;
    renderProgress(currentProgress);
    rafId = requestAnimationFrame(tick);
  };

  const onScrollOrResize = () => {
    targetProgress = computeTargetProgress();
    if (!initialized) {
      initialized = true;
      currentProgress = targetProgress;
      renderProgress(currentProgress);
      return;
    }
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });
  reducedMotionQuery.addEventListener('change', onScrollOrResize);
  onScrollOrResize();
}

initSnowfall();
initBinaryPortrait();
initImageDownloadProtection();
initContactOrbit();
