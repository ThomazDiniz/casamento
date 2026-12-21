(() => {
  const BATCH_SIZE = 36;

  const state = {
    items: [],
    avatarSrc: "media/thumbs/pos-wedding_001.webp",
    viewMode: "grid",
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
    barCountLabel: document.getElementById("barCountLabel"),
    viewBtns: Array.from(document.querySelectorAll(".view-btn")),
    galleryGrid: document.getElementById("galleryGrid"),
    loadSentinel: document.getElementById("loadSentinel"),
    scrollTopBtn: document.getElementById("scrollTopBtn"),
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
    lbVideo: document.getElementById("lbVideo"),
    lbHint: document.getElementById("lbHint"),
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
    if (!state.items.length) {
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
    const list = scope === "photos" ? state.items.filter((i) => i.k !== "v") : state.items;
    if (!list.length) return;

    const entries = list.map((it) => ({
      url: `media/full/${it.f}`,
      zipPath: it.f,
    }));

    const zipName = scope === "photos"
      ? "joana-e-thomaz-pos-wedding-fotos.zip"
      : "joana-e-thomaz-pos-wedding.zip";

    els.dlOptionsView.classList.add("hidden");
    els.dlProgressView.classList.remove("hidden");
    els.dlProgressFill.style.width = "0%";
    els.dlProgressLabel.textContent = scope === "photos"
      ? "Baixando todas as fotos..."
      : "Baixando fotos e vídeo...";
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
        showToast("Erro ao gerar o ZIP. Tente novamente.");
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

  function pad3(n) {
    return String(n).padStart(3, "0");
  }

  async function copyItemShareUrl(item, targetBtn = els.lbCopyLinkBtn) {
    const base = window.location.href.split("#")[0].split("?")[0];
    const baseDir = base.endsWith("/") ? base : base.replace(/\/[^/]*$/, "/");
    const url = `${baseDir}p/${item.s}.html`;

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
      showToast(item.k === "v" ? "Link do vídeo copiado!" : "Link da foto copiado!");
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

  function createGridTile(item, idx) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "grid-tile";
    btn.setAttribute("aria-label", item.k === "v" ? `Abrir vídeo ${item.ki}` : `Abrir foto ${item.ki}`);

    const img = document.createElement("img");
    img.src = `media/thumbs/${item.th}`;
    img.alt = `Pós-wedding ${pad3(item.ki)}`;
    img.loading = idx < 12 ? "eager" : "lazy";
    img.decoding = "async";
    img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
    if (img.complete) img.classList.add("loaded");

    const overlay = document.createElement("div");
    overlay.className = "grid-tile-overlay";
    overlay.innerHTML = `<span class="tile-num">${item.k === "v" ? "Vídeo" : pad3(item.ki)}</span>`;

    btn.appendChild(img);
    btn.appendChild(overlay);

    if (item.k === "v") {
      const badge = document.createElement("span");
      badge.className = "video-badge";
      badge.innerHTML = `<svg viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
      btn.appendChild(badge);
    }

    btn.addEventListener("click", () => openLightbox(idx));
    return btn;
  }

  function createFeedCard(item, idx) {
    const card = document.createElement("article");
    card.className = "feed-card";

    const head = document.createElement("div");
    head.className = "feed-card-head";
    head.innerHTML = `
      <div class="feed-card-author">
        <img class="feed-mini-avatar" src="${state.avatarSrc}" alt="Joana e Thomaz" />
        <div>
          <div class="feed-author-name">Joana &amp; Thomaz</div>
          <div class="feed-author-sub">${item.k === "v" ? "Pós-wedding · Vídeo" : "Pós-wedding"}</div>
        </div>
      </div>
      <span class="feed-card-num">${pad3(item.i)} / ${state.items.length}</span>
    `;

    card.appendChild(head);

    if (item.k === "v") {
      const video = document.createElement("video");
      video.className = "feed-video";
      video.src = `media/full/${item.f}`;
      video.poster = `media/thumbs/${item.th}`;
      video.controls = true;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.preload = "metadata";
      card.appendChild(video);
    } else {
      const mediaBtn = document.createElement("button");
      mediaBtn.type = "button";
      mediaBtn.className = "feed-media-btn";
      mediaBtn.setAttribute("aria-label", `Ampliar foto ${item.ki}`);

      const img = document.createElement("img");
      img.src = `media/full/${item.f}`;
      img.alt = `Pós-wedding ${pad3(item.ki)}`;
      img.width = item.w;
      img.height = item.h;
      img.loading = idx < 3 ? "eager" : "lazy";
      img.decoding = "async";
      img.addEventListener("load", () => img.classList.add("loaded"), { once: true });
      if (img.complete) img.classList.add("loaded");

      mediaBtn.appendChild(img);
      mediaBtn.addEventListener("click", () => openLightbox(idx));
      card.appendChild(mediaBtn);
    }

    const bar = document.createElement("div");
    bar.className = "feed-card-bar";

    const dlIconLink = document.createElement("a");
    dlIconLink.className = "feed-icon-btn";
    dlIconLink.href = `media/full/${item.f}`;
    dlIconLink.download = `joana-thomaz-${item.f}`;
    dlIconLink.setAttribute("aria-label", item.k === "v" ? "Salvar vídeo" : "Salvar foto");
    dlIconLink.title = item.k === "v" ? "Salvar vídeo" : "Salvar foto";
    dlIconLink.innerHTML = `<svg viewBox="0 0 24 24"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`;

    const shareIconBtn = document.createElement("button");
    shareIconBtn.type = "button";
    shareIconBtn.className = "feed-icon-btn";
    shareIconBtn.setAttribute("aria-label", "Copiar link");
    shareIconBtn.title = "Copiar link";
    shareIconBtn.innerHTML = `
      <svg class="icon-share" viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      <svg class="icon-check hidden" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>
    `;
    shareIconBtn.addEventListener("click", () => copyItemShareUrl(item, shareIconBtn));

    bar.appendChild(dlIconLink);
    bar.appendChild(shareIconBtn);
    card.appendChild(bar);
    return card;
  }

  function appendNextBatch() {
    if (state.renderedCount >= state.items.length) return;
    const batchSize = state.viewMode === "feed" ? 12 : BATCH_SIZE;
    const end = Math.min(state.renderedCount + batchSize, state.items.length);
    const frag = document.createDocumentFragment();

    for (let i = state.renderedCount; i < end; i++) {
      const item = state.items[i];
      frag.appendChild(state.viewMode === "feed" ? createFeedCard(item, i) : createGridTile(item, i));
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
    const item = state.items[state.lightboxIndex];
    if (!item || item.k === "v") return;
    if (state.zoomScale > 1) {
      resetZoom();
      return;
    }
    const rect = els.lbImage.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const targetScale = 2.25;
    state.zoomScale = targetScale;
    const clamped = clampPan((cx - clientX) * (targetScale - 1), (cy - clientY) * (targetScale - 1));
    state.panX = clamped.x;
    state.panY = clamped.y;
    applyZoomTransform();
  }

  function openLightbox(idx) {
    if (!state.items.length) return;
    state.lightboxIndex = Math.max(0, Math.min(idx, state.items.length - 1));
    els.lightbox.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    renderLightbox();
  }

  function closeLightbox() {
    if (state.lightboxIndex < 0) return;
    resetZoom();
    els.lbVideo.pause();
    els.lbVideo.removeAttribute("src");
    els.lbVideo.load();
    state.lightboxIndex = -1;
    els.lightbox.classList.add("hidden");
    document.body.style.overflow = "";
    history.replaceState(null, "", window.location.pathname);
  }

  function renderLightbox() {
    const item = state.items[state.lightboxIndex];
    if (!item) return;

    resetZoom();
    els.lbVideo.pause();

    els.lbSection.textContent = item.k === "v" ? "Vídeo" : "Pós-wedding";
    els.lbCounter.textContent = `${item.i} / ${state.items.length}`;
    els.lbPrevBtn.disabled = state.lightboxIndex <= 0;
    els.lbNextBtn.disabled = state.lightboxIndex >= state.items.length - 1;

    const fullSrc = `media/full/${item.f}`;
    const thumbSrc = `media/thumbs/${item.th}`;

    els.lbDownloadBtn.href = fullSrc;
    els.lbDownloadBtn.download = `joana-thomaz-${item.f}`;
    history.replaceState(null, "", `#${item.s}`);

    if (item.k === "v") {
      els.lbImage.classList.add("hidden");
      els.lbLoader.classList.add("hidden");
      els.lbVideo.classList.remove("hidden");
      els.lbVideo.poster = thumbSrc;
      els.lbVideo.src = fullSrc;
      els.lbVideo.muted = true;
      els.lbVideo.play().catch(() => {});
      els.lbHint.innerHTML = "<span>Vídeo sem áudio · Deslize para navegar</span>";
    } else {
      els.lbVideo.classList.add("hidden");
      els.lbVideo.removeAttribute("src");
      els.lbImage.classList.remove("hidden");
      els.lbLoader.classList.remove("hidden");
      els.lbImage.src = thumbSrc;
      els.lbImage.alt = `Pós-wedding ${pad3(item.ki)}`;
      els.lbHint.innerHTML = "<span>Toque duas vezes para zoom · Deslize para navegar</span>";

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

      [-1, 1, 2].forEach((offset) => {
        const adj = state.items[state.lightboxIndex + offset];
        if (adj && adj.k !== "v") {
          const pre = new Image();
          pre.src = `media/full/${adj.f}`;
        }
      });
    }
  }

  function stepLightbox(delta) {
    if (state.lightboxIndex < 0) return;
    const next = state.lightboxIndex + delta;
    if (next >= 0 && next < state.items.length) {
      state.lightboxIndex = next;
      renderLightbox();
    }
  }

  function applyHashRoute() {
    const raw = window.location.hash.replace(/^#/, "").trim().toLowerCase();
    if (!raw) return;
    const m = raw.match(/^(foto|video)-(\d+)$/);
    if (m) {
      const kind = m[1] === "video" ? "v" : "p";
      const num = parseInt(m[2], 10);
      const idx = state.items.findIndex((it) => it.k === kind && it.ki === num);
      if (idx >= 0) openLightbox(idx);
    }
  }

  function bindEvents() {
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

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) appendNextBatch();
      },
      { rootMargin: "500px 0px" }
    );
    observer.observe(els.loadSentinel);

    window.addEventListener(
      "scroll",
      () => {
        els.scrollTopBtn.classList.toggle("hidden", window.scrollY < 500);
      },
      { passive: true }
    );
    els.scrollTopBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    els.lbCopyLinkBtn.addEventListener("click", () => {
      const item = state.items[state.lightboxIndex];
      if (item) copyItemShareUrl(item, els.lbCopyLinkBtn);
    });
    els.lbCloseBtn.addEventListener("click", closeLightbox);
    els.lbPrevBtn.addEventListener("click", () => stepLightbox(-1));
    els.lbNextBtn.addEventListener("click", () => stepLightbox(1));

    els.lbStage.addEventListener("click", (e) => {
      if (state.zoomScale > 1) return;
      if (e.target === els.lbStage || e.target === els.lbMediaContainer) closeLightbox();
    });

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

    document.addEventListener("keydown", (e) => {
      if (state.lightboxIndex < 0) return;
      if (e.key === "Escape") {
        if (state.zoomScale > 1) resetZoom();
        else closeLightbox();
      } else if (e.key === "ArrowRight") stepLightbox(1);
      else if (e.key === "ArrowLeft") stepLightbox(-1);
    });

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
          const clamped = clampPan(state.panOriginX + state.touchDeltaX, state.panOriginY + state.touchDeltaY);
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

    window.addEventListener("hashchange", applyHashRoute);
  }

  async function init() {
    bindEvents();
    try {
      const res = await fetch("data/itens.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.items = data.items || [];

      const photoCount = state.items.filter((i) => i.k !== "v").length;
      const videoCount = state.items.filter((i) => i.k === "v").length;
      if (data.coverThumb) state.avatarSrc = `media/thumbs/${data.coverThumb}`;

      const parts = [`${photoCount} fotos`];
      if (videoCount > 0) parts.push(`${videoCount} ${videoCount === 1 ? "vídeo" : "vídeos"}`);
      els.barCountLabel.textContent = `Pós-wedding · ${parts.join(" · ")}`;

      appendNextBatch();
      applyHashRoute();
    } catch (err) {
      console.error("Erro ao carregar Pós-wedding:", err);
      els.galleryGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;padding:3rem 1rem;color:var(--olive-mid);">Não foi possível carregar o álbum no momento.</p>`;
    }
  }

  init();
})();
