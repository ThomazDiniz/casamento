(() => {
  const DEFAULT_SECTION = "cerimonia";
  const BATCH_SIZE = 36;

  const SECTION_META = {
    "making-of": {
      label: "Making Of",
      subtitle: "Preparativos da noiva e família antes da cerimônia",
      avatar: "fotos/thumbs/making-of_035.webp",
    },
    cerimonia: {
      label: "Cerimônia",
      subtitle: "Paróquia Santo Antônio de Lisboa · O grande sim",
      avatar: "fotos/thumbs/cerimonia_150.webp",
    },
    recepcao: {
      label: "Recepção",
      subtitle: "Sal e Brasa · Buffet, brindes e celebração com quem amamos",
      avatar: "fotos/thumbs/recepcao_025.webp",
    },
  };

  const SECTION_ORDER = ["making-of", "cerimonia", "recepcao"];

  const state = {
    allPhotos: [],
    bySection: { "making-of": [], cerimonia: [], recepcao: [] },
    activeSection: DEFAULT_SECTION,
    viewMode: "grid", // 'grid' | 'feed'
    renderedCount: 0,
    lightboxIndex: -1,
    touchStartX: 0,
    touchStartY: 0,
    touchDeltaX: 0,
    touchDeltaY: 0,
    zoomScale: 1,
    panX: 0,
    panY: 0,
    isPanning: false,
    panOriginX: 0,
    panOriginY: 0,
    panStartX: 0,
    panStartY: 0,
    lastTapTime: 0,
    lastTapX: 0,
    lastTapY: 0,
  };

  const els = {
    tabBtns: Array.from(document.querySelectorAll(".tab-btn")),
    viewBtns: Array.from(document.querySelectorAll(".view-btn")),
    galleryAnchor: document.getElementById("galleryAnchor"),
    galleryGrid: document.getElementById("galleryGrid"),
    loadSentinel: document.getElementById("loadSentinel"),
    chapterFooter: document.getElementById("chapterFooter"),
    scrollTopBtn: document.getElementById("scrollTopBtn"),
    // Lightbox
    lightbox: document.getElementById("lightbox"),
    lbSection: document.getElementById("lbSection"),
    lbCounter: document.getElementById("lbCounter"),
    lbDownloadBtn: document.getElementById("lbDownloadBtn"),
    lbCopyLinkBtn: document.getElementById("lbCopyLinkBtn"),
    lbCloseBtn: document.getElementById("lbCloseBtn"),
    lbPrevBtn: document.getElementById("lbPrevBtn"),
    lbNextBtn: document.getElementById("lbNextBtn"),
    lbStage: document.getElementById("lbStage"),
    lbMediaContainer: document.getElementById("lbMediaContainer"),
    lbLoader: document.getElementById("lbLoader"),
    lbImage: document.getElementById("lbImage"),
    toast: document.getElementById("toast"),
    // Download All Modal
    openDownloadModalBtn: document.getElementById("openDownloadModalBtn"),
    downloadModal: document.getElementById("downloadModal"),
    dlModalCloseBtn: document.getElementById("dlModalCloseBtn"),
    dlOptionsView: document.getElementById("dlOptionsView"),
    dlProgressView: document.getElementById("dlProgressView"),
    dlProgressLabel: document.getElementById("dlProgressLabel"),
    dlProgressFill: document.getElementById("dlProgressFill"),
    dlProgressSub: document.getElementById("dlProgressSub"),
    dlCancelBtn: document.getElementById("dlCancelBtn"),
  };

  let downloadAbort = null;
  function openDownloadModal() {
    if (!state.allPhotos.length) {
      showToast("Aguarde o carregamento do álbum...");
      return;
    }
    els.dlOptionsView.classList.remove("hidden");
    els.dlProgressView.classList.add("hidden");
    els.downloadModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
  }

  function closeDownloadModal() {
    if (downloadAbort) {
      downloadAbort.abort();
      downloadAbort = null;
    }
    els.downloadModal.classList.add("hidden");
    if (state.lightboxIndex < 0) document.body.style.overflow = "";
  }

  async function startZipDownload(scope) {
    if (!window.WeddingZip) return;
    const photos = scope === "all" ? state.allPhotos : (state.bySection[scope] || []);
    if (!photos.length) return;

    const folderLabels = { "making-of": "Making Of", cerimonia: "Cerimonia", recepcao: "Recepcao" };
    const entries = photos.map((p) => ({
      url: `fotos/full/${p.f}`,
      zipPath: scope === "all" ? `${folderLabels[p.t] || p.t}/${p.f}` : p.f,
    }));

    const zipName = scope === "all"
      ? "joana-e-thomaz-casamento-todas.zip"
      : `joana-e-thomaz-${scope}.zip`;

    els.dlOptionsView.classList.add("hidden");
    els.dlProgressView.classList.remove("hidden");
    els.dlProgressFill.style.width = "0%";
    els.dlProgressLabel.textContent = scope === "all"
      ? "Baixando todas as fotos..."
      : `Baixando ${SECTION_META[scope]?.label || scope}...`;
    els.dlProgressSub.textContent = `0 / ${entries.length} · 0,0 MB`;

    downloadAbort = new AbortController();
    try {
      await window.WeddingZip.downloadFilesAsZip({
        entries,
        zipName,
        concurrency: 6,
        signal: downloadAbort.signal,
        onProgress: (done, total, bytes) => {
          const pct = Math.round((done / total) * 100);
          els.dlProgressFill.style.width = `${pct}%`;
          els.dlProgressSub.textContent = `${done} / ${total} · ${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
          if (done === total) {
            els.dlProgressLabel.textContent = "Montando arquivo .zip...";
          }
        },
      });
      downloadAbort = null;
      closeDownloadModal();
      showToast("Download iniciado!");
    } catch (err) {
      downloadAbort = null;
      if (err && err.name === "AbortError") {
        showToast("Download cancelado.");
      } else {
        console.error(err);
        showToast("Erro ao gerar o ZIP. Tente baixar por momento.");
      }
      els.dlOptionsView.classList.remove("hidden");
      els.dlProgressView.classList.add("hidden");
    }
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2200);
  }

  async function copyPhotoAnchorUrl(photo, targetBtn = els.lbCopyLinkBtn) {
    const base = window.location.href.split("#")[0].split("?")[0];
    const baseDir = base.endsWith("/") ? base : base.replace(/\/[^/]*$/, "/");
    const url = `${baseDir}p/${photo.t}-${pad3(photo.si)}.html`;

    let copied = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch (_) {}
    }

    if (!copied) {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); copied = true; } catch (_) {}
      document.body.removeChild(ta);
    }

    if (copied) {
      if (targetBtn) {
        const shareSvg = targetBtn.querySelector(".icon-share");
        const checkSvg = targetBtn.querySelector(".icon-check");
        targetBtn.classList.add("copied");
        if (shareSvg) shareSvg.classList.add("hidden");
        if (checkSvg) checkSvg.classList.remove("hidden");
        clearTimeout(targetBtn._copyTimer);
        targetBtn._copyTimer = setTimeout(() => {
          targetBtn.classList.remove("copied");
          if (shareSvg) shareSvg.classList.remove("hidden");
          if (checkSvg) checkSvg.classList.add("hidden");
        }, 1600);
      }
      showToast("Link da foto copiado!");
    }
  }

  function currentSectionPhotos() {
    return state.bySection[state.activeSection] || [];
  }

  function pad3(n) {
    return String(n).padStart(3, "0");
  }

  function updateSectionControls() {
    const sec = state.activeSection;

    els.tabBtns.forEach((btn) => {
      const isAct = btn.dataset.section === sec;
      btn.classList.toggle("active", isAct);
      btn.setAttribute("aria-selected", String(isAct));
    });

    renderChapterFooter();
  }

  function renderChapterFooter() {
    const idx = SECTION_ORDER.indexOf(state.activeSection);
    const prevSlug = idx > 0 ? SECTION_ORDER[idx - 1] : null;
    const nextSlug = idx < SECTION_ORDER.length - 1 ? SECTION_ORDER[idx + 1] : null;

    els.chapterFooter.innerHTML = "";

    if (prevSlug) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chapter-nav-btn prev";
      btn.innerHTML = `
        <span class="chapter-nav-eyebrow">← Momento anterior</span>
        <span class="chapter-nav-label">${SECTION_META[prevSlug].label} (${state.bySection[prevSlug].length})</span>
      `;
      btn.addEventListener("click", () => selectSection(prevSlug, { scrollToGallery: true }));
      els.chapterFooter.appendChild(btn);
    }

    if (nextSlug) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chapter-nav-btn next";
      btn.innerHTML = `
        <span class="chapter-nav-eyebrow">Próximo momento →</span>
        <span class="chapter-nav-label">${SECTION_META[nextSlug].label} (${state.bySection[nextSlug].length})</span>
      `;
      btn.addEventListener("click", () => selectSection(nextSlug, { scrollToGallery: true }));
      els.chapterFooter.appendChild(btn);
    }
  }

  function selectSection(slug, opts = {}) {
    if (!SECTION_META[slug]) slug = DEFAULT_SECTION;
    state.activeSection = slug;
    state.renderedCount = 0;

    if (!opts.keepHash) {
      const targetHash = `#${slug}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, "", targetHash);
      }
    }

    updateSectionControls();
    els.galleryGrid.innerHTML = "";
    appendNextBatch();

    if (opts.scrollToGallery) {
      const topOffset = els.galleryAnchor.getBoundingClientRect().top + window.scrollY - 56;
      window.scrollTo({ top: Math.max(0, topOffset), behavior: "smooth" });
    }
  }

  function setViewMode(mode) {
    if (mode !== "grid" && mode !== "feed") return;
    if (state.viewMode === mode) return;
    state.viewMode = mode;

    els.viewBtns.forEach((b) => b.classList.toggle("active", b.dataset.view === mode));
    els.galleryGrid.classList.toggle("view-grid", mode === "grid");
    els.galleryGrid.classList.toggle("view-feed", mode === "feed");

    state.renderedCount = 0;
    els.galleryGrid.innerHTML = "";
    appendNextBatch();
  }

  function createGridTile(photo, indexInSection) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "grid-tile";
    btn.setAttribute("aria-label", `Abrir foto ${photo.si} de ${SECTION_META[photo.t].label}`);

    const img = document.createElement("img");
    img.src = `fotos/thumbs/${photo.f}`;
    img.alt = `${SECTION_META[photo.t].label} ${pad3(photo.si)}`;
    img.loading = indexInSection < 12 ? "eager" : "lazy";
    img.decoding = "async";
    img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
    if (img.complete) img.classList.add("loaded");

    const overlay = document.createElement("div");
    overlay.className = "grid-tile-overlay";
    overlay.innerHTML = `<span class="tile-num">${pad3(photo.si)}</span>`;

    btn.appendChild(img);
    btn.appendChild(overlay);
    btn.addEventListener("click", () => openLightbox(indexInSection));
    return btn;
  }

  function createFeedCard(photo, indexInSection) {
    const meta = SECTION_META[photo.t];
    const card = document.createElement("article");
    card.className = "feed-card";

    const head = document.createElement("div");
    head.className = "feed-card-head";
    head.innerHTML = `
      <div class="feed-card-author">
        <img class="feed-mini-avatar" src="${meta.avatar}" alt="${meta.label}" />
        <div>
          <div class="feed-author-name">Joana &amp; Thomaz</div>
          <div class="feed-author-sub">${meta.label}</div>
        </div>
      </div>
      <span class="feed-card-num">${pad3(photo.si)} / ${currentSectionPhotos().length}</span>
    `;

    const mediaBtn = document.createElement("button");
    mediaBtn.type = "button";
    mediaBtn.className = "feed-media-btn";
    mediaBtn.setAttribute("aria-label", `Ampliar foto ${photo.si}`);

    const img = document.createElement("img");
    img.src = `fotos/full/${photo.f}`;
    img.alt = `${meta.label} ${pad3(photo.si)}`;
    img.width = photo.w;
    img.height = photo.h;
    img.loading = indexInSection < 3 ? "eager" : "lazy";
    img.decoding = "async";
    img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
    if (img.complete) img.classList.add("loaded");

    mediaBtn.appendChild(img);
    mediaBtn.addEventListener("click", () => openLightbox(indexInSection));

    const bar = document.createElement("div");
    bar.className = "feed-card-bar";

    const dlIconLink = document.createElement("a");
    dlIconLink.className = "feed-icon-btn";
    dlIconLink.href = `fotos/full/${photo.f}`;
    dlIconLink.download = `joana-thomaz-${photo.f}`;
    dlIconLink.setAttribute("aria-label", "Salvar foto");
    dlIconLink.title = "Salvar foto";
    dlIconLink.innerHTML = `<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

    const shareIconBtn = document.createElement("button");
    shareIconBtn.type = "button";
    shareIconBtn.className = "feed-icon-btn";
    shareIconBtn.setAttribute("aria-label", "Copiar link desta foto");
    shareIconBtn.title = "Copiar link desta foto";
    shareIconBtn.innerHTML = `
      <svg class="icon-share" viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      <svg class="icon-check hidden" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
    `;
    shareIconBtn.addEventListener("click", () => copyPhotoAnchorUrl(photo, shareIconBtn));

    bar.appendChild(dlIconLink);
    bar.appendChild(shareIconBtn);

    card.appendChild(head);
    card.appendChild(mediaBtn);
    card.appendChild(bar);
    return card;
  }

  function appendNextBatch() {
    const photos = currentSectionPhotos();
    if (state.renderedCount >= photos.length) return;

    const batchSize = state.viewMode === "feed" ? 12 : BATCH_SIZE;
    const end = Math.min(state.renderedCount + batchSize, photos.length);
    const frag = document.createDocumentFragment();

    for (let i = state.renderedCount; i < end; i++) {
      const photo = photos[i];
      const node = state.viewMode === "feed" ? createFeedCard(photo, i) : createGridTile(photo, i);
      frag.appendChild(node);
    }

    els.galleryGrid.appendChild(frag);
    state.renderedCount = end;
  }

  // ── LIGHTBOX + ZOOM ─────────────────────────────────────────
  function applyZoomTransform() {
    if (state.zoomScale <= 1) {
      els.lbImage.style.transform = "";
      els.lightbox.classList.remove("is-zoomed", "is-panning");
    } else {
      els.lbImage.style.transform = `translate3d(${state.panX}px, ${state.panY}px, 0) scale(${state.zoomScale})`;
      els.lightbox.classList.add("is-zoomed");
    }
  }

  function clampPan(x, y) {
    const rect = els.lbImage.getBoundingClientRect();
    const baseW = rect.width / state.zoomScale;
    const baseH = rect.height / state.zoomScale;
    const maxX = Math.max(0, (baseW * (state.zoomScale - 1)) / 2 + 40);
    const maxY = Math.max(0, (baseH * (state.zoomScale - 1)) / 2 + 40);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y)),
    };
  }

  function resetZoom() {
    state.zoomScale = 1;
    state.panX = 0;
    state.panY = 0;
    state.isPanning = false;
    applyZoomTransform();
  }

  function toggleZoomAt(clientX, clientY) {
    if (state.zoomScale > 1) {
      resetZoom();
      return;
    }
    const rect = els.lbImage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const targetScale = 2.25;
    state.zoomScale = targetScale;
    const offsetX = (cx - clientX) * (targetScale - 1);
    const offsetY = (cy - clientY) * (targetScale - 1);
    const clamped = clampPan(offsetX, offsetY);
    state.panX = clamped.x;
    state.panY = clamped.y;
    applyZoomTransform();
  }

  function openLightbox(indexInSection) {
    const photos = currentSectionPhotos();
    if (!photos.length) return;
    state.lightboxIndex = Math.max(0, Math.min(indexInSection, photos.length - 1));
    els.lightbox.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    renderLightbox();
  }

  function closeLightbox() {
    if (state.lightboxIndex < 0) return;
    resetZoom();
    state.lightboxIndex = -1;
    els.lightbox.classList.add("hidden");
    document.body.style.overflow = "";
    history.replaceState(null, "", `#${state.activeSection}`);
  }

  function renderLightbox() {
    const photos = currentSectionPhotos();
    const photo = photos[state.lightboxIndex];
    if (!photo) return;

    resetZoom();

    const meta = SECTION_META[photo.t];
    els.lbSection.textContent = meta ? meta.label : photo.t;
    els.lbCounter.textContent = `${photo.si} / ${photos.length}`;
    els.lbPrevBtn.disabled = state.lightboxIndex <= 0;
    els.lbNextBtn.disabled = state.lightboxIndex >= photos.length - 1;

    const fullSrc = `fotos/full/${photo.f}`;
    const thumbSrc = `fotos/thumbs/${photo.f}`;

    els.lbDownloadBtn.href = fullSrc;
    els.lbDownloadBtn.download = `joana-thomaz-${photo.f}`;
    history.replaceState(null, "", `#${photo.t}-${pad3(photo.si)}`);

    els.lbLoader.classList.remove("hidden");
    els.lbImage.src = thumbSrc;
    els.lbImage.alt = `${meta ? meta.label : ""} ${pad3(photo.si)}`;

    const targetIdx = state.lightboxIndex;
    const hi = new Image();
    hi.onload = () => {
      if (state.lightboxIndex === targetIdx) {
        els.lbImage.src = fullSrc;
        els.lbLoader.classList.add("hidden");
      }
    };
    hi.onerror = () => els.lbLoader.classList.add("hidden");
    hi.src = fullSrc;

    // Preload adjacent photos for instant swipe/arrow transitions
    [-1, 1, 2].forEach((offset) => {
      const adj = photos[state.lightboxIndex + offset];
      if (adj) {
        const pre = new Image();
        pre.src = `fotos/full/${adj.f}`;
      }
    });
  }

  function stepLightbox(delta) {
    if (state.lightboxIndex < 0) return;
    const photos = currentSectionPhotos();
    const next = state.lightboxIndex + delta;
    if (next >= 0 && next < photos.length) {
      state.lightboxIndex = next;
      renderLightbox();
    }
  }

  function applyHashRoute() {
    const raw = window.location.hash.replace(/^#/, "").trim().toLowerCase();
    if (!raw) {
      selectSection(DEFAULT_SECTION, { keepHash: true });
      return;
    }

    // Match direct photo link like #cerimonia-042 or #making-of-012
    const photoMatch = raw.match(/^(making-of|cerimonia|recepcao)-(\d+)$/);
    if (photoMatch) {
      const slug = photoMatch[1];
      const num = parseInt(photoMatch[2], 10);
      selectSection(slug, { keepHash: true });
      const idx = currentSectionPhotos().findIndex((p) => p.si === num);
      if (idx >= 0) openLightbox(idx);
      return;
    }

    if (SECTION_META[raw]) {
      selectSection(raw, { keepHash: true });
      return;
    }

    selectSection(DEFAULT_SECTION, { keepHash: true });
  }

  function bindEvents() {
    els.tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => selectSection(btn.dataset.section, { scrollToGallery: true }));
    });

    els.viewBtns.forEach((btn) => {
      btn.addEventListener("click", () => setViewMode(btn.dataset.view));
    });

    // Download All Modal
    els.openDownloadModalBtn.addEventListener("click", openDownloadModal);
    els.dlModalCloseBtn.addEventListener("click", closeDownloadModal);
    els.dlCancelBtn.addEventListener("click", closeDownloadModal);
    els.downloadModal.addEventListener("click", (e) => {
      if (e.target === els.downloadModal && !downloadAbort) closeDownloadModal();
    });
    els.downloadModal.querySelectorAll("[data-dl-scope]").forEach((btn) => {
      btn.addEventListener("click", () => startZipDownload(btn.dataset.dlScope));
    });

    // Infinite progressive loading
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          appendNextBatch();
        }
      },
      { rootMargin: "500px 0px" }
    );
    observer.observe(els.loadSentinel);

    // Scroll-to-top button visibility
    window.addEventListener(
      "scroll",
      () => {
        els.scrollTopBtn.classList.toggle("hidden", window.scrollY < 500);
      },
      { passive: true }
    );
    els.scrollTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    // Lightbox controls
    els.lbCopyLinkBtn.addEventListener("click", () => {
      const photo = currentSectionPhotos()[state.lightboxIndex];
      if (photo) copyPhotoAnchorUrl(photo);
    });
    els.lbCloseBtn.addEventListener("click", closeLightbox);
    els.lbPrevBtn.addEventListener("click", () => stepLightbox(-1));
    els.lbNextBtn.addEventListener("click", () => stepLightbox(1));

    // Close clicking backdrop outside image
    els.lbStage.addEventListener("click", (e) => {
      if (state.zoomScale > 1) return;
      if (e.target === els.lbStage || e.target === els.lbMediaContainer) {
        closeLightbox();
      }
    });

    // Desktop double-click zoom & mouse drag pan
    els.lbImage.addEventListener("dblclick", (e) => {
      e.preventDefault();
      toggleZoomAt(e.clientX, e.clientY);
    });

    els.lbImage.addEventListener("mousedown", (e) => {
      if (state.zoomScale <= 1 || e.button !== 0) return;
      e.preventDefault();
      state.isPanning = true;
      state.panStartX = e.clientX;
      state.panStartY = e.clientY;
      state.panOriginX = state.panX;
      state.panOriginY = state.panY;
      els.lightbox.classList.add("is-panning");
    });

    window.addEventListener("mousemove", (e) => {
      if (!state.isPanning) return;
      const clamped = clampPan(
        state.panOriginX + (e.clientX - state.panStartX),
        state.panOriginY + (e.clientY - state.panStartY)
      );
      state.panX = clamped.x;
      state.panY = clamped.y;
      applyZoomTransform();
    });

    window.addEventListener("mouseup", () => {
      if (!state.isPanning) return;
      state.isPanning = false;
      els.lightbox.classList.remove("is-panning");
    });

    // Keyboard navigation
    document.addEventListener("keydown", (e) => {
      if (state.lightboxIndex < 0) return;
      if (e.key === "Escape") {
        if (state.zoomScale > 1) resetZoom();
        else closeLightbox();
      }
      else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === "ArrowLeft") stepLightbox(-1);
    });

    // Touch swipe navigation + double-tap zoom + pan on mobile
    els.lbStage.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0];
        state.touchStartX = t.clientX;
        state.touchStartY = t.clientY;
        state.touchDeltaX = 0;
        state.touchDeltaY = 0;

        if (state.zoomScale > 1) {
          state.isPanning = true;
          state.panOriginX = state.panX;
          state.panOriginY = state.panY;
          els.lightbox.classList.add("is-panning");
        } else {
          els.lbMediaContainer.style.transition = "none";
        }
      },
      { passive: true }
    );

    els.lbStage.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0];
        state.touchDeltaX = t.clientX - state.touchStartX;
        state.touchDeltaY = t.clientY - state.touchStartY;

        if (state.zoomScale > 1 && state.isPanning) {
          e.preventDefault();
          const clamped = clampPan(
            state.panOriginX + state.touchDeltaX,
            state.panOriginY + state.touchDeltaY
          );
          state.panX = clamped.x;
          state.panY = clamped.y;
          applyZoomTransform();
          return;
        }

        if (Math.abs(state.touchDeltaX) > Math.abs(state.touchDeltaY)) {
          els.lbMediaContainer.style.transform = `translateX(${state.touchDeltaX * 0.45}px)`;
        } else if (state.touchDeltaY > 0) {
          els.lbMediaContainer.style.transform = `translateY(${state.touchDeltaY * 0.45}px)`;
        }
      },
      { passive: false }
    );

    els.lbStage.addEventListener("touchend", (e) => {
      const moved = Math.hypot(state.touchDeltaX, state.touchDeltaY);

      if (state.zoomScale > 1 && state.isPanning) {
        state.isPanning = false;
        els.lightbox.classList.remove("is-panning");
      } else {
        els.lbMediaContainer.style.transition = "transform 0.2s ease";
        els.lbMediaContainer.style.transform = "";
      }

      // Detect double-tap on image
      if (moved < 12 && e.target === els.lbImage) {
        const now = Date.now();
        const dt = now - state.lastTapTime;
        const dist = Math.hypot(state.touchStartX - state.lastTapX, state.touchStartY - state.lastTapY);
        if (dt > 0 && dt < 290 && dist < 40) {
          state.lastTapTime = 0;
          toggleZoomAt(state.touchStartX, state.touchStartY);
          return;
        }
        state.lastTapTime = now;
        state.lastTapX = state.touchStartX;
        state.lastTapY = state.touchStartY;
        return;
      }

      if (state.zoomScale > 1) return;

      if (Math.abs(state.touchDeltaX) > 55 && Math.abs(state.touchDeltaX) > Math.abs(state.touchDeltaY)) {
        if (state.touchDeltaX < 0) stepLightbox(1);
        else stepLightbox(-1);
      } else if (state.touchDeltaY > 95 && Math.abs(state.touchDeltaY) > Math.abs(state.touchDeltaX)) {
        closeLightbox();
      }
    });

    window.addEventListener("hashchange", () => {
      if (state.lightboxIndex >= 0 && !window.location.hash.match(/-\d+$/)) {
        els.lightbox.classList.add("hidden");
        document.body.style.overflow = "";
        state.lightboxIndex = -1;
      }
      applyHashRoute();
    });
  }

  async function init() {
    bindEvents();
    try {
      const res = await fetch("data/fotos.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.allPhotos = data.photos || [];

      for (const p of state.allPhotos) {
        if (!state.bySection[p.t]) state.bySection[p.t] = [];
        state.bySection[p.t].push(p);
      }

      document.querySelectorAll("[data-count-for]").forEach((el) => {
        const slug = el.dataset.countFor;
        if (state.bySection[slug]) el.textContent = state.bySection[slug].length;
      });

      applyHashRoute();
    } catch (err) {
      console.error("Erro ao carregar fotos:", err);
      els.galleryGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:3rem 1rem;color:var(--olive-mid);">Não foi possível carregar o álbum no momento.</p>`;
    }
  }

  init();
})();
