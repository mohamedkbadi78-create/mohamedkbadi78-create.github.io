/* M7Badii — لوحة إدارة ورفع الصور */
(() => {
  'use strict';

  const $el = (s, c = document) => c.querySelector(s);
  const $$el = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- الحالة ---------- */
  const state = {
    photos: [],            // كل صورة: {id, file(Blob اختياري), src, title, desc, cat, featured, w, h, isNew}
    selectedId: null,
    categories: ['الكل', 'قهوة', 'شارع', 'طبيعة', 'ليل'],
    pendingDelete: null
  };

  let uid = Date.now();

  /* ---------- عناصر ---------- */
  const drop = $el('#dropZone');
  const fileInput = $el('#fileInput');
  const cardsBox = $el('#photoCards');
  const countEl = $el('#photoCount');

  /* ---------- التوست ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $el('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }

  /* ---------- قراءة أبعاد الصورة ---------- */
  function readDims(file) {
    return new Promise(res => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => { res({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
      img.onerror = () => res({ w: 0, h: 0 });
      img.src = url;
    });
  }

  /* ---------- إضافة صور ---------- */
  async function addFiles(files) {
    const list = [...files].filter(f => f.type.startsWith('image/'));
    if (!list.length) return toast('اختر ملفات صور فقط');

    for (const f of list) {
      const dims = await readDims(f);
      const id = 'p' + (uid++);
      state.photos.push({
        id,
        file: f,
        src: URL.createObjectURL(f),
        title: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
        desc: '',
        cat: '',
        featured: false,
        w: dims.w, h: dims.h,
        isNew: true
      });
    }
    if (!state.selectedId) state.selectedId = state.photos[0].id;
    renderCards();
    renderForm();
    toast(`تمت إضافة ${list.length} صورة`);
  }

  /* ---------- عرض البطاقات ---------- */
  function renderCards() {
    countEl.textContent = `${state.photos.length} صورة`;
    if (!state.photos.length) {
      cardsBox.innerHTML = '<div class="empty"><div class="big">📷</div>لا توجد صور بعد — اسحب صورك من الأعلى</div>';
      return;
    }
    cardsBox.innerHTML = '';
    state.photos.forEach(p => {
      const el = document.createElement('div');
      el.className = 'pcard' + (p.id === state.selectedId ? ' selected' : '') + (p.isNew ? ' new' : '');
      el.innerHTML = `
        ${p.isNew ? '<span class="tag-new">جديد</span>' : ''}
        <img src="${p.src}" alt="${p.title}">
        <div class="info">
          <b>${p.title || 'بدون عنوان'} ${p.featured ? '⭐' : ''}</b>
          <span>${p.desc || 'لا وصف بعد'} · ${p.cat || 'بدون تصنيف'}</span>
        </div>
        <div class="actions">
          <button class="mini-btn star" data-act="star" title="${p.featured ? 'إزالة التمييز' : 'تمييز كأفضل صورة'}">
            <svg viewBox="0 0 24 24" fill="${p.featured ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6-5.4-2.9-5.4 2.9 1-6L3.2 9.5l6.1-.9z"/></svg>
          </button>
          <button class="mini-btn del" data-act="del" title="حذف">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg>
          </button>
        </div>`;
      el.addEventListener('click', e => {
        const btn = e.target.closest('[data-act]');
        if (btn) {
          if (btn.dataset.act === 'del') return requestDelete(p.id);
          if (btn.dataset.act === 'star') { p.featured = !p.featured; renderCards(); renderForm(); return; }
        }
        state.selectedId = p.id;
        renderCards();
        renderForm();
      });
      cardsBox.appendChild(el);
    });
  }

  /* ---------- عرض النموذج ---------- */
  function renderForm() {
    const p = state.photos.find(x => x.id === state.selectedId);
    if (!p) {
      $el('#fTitle').value = '';
      $el('#fDesc').value = '';
      $el('#fCat').value = '';
      $el('#fFeatured').value = 'false';
      return;
    }
    $el('#fTitle').value = p.title || '';
    $el('#fDesc').value = p.desc || '';
    $el('#fCat').value = p.cat || '';
    $el('#fFeatured').value = p.featured ? 'true' : 'false';
  }

  /* ---------- تطبيق النموذج ---------- */
  function applyForm() {
    const p = state.photos.find(x => x.id === state.selectedId);
    if (!p) return toast('اختر صورة أولاً');
    p.title = $el('#fTitle').value.trim();
    p.desc = $el('#fDesc').value.trim();
    p.cat = $el('#fCat').value;
    p.featured = $el('#fFeatured').value === 'true';
    renderCards();
    toast('تم تحديث بيانات الصورة');
  }

  /* ---------- حذف ---------- */
  function requestDelete(id) {
    state.pendingDelete = id;
    $el('#confirmModal').classList.add('open');
  }
  $el('#modalCancel').addEventListener('click', () => $el('#confirmModal').classList.remove('open'));
  $el('#modalOk').addEventListener('click', () => {
    const id = state.pendingDelete;
    const idx = state.photos.findIndex(x => x.id === id);
    if (idx > -1) {
      const p = state.photos[idx];
      if (p.file) URL.revokeObjectURL(p.src);
      state.photos.splice(idx, 1);
      if (state.selectedId === id) state.selectedId = state.photos[0] ? state.photos[0].id : null;
      renderCards();
      renderForm();
      toast('تم حذف الصورة');
    }
    $el('#confirmModal').classList.remove('open');
  });

  /* ---------- بناء gallery.json ---------- */
  function buildJSON() {
    const site = {
      name: $el('#sName').value.trim() || 'm7badii',
      brand: 'M7Badii',
      role: $el('#sRole').value.trim(),
      tagline: $el('#sTagline').value.trim(),
      bio: $el('#sBio').value.trim(),
      quote: 'الطبيعة لا تحتاج إلى تعريف… كل ما تحتاجه هو عين تُحسن النظر إليها.',
      email: '',
      whatsapp: '',
      instagram: $el('#sIG').value.trim(),
      tiktok: $el('#sTT').value.trim(),
      location: $el('#sLoc').value.trim()
    };

    const cats = new Set(['الكل']);
    state.photos.forEach(p => { if (p.cat) cats.add(p.cat); });
    const categories = [...cats];

    const photos = state.photos.map((p, i) => ({
      src: p.isNew ? `photos/${slugify(p.title || 'photo')}-${Date.now() % 100000}.${extOf(p.file)}` : p.src,
      title: p.title,
      desc: p.desc,
      cat: p.cat,
      w: p.w || 0,
      h: p.h || 0,
      featured: !!p.featured,
      order: i
    }));

    return JSON.stringify({ site, categories, photos }, null, 2);
  }

  function slugify(s) {
    return (s || 'photo').trim().toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^\u0600-\u06FFa-z0-9\-]/g, '')
      .replace(/-+/g, '-')
      .slice(0, 40) || 'photo';
  }
  function extOf(f) {
    if (!f) return 'jpg';
    const n = f.name.split('.').pop();
    return ['jpg','jpeg','png','webp','gif','avif'].includes(n) ? n : 'jpg';
  }

  /* ---------- حفظ gallery.json ---------- */
  function download(filename, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }

  function saveAll() {
    const json = buildJSON();
    download('gallery.json', json);
    toast('تم تصدير gallery.json — انسخه إلى مجلد الموقع');
  }

  /* ---------- استيراد ---------- */
  async function loadGallery() {
    try {
      const res = await fetch('gallery.json', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const d = await res.json();
      $el('#sName').value = d.site?.name || 'm7badii';
      $el('#sRole').value = d.site?.role || '';
      $el('#sTagline').value = d.site?.tagline || '';
      $el('#sBio').value = d.site?.bio || '';
      $el('#sIG').value = d.site?.instagram || '';
      $el('#sTT').value = d.site?.tiktok || '';
      $el('#sLoc').value = d.site?.location || '';
      state.photos = (d.photos || []).map((p, i) => ({
        id: 'p' + (uid++),
        src: p.src,
        title: p.title || '',
        desc: p.desc || '',
        cat: p.cat || '',
        featured: !!p.featured,
        w: p.w, h: p.h,
        isNew: false
      }));
      if (state.photos.length) state.selectedId = state.photos[0].id;
      renderCards();
      renderForm();
      toast('تم استيراد البيانات من gallery.json');
    } catch (e) {
      toast('تعذر قراءة gallery.json — ابدأ بإضافة صور جديدة');
    }
  }

  /* ---------- ربط الأحداث ---------- */
  drop.addEventListener('click', () => fileInput.click());
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('dragover'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
  drop.addEventListener('drop', e => {
    e.preventDefault();
    drop.classList.remove('dragover');
    addFiles(e.dataTransfer.files);
  });
  fileInput.addEventListener('change', () => { addFiles(fileInput.files); fileInput.value = ''; });

  $el('#btnApply').addEventListener('click', applyForm);
  $el('#btnRemove').addEventListener('click', () => {
    if (state.selectedId) requestDelete(state.selectedId);
  });
  $el('#btnSave').addEventListener('click', saveAll);
  $el('#btnExport').addEventListener('click', saveAll);
  $el('#btnLoad').addEventListener('click', loadGallery);

  /* مفاتيح الاختصار */
  document.addEventListener('keydown', e => {
    if (e.key === 'Delete' && state.selectedId && !e.target.closest('input,textarea,select')) requestDelete(state.selectedId);
  });

  /* ---------- تشغيل ---------- */
  loadGallery();
})();
