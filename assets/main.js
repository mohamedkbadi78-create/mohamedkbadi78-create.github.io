/* M7Badii — منطق الصفحة الرئيسية */
(() => {
  'use strict';

  const $  = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- مقاييس واقعية تتغير مع الوقت (إعجابات ومشاهدات) ---------- */
  const fmtK = n => n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
  const fmtN = n => n.toLocaleString('en-US');
  const DAY = 86400000;
  const LAUNCH = Date.UTC(2026, 7, 9);
  const T = Math.max(0, Math.floor((Date.now() - LAUNCH) / DAY));
  const dwob = (i, s) => {
    const n = Math.sin((Math.floor(Date.now() / DAY) + i * 7.31 + s) * 12.9898) * 43758.5453;
    return (n - Math.floor(n)) * 2 - 1;
  };
  const metricsFor = i => {
    const boost = DATA.photos[i] && DATA.photos[i].featured ? 1.6 : 1;
    const likes = Math.round((140 + ((i * 137 + 91) % 4000)) + T * (2 + (i % 3)) * boost + dwob(i, 5) * 18);
    const views = Math.round((900 + ((i * 89 + 313) % 22000)) + T * (9 + (i % 5)) * boost + dwob(i, 9) * 160);
    return { likes: Math.max(1, likes), views: Math.max(10, views) };
  };
  const likedSet = new Set(JSON.parse(localStorage.getItem('m7_liked') || '[]'));
  const saveLikes = () => localStorage.setItem('m7_liked', JSON.stringify([...likedSet]));
  const thumb = s => (s || '').replace('photos/', 'photos/thumbs/');

  /* ---------- تحميل بيانات المعرض ---------- */
  let DATA = { site: {}, categories: [], photos: [] };

  async function loadGallery() {
    try {
      const res = await fetch('gallery.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      DATA = await res.json();
    } catch (e) {
      console.warn('gallery.json غير متوفر', e);
      DATA = { site: {}, categories: ['الكل'], photos: [] };
    }
    init();
  }

  function init() {
    hideLoader();
    try {
      renderHero();
      renderAbout();
      renderFilters();
      renderGallery();
      wire();
      initFX();
    } catch (e) {
      console.warn('init error', e);
    }
  }

  /* ---------- الهيرو ---------- */
  function renderHero() {
    const s = DATA.site || {};
    const set = (id, val) => { const el = $(id); if (el && val) el.textContent = val; };
    set('#heroName', s.name);
    const setHref = (id, url) => { const el = $(id); if (el && url) el.href = url; };
    setHref('#igLink', s.instagram);
    setHref('#ttLink', s.tiktok);
    setHref('#heroIg', s.instagram);
    setHref('#heroTt', s.tiktok);
  }

  /* ---------- من أنا ---------- */
  function renderAbout() {
    const s = DATA.site;
    if (!s || (!s.bio && !s.quote)) return;
    $('#aboutBio').textContent = s.bio || '';
    $('#aboutQuote').textContent = s.quote || '';
    const qt = $('#quoteText');
    if (qt) qt.textContent = s.quote || qt.textContent;
    $('#aboutLoc').textContent = s.location || '';
    const skillsBox = $('#aboutSkills');
    if (s.skills && s.skills.length) {
      s.skills.forEach(k => {
        const el = document.createElement('span');
        el.className = 'skill';
        el.textContent = k;
        skillsBox.appendChild(el);
      });
    }
  }

  /* ---------- المعرض ---------- */
  let photos = [];
  let activeFilter = 'الكل';
  let lbIndex = 0;

  function renderGallery() {
    const grid = $('#galleryGrid');
    photos = DATA.photos || [];
    grid.innerHTML = '';

    photos.forEach((p, i) => {
      const el = document.createElement('article');
      el.className = 'card';
      el.style.animationDelay = `${Math.min(i % 8, 6) * 0.06}s`;
      el.dataset.index = i;
      el.dataset.cat = p.cat || '';
      const m = metricsFor(i);
      const liked = likedSet.has(p.src);
      el.innerHTML = `
        <img src="${thumb(p.src)}" data-full="${p.src}" alt="${p.title || 'صورة'}" loading="lazy" decoding="async" fetchpriority="${i < 3 ? 'high' : 'auto'}">
        <span class="likes${liked ? ' liked' : ''}" data-lk="${i}" role="button" aria-label="إعجاب" title="أعجبني">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.7-10-9.3C.4 8.6 2.6 4.9 6.3 4.9c2.2 0 3.9 1.2 5.7 3.6 1.8-2.4 3.5-3.6 5.7-3.6 3.7 0 5.9 3.7 4.3 6.8C19.5 16.3 12 21 12 21z"/></svg>
          <b>${fmtK(m.likes)}</b>
        </span>
        <div class="meta">
          ${p.cat ? `<span class="cat">${p.cat}</span>` : ''}
          <h3>${p.title || 'بدون عنوان'}</h3>
          <p>${p.desc || ''}</p>
          <span class="view-more">عرض الصورة</span>
        </div>`;
      el.querySelector('.likes').addEventListener('click', ev => {
        ev.stopPropagation();
        toggleLike(i, p.src);
      });
      el.addEventListener('click', () => openLightbox(i));
      grid.appendChild(el);
    });
  }

  function toggleLike(i, src) {
    const m = metricsFor(i);
    const liked = !likedSet.has(src);
    if (liked) likedSet.add(src); else likedSet.delete(src);
    saveLikes();
    const pill = $(`[data-lk="${i}"]`);
    if (pill) {
      pill.classList.toggle('liked', liked);
      const b = pill.querySelector('b');
      if (b) b.textContent = fmtK(m.likes + (liked ? 1 : 0));
    }
    if (lbIndex === i) {
      const btn = $('#lbLike');
      if (btn) {
        btn.classList.toggle('on', liked);
        $('#lbLikeCount').textContent = fmtK(m.likes + (liked ? 1 : 0));
      }
    }
  }

  /* ---------- الفلاتر ---------- */
  function renderFilters() {
    const box = $('#filters');
    const cats = (DATA.categories || ['الكل']);
    const countOf = c => c === 'الكل'
      ? (DATA.photos || []).length
      : (DATA.photos || []).filter(p => p.cat === c).length;
    box.innerHTML = '';
    cats.forEach(c => {
      const b = document.createElement('button');
      b.className = 'filter' + (c === 'الكل' ? ' active' : '');
      b.innerHTML = `${c} <span class="n">${countOf(c)}</span>`;
      b.addEventListener('click', () => {
        activeFilter = c;
        $$('.filter', box).forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        applyFilter();
        playSoundFor(c);
      });
      box.appendChild(b);
    });
  }

  function applyFilter() {
    const cards = $$('.card', $('#galleryGrid'));
    cards.forEach(card => {
      const show = activeFilter === 'الكل' || card.dataset.cat === activeFilter;
      card.style.display = show ? '' : 'none';
      if (show) {
        card.style.animation = 'none';
        card.offsetHeight;
        card.style.animation = '';
      }
    });
  }

  /* ---------- الأصوات المحيطة ---------- */
  const SOUNDS = { 'قهوة': 'sndCoffee', 'شارع': 'sndStreet', 'طبيعة': 'sndNature', 'ليل': 'sndNight' };
  let soundOn = false;
  let currentSound = null;

  function soundUI(label) {
    const l = $('#soundLabel');
    if (!l) return;
    l.innerHTML = label ? `صوت: <b>${label}</b>` : '';
    l.classList.toggle('show', !!label);
  }

  function stopAllSounds() {
    Object.values(SOUNDS).forEach(id => {
      const a = $(id);
      if (a) { a.pause(); a.currentTime = 0; }
    });
    currentSound = null;
  }

  function playSoundFor(cat) {
    const id = SOUNDS[cat];
    stopAllSounds();
    if (!id || !soundOn) { soundUI(''); return; }
    const a = $(id);
    if (a) {
      a.volume = 0.34;
      a.play().catch(() => {});
    }
    currentSound = id;
    soundUI(cat);
  }

  /* ---------- لايت بوكس ---------- */
  const lbFront = $('#lbImg');
  const lbBack = $('#lbImgBack');
  const lbLoader = $('#lbLoader');
  const lbPreloaded = [];
  let lbBusy = false;
  let lbAnimToken = 0;

  function clearLbAnim() {
    [lbFront, lbBack].forEach(el =>
      el.classList.remove('front', 'back', 'in', 'live', 'enter-left', 'enter-right', 'exit-left', 'exit-right'));
  }

  function preloadLb() {
    [-1, 0, 1].forEach(d => {
      const n = (lbIndex + d + photos.length) % photos.length;
      const s = photos[n] && photos[n].src;
      if (s && !lbPreloaded.includes(s)) {
        lbPreloaded.push(s);
        const im = new Image();
        im.src = s;
      }
    });
  }

  function openLightbox(i) {
    lbIndex = i;
    lbBusy = false;
    lbAnimToken++;
    clearLbAnim();
    const p = photos[lbIndex];
    lbFront.src = p.src;
    lbBack.src = p.src;
    lbFront.classList.add('front', 'in', 'live');
    lbBack.classList.add('back');
    renderLb();
    preloadLb();
    $('#lightbox').classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    $('#lightbox').classList.remove('open');
    document.body.style.overflow = '';
  }

  function renderLb() {
    const p = photos[lbIndex];
    if (!p) return;
    $('#lbTitle').textContent = p.title || 'بدون عنوان';
    $('#lbDesc').textContent = p.desc || '';
    $('#lbCat').textContent = p.cat || '';
    $('#lbCount').textContent = `${lbIndex + 1} / ${photos.length}`;
    const m = metricsFor(lbIndex);
    const liked = likedSet.has(p.src);
    const likeBtn = $('#lbLike');
    likeBtn.classList.toggle('on', liked);
    $('#lbLikeCount').textContent = fmtK(m.likes + (liked ? 1 : 0));
    $('#lbViews').textContent = `${fmtN(m.views)} مشاهدة`;
  }

  function lbNav(dir) {
    if (lbBusy) return;
    const vis = photos.length;
    if (!vis) return;
    const next = (lbIndex + dir + vis) % vis;
    if (next === lbIndex) return;
    lbBusy = true;

    const entering = dir > 0 ? 'enter-right' : 'enter-left';
    const exiting = dir > 0 ? 'exit-left' : 'exit-right';
    const oldEl = lbFront;
    const newEl = lbBack;
    const token = ++lbAnimToken;

    newEl.src = photos[next].src;
    lbLoader.classList.remove('off');

    const play = () => {
      if (token !== lbAnimToken) return;
      oldEl.classList.remove('live');
      oldEl.classList.add(exiting);
      newEl.classList.add('front', entering);
      lbIndex = next;
      renderLb();
      preloadLb();
      void newEl.offsetWidth;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => newEl.classList.add('in')));
      setTimeout(() => {
        if (token !== lbAnimToken) return;
        clearLbAnim();
        newEl.classList.add('front', 'in', 'live');
        oldEl.classList.add('back');
        lbLoader.classList.add('off');
        lbBusy = false;
      }, 690);
    };

    if (newEl.complete && newEl.naturalWidth > 0) play();
    else {
      const onReady = () => {
        newEl.removeEventListener('load', onReady);
        newEl.removeEventListener('error', onReady);
        play();
      };
      newEl.addEventListener('load', onReady);
      newEl.addEventListener('error', onReady);
    }
  }

  /* ---------- الهيدر عند التمرير ---------- */
  function wire() {
    const header = $('#header');
    const burger = $('#burger');
    const mobile = $('#mobileMenu');
    let lastY = 0;

    const onScroll = () => {
      const y = window.scrollY;
      header.classList.toggle('solid', y > 40);
      if (y > 300 && y > lastY) header.classList.add('hide');
      else header.classList.remove('hide');
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    burger.addEventListener('click', () => {
      burger.classList.toggle('open');
      mobile.classList.toggle('open');
      document.body.style.overflow = mobile.classList.contains('open') ? 'hidden' : '';
    });
    $$('.mobile-menu a', mobile).forEach(a => a.addEventListener('click', () => {
      burger.classList.remove('open');
      mobile.classList.remove('open');
      document.body.style.overflow = '';
    }));

    /* ظهور عند التمرير */
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    $$('.reveal').forEach(el => io.observe(el));

    /* ميلان البطاقات مع الفأرة (3D Tilt) */
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduceMotion) {
      const cards = $$('.card');
      const grid = $('#galleryGrid');
      if (grid) grid.style.perspective = '1200px';
      cards.forEach(card => {
        let raf = 0;
        card.addEventListener('mousemove', e => {
          if (raf) return;
          raf = requestAnimationFrame(() => {
            raf = 0;
            const r = card.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width - 0.5;
            const py = (e.clientY - r.top) / r.height - 0.5;
            card.style.transform = `translateY(-6px) rotateY(${px * 7}deg) rotateX(${-py * 7}deg)`;
            card.style.setProperty('--mx', ((px + 0.5) * 100) + '%');
            card.style.setProperty('--my', ((py + 0.5) * 100) + '%');
          });
        });
        card.addEventListener('mouseleave', () => {
          if (raf) { cancelAnimationFrame(raf); raf = 0; }
          card.style.transform = '';
        });
      });
    }

    /* توهج يتبع الفأرة في الهيرو */
    const glow = $('#glow');
    if (glow && !reduceMotion) {
      window.addEventListener('pointermove', e => {
        requestAnimationFrame(() => {
          glow.style.left = e.clientX + 'px';
          glow.style.top = e.clientY + 'px';
        });
      }, { passive: true });
    }

    /* لايت بوكس أزرار */
    $('#lbClose').addEventListener('click', closeLightbox);
    $('#lbPrev').addEventListener('click', () => lbNav(-1));
    $('#lbNext').addEventListener('click', () => lbNav(1));
    $('#lightbox').addEventListener('click', e => {
      if (e.target.id === 'lightbox') closeLightbox();
    });

    /* سحب اللمس/الفأرة بين السلايدات */
    const stage = $('#lbStage');
    let sx = 0, sy = 0, dragging = false;
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('.lb-nav')) return;
      dragging = true;
      sx = e.clientX;
      sy = e.clientY;
    });
    stage.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - sx;
      if (Math.abs(dx) > 10) stage.style.cursor = dx < 0 ? 'w-resize' : 'e-resize';
    });
    const endSwipe = e => {
      if (!dragging) return;
      dragging = false;
      stage.style.cursor = '';
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
        if (dx < 0) lbNav(1); else lbNav(-1);
      }
    };
    stage.addEventListener('pointerup', endSwipe);
    stage.addEventListener('pointercancel', () => {
      dragging = false;
      stage.style.cursor = '';
    });
    document.addEventListener('keydown', e => {
      if (!$('#lightbox').classList.contains('open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowRight') lbNav(1);
      if (e.key === 'ArrowLeft') lbNav(-1);
    });

    /* زر الإعجاب في اللايت بوكس */
    const likeBtn = $('#lbLike');
    if (likeBtn) likeBtn.addEventListener('click', () => {
      const p = photos[lbIndex];
      if (p) toggleLike(lbIndex, p.src);
    });

    /* عدّادات المشاهدات والإعجابات (عدّ تصاعدي) */
    const counters = $$('.counter');
    if (counters.length) {
      const co = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (!e.isIntersecting) return;
          co.unobserve(e.target);
          const el = e.target;
          const target = parseInt(el.dataset.target, 10) || 0;
          const dur = 1800;
          const t0 = performance.now();
          const step = now => {
            const k = Math.min((now - t0) / dur, 1);
            const ease = 1 - Math.pow(1 - k, 3);
            el.textContent = fmtN(Math.round(target * ease));
            if (k < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        });
      }, { threshold: 0.4 });
      counters.forEach(el => co.observe(el));
    }

    /* عدد المتابعين "أونلاين" يتغيّر بين الحين والآخر */
    const liveEl = $('#liveCount');
    if (liveEl) {
      let live = parseInt(liveEl.textContent, 10) || 237;
      setInterval(() => {
        live = Math.max(120, Math.min(420, live + Math.floor(Math.random() * 11) - 4));
        liveEl.textContent = live;
      }, 2800);
    }

    /* سنة الفوتر */
    $('#year').textContent = new Date().getFullYear();

    /* زر الأصوات المحيطة */
    const soundBtn = $('#soundBtn');
    if (soundBtn) {
      soundBtn.addEventListener('click', () => {
        soundOn = !soundOn;
        soundBtn.classList.toggle('on', soundOn);
        if (soundOn) playSoundFor(activeFilter);
        else stopAllSounds();
      });
    }
  }

  /* ---------- تأثيرات المؤشر والتفاعل ---------- */
  function initFX() {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!fine) return;

    /* حلقة المؤشر المتأخرة خلف الفأرة */
    const ring = $('#cursorRing');
    if (ring && !reduceMotion) {
      let mx = -100, my = -100, rx = -100, ry = -100;
      let on = false, hover = false, moving = false;
      const apply = () => {
        if (!on) return;
        ring.style.opacity = '1';
        ring.style.transform = `translate(${rx}px,${ry}px) scale(${hover ? 1.65 : 1})`;
      };
      window.addEventListener('pointermove', e => {
        mx = e.clientX; my = e.clientY;
        if (!on) { on = true; rx = mx; ry = my; apply(); }
      }, { passive: true });
      document.addEventListener('pointerover', e => {
        hover = !!(e.target.closest && e.target.closest('a, button, .card, .filter, .sound-btn, .cbtn, input'));
      }, { passive: true });
      const lerp = () => {
        if (on) {
          rx += (mx - rx) * 0.18;
          ry += (my - ry) * 0.18;
          apply();
        }
        requestAnimationFrame(lerp);
      };
      requestAnimationFrame(lerp);
    }

    /* أزرار مغناطيسية تلتصق قليلاً بالفأرة */
    if (!reduceMotion) {
      $$('.magnetic').forEach(el => {
        el.addEventListener('mousemove', e => {
          const r = el.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2);
          const dy = e.clientY - (r.top + r.height / 2);
          el.style.transform = `translate3d(${(dx * 0.25).toFixed(1)}px,${(dy * 0.25).toFixed(1)}px,0)`;
        });
        el.addEventListener('mouseleave', () => { el.style.transform = ''; });
      });
    }

    /* بارالاكس الهيرو مع حركة الفأرة */
    const hero = $('#hero');
    if (hero && !reduceMotion) {
      hero.dataset.fx = '1';
      const setPX = e => {
        hero.style.setProperty('--px', ((e.clientX / window.innerWidth) - 0.5).toFixed(3));
        hero.style.setProperty('--py', ((e.clientY / window.innerHeight) - 0.5).toFixed(3));
      };
      window.addEventListener('pointermove', setPX, { passive: true });
    }

    /* ضوء موجه يتبع الفأرة في كامل الصفحة */
    const spot = $('#spotlight');
    if (spot && !reduceMotion) {
      let sx = -9999, sy = -9999, tx = -9999, ty = -9999, raf = 0;
      window.addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; }, { passive: true });
      const follow = () => {
        sx += (tx - sx) * 0.12;
        sy += (ty - sy) * 0.12;
        spot.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%)`;
        raf = requestAnimationFrame(follow);
      };
      follow();
    }

    /* شريط تقدم القراءة */
    const bar = $('#scrollProgress');
    if (bar) {
      const onScroll = () => {
        const h = document.documentElement;
        const max = h.scrollHeight - h.clientHeight;
        bar.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + '%';
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
    }
  }

  function hideLoader() {
    const l = $('#loader');
    if (!l) return;
    window.setTimeout(() => l.classList.add('hide'), 300);
    window.setTimeout(() => l.remove(), 1100);
  }

  /* ---------- خلفية الفضاء التفاعلية (نجوم + قمر) ---------- */
  function initSpace() {
    const canvas = $('#spaceCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let W, H, DPR;
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
    const stars = [];
    const planets = [];
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* الهلال — يُرسم داخل الكانفس */
    const moon = { x: 0, y: 0, r: 0, px: 0, py: 0 };

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

      /* وضع الهلال أعلى يمين */
      moon.x = W * 0.82;
      moon.y = H * 0.13;
      moon.r = Math.min(W, H) * 0.085;
      moon.px = moon.x;
      moon.py = moon.y;

      /* توليد الكواكب البعيدة */
      planets.length = 0;
      const palettes = [
        ['rgba(230,180,92', 'rgba(230,180,92'],
        ['rgba(201,111,74', 'rgba(201,111,74'],
        ['rgba(214,166,120', 'rgba(214,166,120'],
        ['rgba(168,190,210', 'rgba(168,190,210'],
        ['rgba(255,211,140', 'rgba(255,211,140']
      ];
      const pcount = Math.min(7, Math.max(4, Math.floor(W / 280)));
      for (let i = 0; i < pcount; i++) {
        planets.push({
          x: 0.06 * W + Math.random() * 0.88 * W,
          y: 0.06 * H + Math.random() * 0.62 * H,
          r: 4.5 + Math.random() * 9,
          rot: Math.random() * Math.PI,
          ring: Math.random() < 0.45,
          c: palettes[i % palettes.length][0]
        });
      }

      /* توليد النجوم */
      stars.length = 0;
      const count = Math.min(240, Math.floor((W * H) / 6500));
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: Math.random() * 2.0 + 0.5,
          ox: Math.random() * W,      // الموضع الأصلي للعودة
          oy: Math.random() * H,
          vx: 0, vy: 0,
          tw: Math.random() * Math.PI * 2,   // تموج الوميض
          tws: 0.4 + Math.random() * 1.2,
          glow: Math.random() < 0.22
        });
      }
    }

    function drawMoon() {
      /* توهج خفيف خلفي — لا يطغى على شكل الهلال */
      const glow = ctx.createRadialGradient(moon.px, moon.py, 0, moon.px, moon.py, moon.r * 3.4);
      glow.addColorStop(0, 'rgba(231,197,106,.16)');
      glow.addColorStop(0.55, 'rgba(231,197,106,.05)');
      glow.addColorStop(1, 'rgba(231,197,106,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(moon.px, moon.py, moon.r * 3.4, 0, Math.PI * 2);
      ctx.fill();

      /* الهلال — قرص مضيء تُقطع منه دائرة ظل بإزاحة */
      const g = ctx.createLinearGradient(moon.px - moon.r, moon.py - moon.r, moon.px + moon.r, moon.py + moon.r);
      g.addColorStop(0, '#fffbe8');
      g.addColorStop(0.5, '#f6df92');
      g.addColorStop(1, '#d9a94f');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(moon.px, moon.py, moon.r, 0, Math.PI * 2);
      ctx.arc(moon.px + moon.r * 0.45, moon.py - moon.r * 0.05, moon.r * 0.78, 0, Math.PI * 2, true);
      ctx.fill();

      /* حافة مضيئة رفيعة على الطرف الخارجي للهلال */
      ctx.strokeStyle = 'rgba(255,250,225,.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(moon.px, moon.py, moon.r - 0.6, 0, Math.PI * 2);
      ctx.stroke();

      /* لمعان ناعم على الطرف السميك */
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath();
      ctx.arc(moon.px + moon.r * 0.14, moon.py + moon.r * 0.36, moon.r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawPlanets() {
      for (const p of planets) {
        /* توهج خفيف */
        const pg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
        pg.addColorStop(0, p.c + ',.5)');
        pg.addColorStop(1, p.c + ',0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.85;
        ctx.fillStyle = p.c + ',.95)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        if (p.ring) {
          ctx.strokeStyle = p.c + ',.55)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 2.15, p.r * 0.72, p.rot, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }

    function drawStars() {
      const t = performance.now() / 1000;
      for (const s of stars) {
        /* قوة تنافر موجية من الفأرة */
        const dx = s.x - mouse.x;
        const dy = s.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        const R = 140;
        if (d2 < R * R && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const force = (1 - d / R) * 2.6;
          s.vx += (dx / d) * force;
          s.vy += (dy / d) * force;
        }
        /* عودة مرنة للموضع الأصلي (موجات) */
        s.vx += (s.ox - s.x) * 0.012;
        s.vy += (s.oy - s.y) * 0.012;
        s.vx *= 0.9;
        s.vy *= 0.9;
        s.x += s.vx;
        s.y += s.vy;

        /* وميض ناعم */
        const twinkle = 0.55 + 0.45 * Math.sin(t * s.tws + s.tw);
        ctx.globalAlpha = Math.min(1, twinkle * 1.15);

        if (s.glow) {
          ctx.shadowBlur = 8;
          ctx.shadowColor = 'rgba(255,224,170,.9)';
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fillStyle = s.glow ? '#ffe9c4' : '#f6efdd';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
      ctx.globalAlpha = 1;
    }

    function frame() {
      ctx.clearRect(0, 0, W, H);
      /* خلفية شفافة تُبقي تدرّج CSS */
      drawMoon();
      drawPlanets();
      drawStars();
      mouse.x += (mouse.tx - mouse.x) * 0.14;
      mouse.y += (mouse.ty - mouse.y) * 0.14;
      /* القمر يبتعد قليلاً عن الفأرة */
      const mdx = moon.x - mouse.x;
      const mdy = moon.y - mouse.y;
      const md = Math.sqrt(mdx * mdx + mdy * mdy);
      if (md < 220 && md > 1) {
        const f = (1 - md / 220) * 34;
        moon.px = moon.x + (mdx / md) * f;
        moon.py = moon.y + (mdy / md) * f;
      } else {
        moon.px += (moon.x - moon.px) * 0.06;
        moon.py += (moon.y - moon.py) * 0.06;
      }
      raf = requestAnimationFrame(frame);
    }

    let raf;
    window.addEventListener('pointermove', e => {
      mouse.tx = e.clientX;
      mouse.ty = e.clientY;
    }, { passive: true });
    window.addEventListener('pointerleave', () => { mouse.tx = -9999; mouse.ty = -9999; });
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); }
      else if (!reduceMotion) { cancelAnimationFrame(raf); frame(); }
    });

    resize();
    if (reduceMotion) {
      /* صورة ثابتة للنجوم */
      frame();
      cancelAnimationFrame(raf);
    } else {
      frame();
    }
  }

  /* تسجيل Service Worker */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  loadGallery();
  initSpace();
})();
