const GRADE_COLORS = {
  '6-sinif': '#3b82f6',
  '7-sinif': '#10b981',
  '8-sinif': '#f59e0b',
  '9-sinif': '#8b5cf6',
  '10-sinif': '#ec4899',
  '11-sinif': '#06b6d4',
  '12-sinif': '#ef4444'
};

const state = {
  index: null,
  currentGrade: null,
  currentSubpath: '',
  deferredPrompt: null
};

const els = {
  homeBtn: document.getElementById('homeBtn'),
  searchInput: document.getElementById('searchInput'),
  offlineSyncBtn: document.getElementById('offlineSyncBtn'),
  installBtn: document.getElementById('installBtn'),
  refreshBtn: document.getElementById('refreshBtn'),
  themeBtn: document.getElementById('themeBtn'),
  breadcrumb: document.getElementById('breadcrumb'),
  homeView: document.getElementById('homeView'),
  folderView: document.getElementById('folderView'),
  searchView: document.getElementById('searchView'),
  gradeGrid: document.getElementById('gradeGrid'),
  lastUpdated: document.getElementById('lastUpdated'),
  recentSection: document.getElementById('recentSection'),
  recentList: document.getElementById('recentList'),
  backBtn: document.getElementById('backBtn'),
  folderTitle: document.getElementById('folderTitle'),
  itemCount: document.getElementById('itemCount'),
  subfolderList: document.getElementById('subfolderList'),
  fileList: document.getElementById('fileList'),
  emptyState: document.getElementById('emptyState'),
  searchCount: document.getElementById('searchCount'),
  searchResults: document.getElementById('searchResults'),
  searchEmpty: document.getElementById('searchEmpty'),
  previewModal: document.getElementById('previewModal'),
  modalBackdrop: document.getElementById('modalBackdrop'),
  modalIcon: document.getElementById('modalIcon'),
  modalTitle: document.getElementById('modalTitle'),
  modalBody: document.getElementById('modalBody'),
  modalFullscreenBtn: document.getElementById('modalFullscreenBtn'),
  modalOpenNewBtn: document.getElementById('modalOpenNewBtn'),
  modalDownloadBtn: document.getElementById('modalDownloadBtn'),
  modalCloseBtn: document.getElementById('modalCloseBtn'),
  toast: document.getElementById('toast')
};

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => els.toast.classList.add('hidden'), 2600);
}

function formatSize(bytes) {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  const units = ['KB', 'MB', 'GB'];
  let val = bytes / 1024;
  let i = 0;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i++;
  }
  return `${val.toFixed(1)} ${units[i]}`;
}

function getFileTypeInfo(ext) {
  const e = (ext || '').toLowerCase();
  if (e === '.pdf') return { icon: '📕', type: 'pdf', label: 'PDF' };
  if (['.html', '.htm'].includes(e)) return { icon: '🌐', type: 'html', label: 'Etkileşimli HTML' };
  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'].includes(e)) return { icon: '🖼️', type: 'image', label: 'Görsel' };
  if (['.mp4', '.webm', '.mov'].includes(e)) return { icon: '🎬', type: 'video', label: 'Video' };
  if (['.mp3', '.wav', '.ogg', '.m4a'].includes(e)) return { icon: '🔊', type: 'audio', label: 'Ses' };
  if (['.ppt', '.pptx'].includes(e)) return { icon: '📊', type: 'other', label: 'Sunum' };
  if (['.doc', '.docx'].includes(e)) return { icon: '📝', type: 'other', label: 'Belge' };
  if (['.xls', '.xlsx'].includes(e)) return { icon: '📈', type: 'other', label: 'Tablo' };
  if (['.zip', '.rar', '.7z'].includes(e)) return { icon: '🗜️', type: 'other', label: 'Arşiv' };
  return { icon: '📄', type: 'other', label: e.replace('.', '').toUpperCase() || 'Dosya' };
}

function encodePath(relPath) {
  return relPath.split('/').map(encodeURIComponent).join('/');
}

const RAW_BASE = 'https://raw.githubusercontent.com/ebeveynleingilizce-sudo/tahta-arsiv/main';

const MIME_TYPES = {
  '.pdf': 'application/pdf',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.xls': 'application/vnd.ms-excel',
  '.zip': 'application/zip'
};

function getMimeType(ext) {
  return MIME_TYPES[(ext || '').toLowerCase()] || 'application/octet-stream';
}

async function fetchNewestIndex(forceRefresh) {
  const ts = Date.now();
  const localUrl = forceRefresh ? `./files.json?t=${ts}` : './files.json';
  const localReq = fetch(localUrl, { cache: forceRefresh ? 'no-store' : 'default' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

  if (!navigator.onLine) {
    const localData = await localReq;
    if (!localData) throw new Error('files.json yüklenemedi');
    return localData;
  }

  const rawReq = fetch(`${RAW_BASE}/files.json?t=${ts}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);

  const [localData, rawData] = await Promise.all([localReq, rawReq]);
  if (!localData && !rawData) throw new Error('files.json yüklenemedi');
  if (!localData) return rawData;
  if (!rawData) return localData;

  const localTime = Date.parse(localData.generatedAt || 0) || 0;
  const rawTime = Date.parse(rawData.generatedAt || 0) || 0;
  return rawTime > localTime ? rawData : localData;
}

async function loadIndex(forceRefresh = false) {
  try {
    state.index = await fetchNewestIndex(forceRefresh);
    if ('caches' in window) {
      caches.open('tahta-arsiv-shell-v3').then((cache) => {
        const blob = new Blob([JSON.stringify(state.index)], { type: 'application/json' });
        cache.put('./files.json', new Response(blob, { status: 200, headers: { 'Content-Type': 'application/json' } }));
      }).catch(() => {});
    }
    render();
    if (forceRefresh) showToast('Liste güncellendi');
    syncOfflineCache();
  } catch (err) {
    console.error(err);
    showToast('Dosya listesi alınamadı');
  }
}

function render() {
  if (!state.index) return;

  const query = els.searchInput.value.trim().toLowerCase();
  if (query) {
    renderSearch(query);
    return;
  }

  els.searchView.classList.add('hidden');
  if (!state.currentGrade) {
    renderHome();
  } else {
    renderFolder();
  }
}

function renderHome() {
  els.homeView.classList.remove('hidden');
  els.folderView.classList.add('hidden');
  els.breadcrumb.classList.add('hidden');

  if (state.index.generatedAt) {
    const dt = new Date(state.index.generatedAt);
    els.lastUpdated.textContent = `Son güncelleme: ${dt.toLocaleString('tr-TR')}`;
  }

  els.gradeGrid.innerHTML = '';
  for (const grade of state.index.grades) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'grade-card';
    card.style.setProperty('--accent', GRADE_COLORS[grade.id] || '#3b82f6');
    const num = grade.id.split('-')[0];
    card.innerHTML = `
      <div>
        <div class="grade-num">${num}.</div>
        <div class="grade-label">${grade.label}</div>
      </div>
      <div class="grade-count">${grade.files.length} dosya</div>
    `;
    card.addEventListener('click', () => {
      state.currentGrade = grade.id;
      state.currentSubpath = '';
      render();
    });
    els.gradeGrid.appendChild(card);
  }

  const allFiles = state.index.grades.flatMap((g) =>
    g.files.map((f) => ({ ...f, gradeLabel: g.label }))
  );
  allFiles.sort((a, b) => (b.modifiedAt || '').localeCompare(a.modifiedAt || ''));
  const recent = allFiles.slice(0, 8);

  if (recent.length > 0) {
    els.recentSection.classList.remove('hidden');
    els.recentList.innerHTML = '';
    recent.forEach((f) => els.recentList.appendChild(createFileCard(f, true)));
  } else {
    els.recentSection.classList.add('hidden');
  }
}

function renderFolder() {
  const grade = state.index.grades.find((g) => g.id === state.currentGrade);
  if (!grade) {
    state.currentGrade = null;
    renderHome();
    return;
  }

  els.homeView.classList.add('hidden');
  els.folderView.classList.remove('hidden');
  renderBreadcrumb(grade);

  const prefix = state.currentSubpath ? `${state.currentSubpath}/` : '';
  const subfolders = new Set();
  const filesHere = [];

  for (const file of grade.files) {
    const folder = file.folder || '';
    if (folder === state.currentSubpath) {
      filesHere.push(file);
    } else if (folder.startsWith(prefix)) {
      const rest = folder.slice(prefix.length);
      const nextSeg = rest.split('/')[0];
      if (nextSeg) subfolders.add(nextSeg);
    }
  }

  els.folderTitle.textContent = state.currentSubpath
    ? `${grade.label} / ${state.currentSubpath.split('/').pop()}`
    : grade.label;

  const totalHere = subfolders.size + filesHere.length;
  els.itemCount.textContent = `${subfolders.size} klasör, ${filesHere.length} dosya`;

  els.subfolderList.innerHTML = '';
  Array.from(subfolders)
    .sort((a, b) => a.localeCompare(b, 'tr'))
    .forEach((name) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'subfolder-card';
      btn.innerHTML = `<span>📁</span><span>${name}</span>`;
      btn.addEventListener('click', () => {
        state.currentSubpath = state.currentSubpath ? `${state.currentSubpath}/${name}` : name;
        render();
      });
      els.subfolderList.appendChild(btn);
    });

  els.fileList.innerHTML = '';
  filesHere
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
    .forEach((file) => els.fileList.appendChild(createFileCard(file, false)));

  els.emptyState.classList.toggle('hidden', totalHere > 0);
}

function renderBreadcrumb(grade) {
  els.breadcrumb.classList.remove('hidden');
  els.breadcrumb.innerHTML = '';

  const addCrumb = (label, onClick) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'crumb-btn';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    els.breadcrumb.appendChild(btn);
  };

  const addSep = () => {
    const sep = document.createElement('span');
    sep.className = 'crumb-sep';
    sep.textContent = '/';
    els.breadcrumb.appendChild(sep);
  };

  addCrumb('🏠 Sınıflar', () => {
    state.currentGrade = null;
    state.currentSubpath = '';
    render();
  });

  addSep();
  addCrumb(grade.label, () => {
    state.currentSubpath = '';
    render();
  });

  if (state.currentSubpath) {
    const parts = state.currentSubpath.split('/');
    parts.forEach((part, idx) => {
      addSep();
      const target = parts.slice(0, idx + 1).join('/');
      addCrumb(part, () => {
        state.currentSubpath = target;
        render();
      });
    });
  }
}

function renderSearch(query) {
  els.homeView.classList.add('hidden');
  els.folderView.classList.add('hidden');
  els.breadcrumb.classList.add('hidden');
  els.searchView.classList.remove('hidden');

  const matches = [];
  for (const grade of state.index.grades) {
    for (const file of grade.files) {
      const hay = `${file.name} ${file.folder || ''} ${grade.label}`.toLowerCase();
      if (hay.includes(query)) {
        matches.push({ ...file, gradeLabel: grade.label });
      }
    }
  }

  els.searchCount.textContent = `${matches.length} sonuç`;
  els.searchResults.innerHTML = '';
  matches.forEach((f) => els.searchResults.appendChild(createFileCard(f, true)));
  els.searchEmpty.classList.toggle('hidden', matches.length > 0);
}

function createFileCard(file, showGrade) {
  const info = getFileTypeInfo(file.ext);
  const url = `./${encodePath(file.path)}`;

  const card = document.createElement('div');
  card.className = 'file-card';

  const metaParts = [info.label, formatSize(file.size)];
  if (showGrade && file.gradeLabel) metaParts.unshift(file.gradeLabel);

  card.innerHTML = `
    <div class="file-top">
      <div class="file-icon">${info.icon}</div>
      <div class="file-info">
        <div class="file-name">${escapeHtml(file.name)}</div>
        <div class="file-meta">${metaParts.join(' • ')}</div>
      </div>
    </div>
    <div class="file-actions">
      <button class="btn btn-primary open-btn" type="button">Aç</button>
      <a class="btn btn-ghost" href="${url}" download>İndir</a>
    </div>
  `;

  card.querySelector('.open-btn').addEventListener('click', () => openPreview(file, info, url));
  return card;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openPreview(file, info, url) {
  els.modalIcon.textContent = info.icon;
  els.modalTitle.textContent = file.name;
  els.modalOpenNewBtn.href = url;
  els.modalDownloadBtn.href = url;
  els.modalBody.innerHTML = '';

  if (info.type === 'pdf' || info.type === 'html') {
    const iframe = document.createElement('iframe');
    iframe.src = url;
    iframe.title = file.name;
    els.modalBody.appendChild(iframe);
  } else if (info.type === 'image') {
    const img = document.createElement('img');
    img.src = url;
    img.alt = file.name;
    els.modalBody.appendChild(img);
  } else if (info.type === 'video') {
    const video = document.createElement('video');
    video.src = url;
    video.controls = true;
    video.autoplay = true;
    els.modalBody.appendChild(video);
  } else if (info.type === 'audio') {
    const audio = document.createElement('audio');
    audio.src = url;
    audio.controls = true;
    audio.autoplay = true;
    els.modalBody.appendChild(audio);
  } else {
    els.modalBody.innerHTML = `
      <div class="modal-fallback">
        <div style="font-size:4rem;margin-bottom:12px;">${info.icon}</div>
        <p style="font-size:1.2rem;margin-bottom:16px;">Bu dosya türü tarayıcıda önizlenemiyor.</p>
        <a class="btn btn-primary" href="${url}" download>⬇ Tahtaya İndir (${formatSize(file.size)})</a>
      </div>
    `;
  }

  els.previewModal.classList.remove('hidden');
}

function closePreview() {
  els.previewModal.classList.add('hidden');
  els.modalBody.innerHTML = '';
}

// Events
els.homeBtn.addEventListener('click', () => {
  els.searchInput.value = '';
  state.currentGrade = null;
  state.currentSubpath = '';
  render();
});

els.backBtn.addEventListener('click', () => {
  if (state.currentSubpath) {
    const parts = state.currentSubpath.split('/');
    parts.pop();
    state.currentSubpath = parts.join('/');
  } else {
    state.currentGrade = null;
  }
  render();
});

els.searchInput.addEventListener('input', render);
els.refreshBtn.addEventListener('click', () => loadIndex(true));
els.modalCloseBtn.addEventListener('click', closePreview);
els.modalBackdrop.addEventListener('click', closePreview);

els.modalFullscreenBtn.addEventListener('click', () => {
  const target = els.modalBody.firstElementChild || els.previewModal;
  if (target.requestFullscreen) target.requestFullscreen();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !els.previewModal.classList.contains('hidden')) {
    closePreview();
  }
});

// Theme
function initTheme() {
  const saved = localStorage.getItem('tahta-theme');
  if (saved === 'light') {
    document.body.classList.add('light');
    els.themeBtn.textContent = '☀️';
  }
}

els.themeBtn.addEventListener('click', () => {
  const isLight = document.body.classList.toggle('light');
  localStorage.setItem('tahta-theme', isLight ? 'light' : 'dark');
  els.themeBtn.textContent = isLight ? '☀️' : '🌙';
});

// PWA Install
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.deferredPrompt = e;
  els.installBtn.classList.remove('hidden');
});

els.installBtn.addEventListener('click', async () => {
  if (!state.deferredPrompt) return;
  state.deferredPrompt.prompt();
  await state.deferredPrompt.userChoice;
  state.deferredPrompt = null;
  els.installBtn.classList.add('hidden');
});

// Offline Pre-caching (Smartboard)
const MATERIAL_CACHE = 'tahta-arsiv-materials-v1';
const CACHE_META_KEY = 'tahta-cached-meta-v1';
let isSyncingOffline = false;

function getCachedMeta() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_META_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveCachedMeta(meta) {
  try {
    localStorage.setItem(CACHE_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

async function syncOfflineCache() {
  if (!state.index || !('caches' in window) || isSyncingOffline) return;
  isSyncingOffline = true;

  try {
    const allFiles = state.index.grades.flatMap((g) => g.files);
    const total = allFiles.length;
    if (total === 0) {
      els.offlineSyncBtn.textContent = '✅ Çevrimdışı Hazır';
      return;
    }

    const cache = await caches.open(MATERIAL_CACHE);
    const meta = getCachedMeta();
    const activeUrls = new Set();
    const toDownload = [];
    let cachedCount = 0;

    for (const file of allFiles) {
      const url = `./${encodePath(file.path)}`;
      const absUrl = new URL(url, window.location.href).href;
      activeUrls.add(absUrl);

      const stamp = `${file.size || 0}:${file.modifiedAt || ''}`;
      const existing = await cache.match(url);
      if (existing && meta[file.path] === stamp) {
        cachedCount++;
      } else {
        toDownload.push({ file, url, stamp, isUpdate: Boolean(existing) });
      }
    }

    // Remove deleted materials from cache
    const keys = await cache.keys();
    for (const req of keys) {
      if (!activeUrls.has(req.url)) {
        await cache.delete(req);
      }
    }

    if (!navigator.onLine) {
      els.offlineSyncBtn.textContent = `📡 Çevrimdışı (${cachedCount}/${total})`;
      return;
    }

    if (toDownload.length === 0) {
      els.offlineSyncBtn.textContent = `✅ Çevrimdışı Hazır (${total}/${total})`;
      return;
    }

    let done = cachedCount;
    let failed = 0;
    els.offlineSyncBtn.textContent = `⏳ İndiriliyor (${done}/${total})`;

    const CONCURRENCY = 4;
    let cursor = 0;

    async function worker() {
      while (cursor < toDownload.length) {
        const item = toDownload[cursor++];
        try {
          let res = await fetch(item.url, {
            cache: item.isUpdate ? 'reload' : 'default'
          });
          if (!res.ok || res.status !== 200) {
            const rawUrl = `${RAW_BASE}/${encodePath(item.file.path)}?t=${Date.now()}`;
            const rawRes = await fetch(rawUrl, { cache: 'no-store' });
            if (rawRes.ok) {
              const buf = await rawRes.arrayBuffer();
              res = new Response(buf, {
                status: 200,
                headers: { 'Content-Type': getMimeType(item.file.ext) }
              });
            }
          }
          if (res.ok && res.status === 200) {
            await cache.put(item.url, res.clone());
            meta[item.file.path] = item.stamp;
            done++;
          } else {
            failed++;
          }
        } catch {
          failed++;
        }
        els.offlineSyncBtn.textContent = `⏳ İndiriliyor (${done}/${total})`;
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, toDownload.length) }, worker)
    );
    saveCachedMeta(meta);

    if (failed === 0) {
      els.offlineSyncBtn.textContent = `✅ Çevrimdışı Hazır (${done}/${total})`;
    } else {
      els.offlineSyncBtn.textContent = `⚠️ Kısmi (${done}/${total})`;
    }
  } catch (err) {
    console.warn('Çevrimdışı önbellek hatası:', err);
  } finally {
    isSyncingOffline = false;
  }
}

els.offlineSyncBtn.addEventListener('click', () => {
  if (!navigator.onLine) {
    showToast('İnternet yok — önbellekteki dosyalar açılabilir');
    syncOfflineCache();
    return;
  }
  loadIndex(true);
});

window.addEventListener('online', () => {
  loadIndex(true);
});

window.addEventListener('offline', () => {
  syncOfflineCache();
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.warn('Service Worker kaydı başarısız:', err);
    });
  });
}

initTheme();
loadIndex();
