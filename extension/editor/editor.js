// editor.js - Core logic for BentoMint Editor

class BentoMintEditor {
    constructor() {
        // SINGLE source of truth for all state
        this.state = {
            // Capture data
            masterImage: null,
            masterScale: 1,
            imgWidth: 0,
            sections: [],
            generatedCanvases: [],

            // Layout
            layout: 'single',
            canvasRatio: '16:9',

            // Style
            padding: 60,
            borderRadius: 16,
            shadowIntensity: 50,

            // Frame
            frameType: 'none',
            frameStyle: 'default',
            frameScale: 1.0,

            // Background
            backgroundType: 'image',
            background: 'linear-gradient(135deg, #3b82f6, #2dd4bf)',
            backgroundImage: null,

            // Export
            exportFormat: 'png',
            exportResolution: '2x', // '1x' = 1080p, '2x' = 4K

            // Zoom
            zoom: 1.0,

            // Adjustment
            slotYOffsets: {}, // Map of slotIndex -> % offset (0 to 1) or pixels
            slotXOffsets: {},
            slotZooms: {},    // Map of slotIndex -> scale (1.0 = base fit)
            activeAdjustmentSlot: null,

            // Misc
            showWatermark: true,
            userPlan: 'free',
        };
        this.renderScale = 1;

        this.init();
    }

    async init() {
        this.container = document.getElementById('canvasContainer');
        this.bindEvents();

        // Check user plan
        const plan = await BentoAuth.getUserPlan();
        this.state.userPlan = plan;
        this.renderScale = (plan === 'pro') ? 2 : 1;

        if (this.state.userPlan === 'free') {
            this.state.showWatermark = true;
            this.state.exportResolution = '1x';
            // Disable watermark toggle UI if it exists
            const watermarkToggle = document.getElementById('showWatermark');
            if (watermarkToggle) {
                watermarkToggle.disabled = true;
                watermarkToggle.parentElement.style.opacity = '0.5';
                watermarkToggle.parentElement.title = 'Upgrade to PRO to remove watermark';
            }
        }

        // Load default background image
        try {
            const bgImg = await this.loadImage('../assets/backgrounds/gradientBg-5.jpg');
            this.state.backgroundImage = bgImg;
        } catch (e) {
            console.warn('Default bg image failed to load', e);
        }

        // Load data from storage
        const data = await chrome.storage.local.get('capturedData');
        if (data && data.capturedData) {
            await this.processCaptures(data.capturedData);
            this.render();
        }

        // Initialize Lucide icons
        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    bindEvents() {
        // --- Tabs ---
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                e.target.classList.add('active');
                const tabId = `tab-${e.target.dataset.tab}`;
                document.getElementById(tabId).classList.add('active');
            });
        });

        // --- Layout Grid ---
        document.querySelectorAll('.layout-grid .grid-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.classList.contains('layout-disabled')) return;
                this.updateGridSelection('.layout-grid', btn);
                this.state.layout = btn.dataset.layout;
                this.render();
            });
        });

        // --- Browser Frame Grid ---
        document.querySelectorAll('.browser-grid .grid-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.updateGridSelection('.browser-grid', btn);
                this.state.frameType = btn.dataset.frame;
                // Show/hide Frame Size slider
                const frameSizeGroup = document.getElementById('frameSizeGroup');
                if (frameSizeGroup) {
                    frameSizeGroup.style.display = btn.dataset.frame === 'none' ? 'none' : 'flex';
                }
                this.render();
            });
        });

        // --- Style Grid ---
        document.querySelectorAll('.style-grid .grid-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.updateGridSelection('.style-grid', btn);
                this.state.frameStyle = btn.dataset.style;
                this.render();
            });
        });

        // --- Background Color Grid ---
        document.querySelectorAll('.color-grid .color-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const bg = btn.dataset.bg;
                if (bg === 'grid') {
                    this.state.backgroundType = 'grid';
                } else {
                    this.state.backgroundType = 'gradient';
                    this.state.background = bg;
                }
                // Update active state
                document.querySelectorAll('.color-grid .color-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.color-grid .image-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.render();
            });
        });

        // --- Background Image Grid ---
        document.querySelectorAll('.color-grid .image-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                this.state.backgroundType = 'image';
                const url = btn.dataset.bgUrl;

                // Update active state
                document.querySelectorAll('.color-grid .color-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.color-grid .image-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                try {
                    const img = await this.loadImage(url);
                    this.state.backgroundImage = img;
                    this.render();
                } catch (err) {
                    console.error("Failed to load bg image", err);
                }
            });
        });

        // --- Sliders & Inputs ---
        document.getElementById('paddingInput').addEventListener('input', (e) => {
            this.state.padding = parseInt(e.target.value);
            this.render();
        });

        document.getElementById('radiusInput').addEventListener('input', (e) => {
            this.state.borderRadius = parseInt(e.target.value);
            this.render();
        });

        document.getElementById('shadowInput').addEventListener('input', (e) => {
            this.state.shadowIntensity = parseInt(e.target.value);
            this.render();
        });

        document.getElementById('watermark').addEventListener('change', (e) => {
            this.state.showWatermark = e.target.checked;
            this.render();
        });

        document.getElementById('bgColor').addEventListener('input', (e) => {
            this.state.backgroundType = 'solid';
            this.state.background = e.target.value;

            // Clear active state from other buttons
            document.querySelectorAll('.color-grid .color-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.color-grid .image-btn').forEach(b => b.classList.remove('active'));

            this.render();
        });

        document.getElementById('frameScaleInput').addEventListener('input', (e) => {
            this.state.frameScale = parseFloat(e.target.value);
            this.render();
        });

        // --- Canvas Size ---
        const canvasSizeInput = document.getElementById('canvasSizeInput');
        if (canvasSizeInput) {
            canvasSizeInput.addEventListener('change', (e) => {
                this.state.canvasRatio = e.target.value;
                this.render();
            });
        }

        // --- Export Format ---
        const exportFormatSelect = document.getElementById('exportFormat');
        if (exportFormatSelect) {
            exportFormatSelect.addEventListener('change', (e) => {
                this.state.exportFormat = e.target.value;
            });
        }

        // --- Export Resolution ---
        const exportResSelect = document.getElementById('exportResolution');
        if (exportResSelect) {
            exportResSelect.addEventListener('change', (e) => {
                this.state.exportResolution = e.target.value;
                // No re-render needed — resolution only applies at export
            });
        }

        // --- Export ---
        document.getElementById('exportPng').addEventListener('click', () => this.exportImage());

        // --- Zoom Controls ---
        const zoomIn = document.getElementById('zoomIn');
        const zoomOut = document.getElementById('zoomOut');
        const zoomReset = document.getElementById('zoomReset');
        if (zoomIn) zoomIn.addEventListener('click', () => this.setZoom(this.state.zoom + 0.1));
        if (zoomOut) zoomOut.addEventListener('click', () => this.setZoom(this.state.zoom - 0.1));
        if (zoomReset) zoomReset.addEventListener('click', () => this.setZoom(1.0));

        // --- Slot Adjustment ---
        this.container.addEventListener('dblclick', (e) => {
            const slot = this.getSlotAtEvent(e);
            if (slot) {
                if (this.state.activeAdjustmentSlot === slot.id) {
                    this.state.activeAdjustmentSlot = null;
                    this.container.style.cursor = 'default';
                } else {
                    this.state.activeAdjustmentSlot = slot.id;
                    this.container.style.cursor = 'ns-resize';
                }
                this.render();
            }
        });

        let isDragging = false;
        let startX = 0, startY = 0;
        let startOffX = 0, startOffY = 0;

        this.container.addEventListener('mousedown', (e) => {
            const slot = this.getSlotAtEvent(e);

            if (this.state.activeAdjustmentSlot) {
                if (slot && slot.id === this.state.activeAdjustmentSlot) {
                    isDragging = true;
                    startX = e.clientX;
                    startY = e.clientY;
                    startOffX = this.state.slotXOffsets[slot.id] || 0;
                    startOffY = this.state.slotYOffsets[slot.id] || 0;
                    e.preventDefault();
                } else {
                    // Clicked outside — deactivate
                    this.state.activeAdjustmentSlot = null;
                    this.container.style.cursor = 'default';
                    this.render();
                }
            }
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging || !this.state.activeAdjustmentSlot) return;

            const dx = (e.clientX - startX) / this.state.zoom;
            const dy = (e.clientY - startY) / this.state.zoom;

            const slot = this.state.currentSlots.find(s => s.id === this.state.activeAdjustmentSlot);
            if (slot) {
                // imgScale = logicW / sourceW
                const imgScale = slot.op.dw / slot.op.sw;

                this.state.slotXOffsets[this.state.activeAdjustmentSlot] = startOffX - (dx / imgScale);
                this.state.slotYOffsets[this.state.activeAdjustmentSlot] = startOffY - (dy / imgScale);
                this.render();
            }
        });

        window.addEventListener('mouseup', () => {
            isDragging = false;
        });

        // Zoom with wheel
        this.container.addEventListener('wheel', (e) => {
            if (!this.state.activeAdjustmentSlot) return;

            const slot = this.getSlotAtEvent(e);
            if (slot && slot.id === this.state.activeAdjustmentSlot) {
                e.preventDefault();
                const delta = -e.deltaY;
                const zoomSpeed = 0.001;
                const currentZoom = this.state.slotZooms[slot.id] || 1.0;

                // Limit zoom: min 1.0 (no borders), max 5.0
                const newZoom = Math.max(1.0, Math.min(5.0, currentZoom + delta * zoomSpeed));

                if (newZoom !== currentZoom) {
                    this.state.slotZooms[slot.id] = newZoom;
                    this.render();
                }
            }
        }, { passive: false });
    }

    getSlotAtEvent(e) {
        const canvas = e.target.closest('canvas');
        if (!canvas) return null;

        const canvases = Array.from(this.container.querySelectorAll('canvas'));
        const slideIndex = canvases.indexOf(canvas);

        const rect = canvas.getBoundingClientRect();
        // Calculate the scale between CSS pixels and our logical render pixels (e.g. 1920)
        // canvas.width is logicW * this.renderScale
        const logicW = canvas.width / this.renderScale;
        const logicH = canvas.height / this.renderScale;

        const scaleX = logicW / rect.width;
        const scaleY = logicH / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        return this.state.currentSlots.find(s =>
            s.slideIndex === slideIndex &&
            x >= s.x && x <= s.x + s.w &&
            y >= s.y && y <= s.y + s.h
        );
    }

    setZoom(z) {
        this.state.zoom = Math.max(0.3, Math.min(3.0, z));
        this.container.style.transform = `scale(${this.state.zoom})`;
        this.container.style.transformOrigin = 'top center';
        const label = document.getElementById('zoomLabel');
        if (label) label.textContent = `${Math.round(this.state.zoom * 100)}%`;
    }

    updateGridSelection(selector, activeBtn) {
        document.querySelectorAll(`${selector} .grid-btn`).forEach(b => b.classList.remove('active'));
        activeBtn.classList.add('active');
    }

    async processCaptures(data) {
        const { captures, totalHeight, viewportWidth, viewportHeight, sections } = data;
        const dpr = captures[0]?.devicePixelRatio || 1;
        const captureW = Math.round(viewportWidth * dpr);
        const masterH = Math.round(totalHeight * dpr);

        // Create master canvas
        const maxCanvasSize = 16384;
        const clampedH = Math.min(masterH, maxCanvasSize);

        const master = document.createElement('canvas');
        master.width = captureW;
        master.height = clampedH;
        const ctx = master.getContext('2d');

        this.state.masterScale = dpr;
        this.state.sections = sections || [];

        let drawnUpTo = 0;

        for (let i = 0; i < captures.length; i++) {
            const cap = captures[i];
            const img = await this.loadImage(cap.image);
            const drawY = Math.round(cap.y * dpr);

            if (i === 0) {
                ctx.drawImage(img, 0, 0);
                drawnUpTo = img.naturalHeight;
            } else {
                const overlap = drawnUpTo - drawY;
                if (overlap > 0 && overlap < img.naturalHeight) {
                    const srcY = overlap;
                    const srcH = img.naturalHeight - overlap;
                    if (drawnUpTo + srcH <= clampedH) {
                        ctx.drawImage(img, 0, srcY, captureW, srcH, 0, drawnUpTo, captureW, srcH);
                        drawnUpTo += srcH;
                    }
                } else if (overlap <= 0) {
                    if (drawY + img.naturalHeight <= clampedH) {
                        ctx.drawImage(img, 0, drawY);
                        drawnUpTo = drawY + img.naturalHeight;
                    }
                }
            }
        }

        this.state.masterImage = master;
        this.state.imgWidth = captureW;

        console.log(`Stitched: ${captureW}×${drawnUpTo}px (DPR: ${dpr.toFixed(1)})`);
    }

    loadImage(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
        });
    }

    // --- RENDER PIPELINE ---
    render() {
        if (!this.state.masterImage) return;

        // Sync layout selection with image height constraints
        this.validateLayouts();

        // If current layout is disabled, fallback to single
        const activeBtn = document.querySelector(`.layout-grid .grid-btn[data-layout="${this.state.layout}"]`);
        if (activeBtn && activeBtn.classList.contains('layout-disabled')) {
            this.state.layout = 'single';
            const singleBtn = document.querySelector('.layout-grid .grid-btn[data-layout="single"]');
            if (singleBtn) this.updateGridSelection('.layout-grid', singleBtn);
        }

        const { layout, padding, masterImage: img, canvasRatio } = this.state;
        const imgW = img.width;
        const imgH = img.height;

        this.container.innerHTML = '';
        this.state.generatedCanvases = [];

        // Dynamic output size
        let OUT_W = 1080;
        let OUT_H = 1080;

        switch (canvasRatio) {
            case '1:1': OUT_W = 1080; OUT_H = 1080; break;
            case '4:5': OUT_W = 1080; OUT_H = 1350; break;
            case '16:9': OUT_W = 1920; OUT_H = 1080; break;
            case '9:16': OUT_W = 1080; OUT_H = 1920; break;
            case '1.91:1': OUT_W = 1200; OUT_H = 630; break;
            default: OUT_W = 1080; OUT_H = 1080;
        }

        let slides = [];

        // ─── SLOT DEFINITIONS ────────────────────────────────────
        // Preview always at 1x — resolution only applies at export
        const getSlots = () => {
            const P = padding;
            const W = OUT_W - (P * 2);
            const H = OUT_H - (P * 2);
            const gap = P; // Gap between slots = padding

            switch (layout) {
                case 'single':
                case 'scroll':
                    return [{ x: P, y: P, w: W, h: H }];

                case 'double-h':
                    return [
                        { x: P, y: P, w: (W - gap) / 2, h: H },
                        { x: P + (W - gap) / 2 + gap, y: P, w: (W - gap) / 2, h: H }
                    ];

                case 'double-v':
                    return [
                        { x: P, y: P, w: W, h: (H - gap) / 2 },
                        { x: P, y: P + (H - gap) / 2 + gap, w: W, h: (H - gap) / 2 }
                    ];

                case 'grid-2x2': {
                    const gw = (W - gap) / 2;
                    const gh = (H - gap) / 2;
                    return [
                        { x: P, y: P, w: gw, h: gh },
                        { x: P + gw + gap, y: P, w: gw, h: gh },
                        { x: P, y: P + gh + gap, w: gw, h: gh },
                        { x: P + gw + gap, y: P + gh + gap, w: gw, h: gh }
                    ];
                }

                case 'left-focus': {
                    const lw = W * 0.6 - gap / 2;
                    const rw = W * 0.4 - gap / 2;
                    const rh = (H - gap) / 2;
                    return [
                        { x: P, y: P, w: lw, h: H },
                        { x: P + lw + gap, y: P, w: rw, h: rh },
                        { x: P + lw + gap, y: P + rh + gap, w: rw, h: rh }
                    ];
                }

                case 'right-focus': {
                    const rw = W * 0.6 - gap / 2;
                    const lw = W * 0.4 - gap / 2;
                    const lh = (H - gap) / 2;
                    return [
                        { x: P + lw + gap, y: P, w: rw, h: H },
                        { x: P, y: P, w: lw, h: lh },
                        { x: P, y: P + lh + gap, w: lw, h: lh }
                    ];
                }

                case 'bento-mixed': {
                    const topH = H * 0.55 - gap / 2;
                    const botH = H * 0.45 - gap / 2;
                    const tlW = W * 0.6 - gap / 2;
                    const trW = W * 0.4 - gap / 2;
                    return [
                        { x: P, y: P, w: tlW, h: topH },
                        { x: P + tlW + gap, y: P, w: trW, h: topH },
                        { x: P, y: P + topH + gap, w: W, h: botH }
                    ];
                }

                case 'hero-grid': {
                    // Big hero top, 3 small bottom
                    const topH = H * 0.6 - gap / 2;
                    const botH = H * 0.4 - gap / 2;
                    const colW = (W - gap * 2) / 3;
                    return [
                        { x: P, y: P, w: W, h: topH },
                        { x: P, y: P + topH + gap, w: colW, h: botH },
                        { x: P + colW + gap, y: P + topH + gap, w: colW, h: botH },
                        { x: P + colW * 2 + gap * 2, y: P + topH + gap, w: colW, h: botH }
                    ];
                }

                case 'center-focus': {
                    // Center large, 4 corners
                    const centerW = W * 0.5;
                    const centerH = H * 0.5;
                    const cx = P + (W - centerW) / 2;
                    const cy = P + (H - centerH) / 2;
                    const sideW = (W - centerW - gap * 2) / 2;
                    const sideH = (H - gap) / 2;
                    return [
                        { x: cx, y: cy, w: centerW, h: centerH },     // Center
                        { x: P, y: P, w: sideW, h: sideH },           // Top Left
                        { x: P + W - sideW, y: P, w: sideW, h: sideH }, // Top Right
                        { x: P, y: P + sideH + gap, w: sideW, h: sideH }, // Bot Left
                        { x: P + W - sideW, y: P + sideH + gap, w: sideW, h: sideH } // Bot Right
                    ];
                }

                case 'triple-cols': {
                    const colW = (W - gap * 2) / 3;
                    return [
                        { x: P, y: P, w: colW, h: H },
                        { x: P + colW + gap, y: P, w: colW, h: H },
                        { x: P + colW * 2 + gap * 2, y: P, w: colW, h: H }
                    ];
                }

                case 'grid-mosaic': {
                    // 2 tall left, 3 stacked right
                    const lw = W * 0.55 - gap / 2;
                    const rw = W * 0.45 - gap / 2;
                    const rh = (H - gap * 2) / 3;
                    return [
                        { x: P, y: P, w: lw, h: H },
                        { x: P + lw + gap, y: P, w: rw, h: rh },
                        { x: P + lw + gap, y: P + rh + gap, w: rw, h: rh },
                        { x: P + lw + gap, y: P + rh * 2 + gap * 2, w: rw, h: rh }
                    ];
                }

                default:
                    return [{ x: P, y: P, w: W, h: H }];
            }
        };

        const slots = getSlots();
        const headerH = this.getHeaderHeight();
        const scaledPadding = padding;

        // ─── CONTENT FILL LOGIC ──────────────────────────────────
        if (layout === 'scroll') {
            const availW = OUT_W - (scaledPadding * 2);
            const availH = OUT_H - (scaledPadding * 2);
            const maxContentH = Math.max(1, availH - headerH);
            const imgScale = availW / imgW;
            const scaledH = imgH * imgScale;
            const totalFrameH = scaledH + headerH;

            if (totalFrameH <= availH) {
                slides.push([
                    { sx: 0, sy: 0, sw: imgW, sh: imgH, dx: scaledPadding, dy: (OUT_H - totalFrameH) / 2, dw: availW, dh: totalFrameH }
                ]);
            } else {
                const chunks = Math.ceil(scaledH / maxContentH);
                const sourceSliceH = maxContentH / imgScale;
                for (let i = 0; i < chunks; i++) {
                    const sy = i * sourceSliceH;
                    let sh = sourceSliceH;
                    if (sy + sh > imgH) sh = imgH - sy;
                    const visualH = sh * imgScale;
                    slides.push([
                        { sx: 0, sy: sy, sw: imgW, sh: sh, dx: scaledPadding, dy: scaledPadding, dw: availW, dh: visualH + headerH }
                    ]);
                }
            }
        } else {
            // ─── ASPECT-CORRECT SLOT FILLING ────────────────────────
            const slideOps = [];
            let currentSourceY = 0;

            for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
                const slot = slots[slotIdx];
                const contentW = slot.w;
                const contentH = Math.max(1, slot.h - headerH);
                const slotAspect = contentW / contentH;

                // 1. Calculate the "Natural Fit" (Zoom 1.0)
                let sw = Math.min(imgW, imgH * slotAspect);
                let sh = sw / slotAspect;

                // 2. Apply Custom Zoom
                // Since this block is for non-scroll layouts, it's usually 1 slide (index 0)
                const combinedIndex = `0-${slotIdx}`;
                const z = this.state.slotZooms[combinedIndex] || 1.0;
                sw /= z;
                sh /= z;

                // 3. Calculate Default Position (sequential stacking)
                let sy = currentSourceY;
                let sx = (imgW - sw) / 2;

                // 4. Apply Custom Offsets
                const offX = this.state.slotXOffsets[combinedIndex] || 0;
                const offY = this.state.slotYOffsets[combinedIndex] || 0;
                sx += offX;
                sy += offY;

                // 5. Clamp to prevent empty borders
                sx = Math.max(0, Math.min(imgW - sw, sx));
                sy = Math.max(0, Math.min(imgH - sh, sy));

                currentSourceY += (imgW / slotAspect);

                slideOps.push({
                    id: combinedIndex,
                    sx, sy, sw, sh,
                    dx: slot.x, dy: slot.y, dw: slot.w, dh: slot.h
                });
            }
            slides.push(slideOps);
        }

        // ─── GENERATE SLIDES ─────────────────────────────────────
        this.state.currentSlots = []; // Reset for hit-testing
        slides.forEach((ops, index) => {
            ops.forEach((op, opIdx) => {
                this.state.currentSlots.push({
                    id: op.id,
                    slideIndex: index,
                    opIndex: opIdx,
                    x: op.dx,
                    y: op.dy,
                    w: op.dw,
                    h: op.dh,
                    op: op
                });
            });
            this.createSlide(index, OUT_W, OUT_H, ops, img, 1);
        });
    }

    createSlide(index, w, h, drawOps, sourceImg, resScale) {
        const canvas = document.createElement('canvas');
        canvas.width = w * this.renderScale;
        canvas.height = h * this.renderScale;

        const ctx = canvas.getContext('2d');
        ctx.scale(this.renderScale, this.renderScale);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        // 1. Background
        this.drawBackground(w, h, ctx);

        // 2. Windows
        const headerH = this.getHeaderHeight() * resScale;

        for (const op of drawOps) {
            const contentW = op.dw;
            const contentH = Math.max(1, op.dh - headerH);

            // CRITICAL: Slice canvas at this.renderScale for quality
            const slice = document.createElement('canvas');
            slice.width = contentW * this.renderScale;
            slice.height = contentH * this.renderScale;
            const sCtx = slice.getContext('2d');
            sCtx.imageSmoothingEnabled = true;
            sCtx.imageSmoothingQuality = 'high';

            const sx = Math.min(op.sx, sourceImg.width - 1);
            const sy = Math.min(op.sy, sourceImg.height - 1);
            const sw = Math.min(op.sw, sourceImg.width - sx);
            const sh = Math.min(op.sh, sourceImg.height - sy);

            if (sw > 0 && sh > 0) {
                sCtx.drawImage(sourceImg, sx, sy, sw, sh, 0, 0, contentW * this.renderScale, contentH * this.renderScale);
                this.drawWindow(op.dx, op.dy, op.dw, op.dh, slice, ctx, op.id);
            }
        }

        // 3. Watermark
        if (this.state.showWatermark) {
            ctx.save();
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            const fontSize = Math.round(18 * resScale);
            ctx.font = `700 ${fontSize}px Inter, sans-serif`;
            ctx.textAlign = 'right';
            ctx.fillText('⚡ BentoMint', w - 30 * resScale, h - 30 * resScale);
            ctx.restore();
        }

        this.container.appendChild(canvas);
        this.state.generatedCanvases.push(canvas);
    }

    findSectionAt(y) {
        if (!this.state.sections) return null;
        for (const sec of this.state.sections) {
            const secY = sec.y * this.state.masterScale;
            if (Math.abs(secY - y) < 50) {
                return sec;
            }
        }
        return null;
    }

    drawBackground(w, h, ctx) {
        const { background, backgroundType, backgroundImage } = this.state;

        if (backgroundType === 'grid') {
            // Modern dark grid background
            ctx.fillStyle = '#0a0a0a';
            ctx.fillRect(0, 0, w, h);

            // Grid lines
            const gridSize = 40;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let x = 0; x <= w; x += gridSize) {
                ctx.moveTo(x, 0);
                ctx.lineTo(x, h);
            }
            for (let y = 0; y <= h; y += gridSize) {
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
            }
            ctx.stroke();

            // Subtle center radial glow
            const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6);
            glow.addColorStop(0, 'rgba(99, 102, 241, 0.06)');
            glow.addColorStop(1, 'transparent');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, w, h);

        } else if (backgroundType === 'image' && backgroundImage) {
            const img = backgroundImage;
            const imgRatio = img.width / img.height;
            const canvasRatio = w / h;
            let dw, dh, dx, dy;
            if (imgRatio > canvasRatio) {
                dh = h; dw = h * imgRatio; dy = 0; dx = (w - dw) / 2;
            } else {
                dw = w; dh = w / imgRatio; dx = 0; dy = (h - dh) / 2;
            }
            ctx.drawImage(img, dx, dy, dw, dh);
        } else if (background && background.includes('linear-gradient')) {
            const colors = background.match(/#[0-9a-fA-F]{6}/g);
            if (colors && colors.length >= 2) {
                const grad = ctx.createLinearGradient(0, 0, w, h);
                grad.addColorStop(0, colors[0]);
                grad.addColorStop(1, colors[1]);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, w, h);
            } else {
                ctx.fillStyle = '#111';
                ctx.fillRect(0, 0, w, h);
            }
        } else {
            ctx.fillStyle = background || '#111';
            ctx.fillRect(0, 0, w, h);
        }
    }

    getHeaderHeight() {
        const { frameType, frameScale } = this.state;
        if (frameType === 'none') return 0;
        const baseH = (frameType.includes('chrome')) ? 60 : 48;
        return baseH * (frameScale || 1);
    }

    drawWindow(x, y, w, h, content, ctx, slotId = null) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const { borderRadius, shadowIntensity, frameType, frameStyle, frameScale = 1, activeAdjustmentSlot } = this.state;
        const isActive = slotId && slotId === activeAdjustmentSlot;

        // Shadow
        ctx.save();
        if (isActive) {
            // Stronger shadow and glow for active slot
            ctx.shadowColor = 'rgba(99, 102, 241, 0.8)';
            ctx.shadowBlur = 40;
        } else {
            ctx.shadowColor = `rgba(0,0,0, ${shadowIntensity / 100 * 0.6})`;
            ctx.shadowBlur = shadowIntensity * 1.2 + 20;
            ctx.shadowOffsetY = shadowIntensity * 0.5 + 10;
        }

        this.roundRect(ctx, x, y, w, h, borderRadius);
        ctx.fillStyle = '#1e1e1e';
        ctx.fill();
        ctx.restore();

        // Active Border
        if (isActive) {
            ctx.save();
            this.roundRect(ctx, x, y, w, h, borderRadius);
            ctx.strokeStyle = '#6366f1';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.restore();
        }

        // Style Effects (Glow)
        if (frameStyle === 'glow' && !isActive) {
            ctx.save();
            ctx.shadowColor = 'rgba(99, 102, 241, 0.5)';
            ctx.shadowBlur = 40;
            this.roundRect(ctx, x, y, w, h, borderRadius);
            ctx.strokeStyle = 'rgba(99, 102, 241, 0.5)';
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
        }

        // Container Fill (Background for the whole window)
        ctx.save();
        this.roundRect(ctx, x, y, w, h, borderRadius);
        ctx.clip();
        ctx.fillStyle = (frameType !== 'none' && frameType.includes('dark')) ? '#1e1e1e' : '#fff';
        ctx.fillRect(x, y, w, h);
        ctx.restore();

        // Header
        const headerH = this.getHeaderHeight();
        if (headerH > 0) {
            ctx.save();
            // Use full window path for clipping to ensure top corners match perfectly
            this.roundRect(ctx, x, y, w, h, borderRadius);
            ctx.clip();

            // Draw Header Background
            ctx.fillStyle = (frameType.includes('dark')) ? '#2d2d2d' : '#f1f3f5';
            ctx.fillRect(x, y, w, headerH);

            // Subtle separator line
            ctx.fillStyle = (frameType.includes('dark')) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y + headerH - 1, w, 1);

            const dotSize = 8 * frameScale;
            const dotGap = 30 * frameScale;
            const startX = x + (20 * frameScale);
            const midY = y + headerH / 2;

            if (frameType.includes('safari')) {
                ctx.fillStyle = '#ff5f56'; ctx.beginPath(); ctx.arc(startX + 10, midY, dotSize, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#ffbd2e'; ctx.beginPath(); ctx.arc(startX + 10 + dotGap, midY, dotSize, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#27c93f'; ctx.beginPath(); ctx.arc(startX + 10 + dotGap * 2, midY, dotSize, 0, Math.PI * 2); ctx.fill();
            } else if (frameType.includes('chrome')) {
                ctx.fillStyle = (frameType.includes('dark')) ? '#444' : '#fff';
                ctx.beginPath();
                const barH = 36 * frameScale;
                const barW = 200 * frameScale;
                ctx.roundRect(x + 20 * frameScale, y + (headerH - barH) / 2, barW, barH, [8 * frameScale]);
                ctx.fill();
            }
            ctx.restore();
        }

        // Content
        ctx.save();
        this.roundRect(ctx, x, y, w, h, borderRadius);
        ctx.clip();
        if (h > headerH) {
            ctx.drawImage(content, x, y + headerH, w, h - headerH);
        }

        if (frameStyle === 'glass') {
            this.roundRect(ctx, x, y, w, h, borderRadius);
            ctx.strokeStyle = 'rgba(255,255,255,0.1)';
            ctx.lineWidth = 2;
            ctx.stroke();
            const grad = ctx.createLinearGradient(x, y, x + w, y + h);
            grad.addColorStop(0, 'rgba(255,255,255,0.1)');
            grad.addColorStop(0.4, 'transparent');
            ctx.fillStyle = grad;
            ctx.fill();
        }

        // --- Unified Outer Stroke ---
        if (frameType !== 'none' || frameStyle !== 'flat') {
            ctx.save();
            this.roundRect(ctx, x, y, w, h, borderRadius);
            ctx.strokeStyle = (frameType.includes('dark') || frameStyle === 'glow')
                ? 'rgba(255,255,255,0.12)'
                : 'rgba(0,0,0,0.08)';
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();
        }

        ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r, topOnly = false) {
        if (w < 2 * r) r = w / 2;
        if (h < 2 * r) r = h / 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        if (topOnly) {
            ctx.lineTo(x + w, y + h);
            ctx.lineTo(x, y + h);
        } else {
            ctx.arcTo(x + w, y + h, x, y + h, r);
            ctx.arcTo(x, y + h, x, y, r);
        }
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    exportImage() {
        const { exportFormat, exportResolution } = this.state;
        const exportScale = exportResolution === '4x' ? 2 : 1;
        const now = new Date().toISOString().slice(0, 19).replace(/:/g, "-");
        const ext = exportFormat === 'jpeg' ? 'jpg' : 'png';
        const mimeType = exportFormat === 'jpeg' ? 'image/jpeg' : 'image/png';
        const quality = exportFormat === 'jpeg' ? 0.92 : undefined;

        if (exportScale === 1) {
            // 1080p — just export the existing preview canvases
            this.state.generatedCanvases.forEach((canvas, i) => {
                const link = document.createElement('a');
                link.download = `bentomint-${now}-slide-${i + 1}.${ext}`;
                link.href = canvas.toDataURL(mimeType, quality);
                link.click();
            });
        } else {
            // 4K — render at higher resolution offscreen, export, then restore preview
            const savedCanvases = [...this.state.generatedCanvases];
            const savedHTML = this.container.innerHTML;

            // Temporarily render at export scale
            this._renderAtScale(exportScale, (canvases) => {
                canvases.forEach((canvas, i) => {
                    const link = document.createElement('a');
                    link.download = `bentomint-${now}-slide-${i + 1}.${ext}`;
                    link.href = canvas.toDataURL(mimeType, quality);
                    link.click();
                });

                // Restore the 1x preview
                this.container.innerHTML = '';
                savedCanvases.forEach(c => this.container.appendChild(c));
                this.state.generatedCanvases = savedCanvases;
            });
        }
    }

    _renderAtScale(exportScale, callback) {
        if (!this.state.masterImage) return;

        const { layout, padding, masterImage: img, canvasRatio } = this.state;
        const imgW = img.width;
        const imgH = img.height;

        let OUT_W = 1080, OUT_H = 1080;
        switch (canvasRatio) {
            case '1:1': OUT_W = 1080; OUT_H = 1080; break;
            case '4:5': OUT_W = 1080; OUT_H = 1350; break;
            case '16:9': OUT_W = 1920; OUT_H = 1080; break;
            case '9:16': OUT_W = 1080; OUT_H = 1920; break;
            case '1.91:1': OUT_W = 1200; OUT_H = 630; break;
        }

        OUT_W *= exportScale;
        OUT_H *= exportScale;

        const P = padding * exportScale;
        const W = OUT_W - (P * 2);
        const H = OUT_H - (P * 2);
        const gap = P;
        const headerH = this.getHeaderHeight() * exportScale;

        // Recompute slots at export scale
        const slots = this._getSlotsForDimensions(layout, P, W, H, gap);

        // Recompute slide ops
        let slides = [];
        if (layout === 'scroll') {
            const availW = W;
            const availH = H;
            const maxContentH = Math.max(1, availH - headerH);
            const imgScale = availW / imgW;
            const scaledH = imgH * imgScale;
            const totalFrameH = scaledH + headerH;

            if (totalFrameH <= availH) {
                slides.push([{ sx: 0, sy: 0, sw: imgW, sh: imgH, dx: P, dy: (OUT_H - totalFrameH) / 2, dw: availW, dh: totalFrameH }]);
            } else {
                const chunks = Math.ceil(scaledH / maxContentH);
                const sourceSliceH = maxContentH / imgScale;
                for (let i = 0; i < chunks; i++) {
                    const sy = i * sourceSliceH;
                    let sh = sourceSliceH;
                    if (sy + sh > imgH) sh = imgH - sy;
                    const visualH = sh * imgScale;
                    slides.push([{ sx: 0, sy, sw: imgW, sh, dx: P, dy: P, dw: availW, dh: visualH + headerH }]);
                }
            }
        } else {
            const slideOps = [];
            let currentSourceY = 0;
            const headerH = this.getHeaderHeight() * exportScale;

            for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
                const slot = slots[slotIdx];
                const contentW = slot.w;
                const contentH = Math.max(1, slot.h - headerH);
                const slotAspect = contentW / contentH;

                // 1. Calculate the "Natural Fit" (Zoom 1.0)
                let sw = Math.min(imgW, imgH * slotAspect);
                let sh = sw / slotAspect;

                // 2. Apply Custom Zoom
                const combinedIndex = `0-${slotIdx}`;
                const z = this.state.slotZooms[combinedIndex] || 1.0;
                sw /= z;
                sh /= z;

                // 3. Calculate Default Position
                let sy = currentSourceY;
                let sx = (imgW - sw) / 2;

                // 4. Apply Custom Offsets
                const offX = this.state.slotXOffsets[combinedIndex] || 0;
                const offY = this.state.slotYOffsets[combinedIndex] || 0;
                sx += offX;
                sy += offY;

                // 5. Clamp to prevent empty borders
                sx = Math.max(0, Math.min(imgW - sw, sx));
                sy = Math.max(0, Math.min(imgH - sh, sy));

                currentSourceY += (imgW / slotAspect);

                slideOps.push({
                    id: combinedIndex,
                    sx, sy, sw, sh,
                    dx: slot.x, dy: slot.y, dw: slot.w, dh: slot.h
                });
            }
            slides.push(slideOps);
        }

        const exportCanvases = [];
        slides.forEach((ops, index) => {
            const canvas = document.createElement('canvas');
            canvas.width = OUT_W * this.renderScale;
            canvas.height = OUT_H * this.renderScale;
            const ctx = canvas.getContext('2d');
            ctx.scale(this.renderScale, this.renderScale);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            this.drawBackground(OUT_W, OUT_H, ctx);

            for (const op of ops) {
                const contentW = op.dw;
                const contentH = Math.max(1, op.dh - headerH);
                const slice = document.createElement('canvas');
                slice.width = contentW * this.renderScale;
                slice.height = contentH * this.renderScale;
                const sCtx = slice.getContext('2d');
                sCtx.imageSmoothingEnabled = true;
                sCtx.imageSmoothingQuality = 'high';
                const sx = Math.min(op.sx, img.width - 1);
                const sy = Math.min(op.sy, img.height - 1);
                const sw = Math.min(op.sw, img.width - sx);
                const sh = Math.min(op.sh, img.height - sy);
                if (sw > 0 && sh > 0) {
                    sCtx.drawImage(img, sx, sy, sw, sh, 0, 0, contentW * this.renderScale, contentH * this.renderScale);
                    this.drawWindow(op.dx, op.dy, op.dw, op.dh, slice, ctx);
                }
            }

            if (this.state.showWatermark) {
                ctx.save();
                ctx.fillStyle = 'rgba(255,255,255,0.4)';
                const fontSize = Math.round(18 * exportScale);
                ctx.font = `700 ${fontSize}px Inter, sans-serif`;
                ctx.textAlign = 'right';
                ctx.fillText('⚡ BentoMint', OUT_W - 30 * exportScale, OUT_H - 30 * exportScale);
                ctx.restore();
            }

            exportCanvases.push(canvas);
        });

        callback(exportCanvases);
    }

    _getSlotsForDimensions(layout, P, W, H, gap) {
        switch (layout) {
            case 'single': case 'scroll': return [{ x: P, y: P, w: W, h: H }];
            case 'double-h': return [{ x: P, y: P, w: (W - gap) / 2, h: H }, { x: P + (W - gap) / 2 + gap, y: P, w: (W - gap) / 2, h: H }];
            case 'double-v': return [{ x: P, y: P, w: W, h: (H - gap) / 2 }, { x: P, y: P + (H - gap) / 2 + gap, w: W, h: (H - gap) / 2 }];
            case 'grid-2x2': { const gw = (W - gap) / 2, gh = (H - gap) / 2; return [{ x: P, y: P, w: gw, h: gh }, { x: P + gw + gap, y: P, w: gw, h: gh }, { x: P, y: P + gh + gap, w: gw, h: gh }, { x: P + gw + gap, y: P + gh + gap, w: gw, h: gh }]; }
            case 'left-focus': { const lw = W * 0.6 - gap / 2, rw = W * 0.4 - gap / 2, rh = (H - gap) / 2; return [{ x: P, y: P, w: lw, h: H }, { x: P + lw + gap, y: P, w: rw, h: rh }, { x: P + lw + gap, y: P + rh + gap, w: rw, h: rh }]; }
            case 'right-focus': { const rw = W * 0.6 - gap / 2, lw = W * 0.4 - gap / 2, lh = (H - gap) / 2; return [{ x: P + lw + gap, y: P, w: rw, h: H }, { x: P, y: P, w: lw, h: lh }, { x: P, y: P + lh + gap, w: lw, h: lh }]; }
            case 'bento-mixed': { const topH = H * 0.55 - gap / 2, botH = H * 0.45 - gap / 2, tlW = W * 0.6 - gap / 2, trW = W * 0.4 - gap / 2; return [{ x: P, y: P, w: tlW, h: topH }, { x: P + tlW + gap, y: P, w: trW, h: topH }, { x: P, y: P + topH + gap, w: W, h: botH }]; }
            case 'hero-grid': { const topH = H * 0.6 - gap / 2, botH = H * 0.4 - gap / 2, colW = (W - gap * 2) / 3; return [{ x: P, y: P, w: W, h: topH }, { x: P, y: P + topH + gap, w: colW, h: botH }, { x: P + colW + gap, y: P + topH + gap, w: colW, h: botH }, { x: P + colW * 2 + gap * 2, y: P + topH + gap, w: colW, h: botH }]; }
            case 'center-focus': { const cW = W * 0.5, cH = H * 0.5, cx = P + (W - cW) / 2, cy = P + (H - cH) / 2, sW = (W - cW - gap * 2) / 2, sH = (H - gap) / 2; return [{ x: cx, y: cy, w: cW, h: cH }, { x: P, y: P, w: sW, h: sH }, { x: P + W - sW, y: P, w: sW, h: sH }, { x: P, y: P + sH + gap, w: sW, h: sH }, { x: P + W - sW, y: P + sH + gap, w: sW, h: sH }]; }
            case 'triple-cols': { const colW = (W - gap * 2) / 3; return [{ x: P, y: P, w: colW, h: H }, { x: P + colW + gap, y: P, w: colW, h: H }, { x: P + colW * 2 + gap * 2, y: P, w: colW, h: H }]; }
            case 'grid-mosaic': { const lw = W * 0.55 - gap / 2, rw = W * 0.45 - gap / 2, rh = (H - gap * 2) / 3; return [{ x: P, y: P, w: lw, h: H }, { x: P + lw + gap, y: P, w: rw, h: rh }, { x: P + lw + gap, y: P + rh + gap, w: rw, h: rh }, { x: P + lw + gap, y: P + rh * 2 + gap * 2, w: rw, h: rh }]; }
            default: return [{ x: P, y: P, w: W, h: H }];
        }
    }

    validateLayouts() {
        if (!this.state.masterImage) return;
        const { masterImage: img, padding, canvasRatio } = this.state;
        const imgW = img.width;
        const imgH = img.height;
        const headerH = this.getHeaderHeight();

        let OUT_W = 1080, OUT_H = 1080;
        switch (canvasRatio) {
            case '1:1': OUT_W = 1080; OUT_H = 1080; break;
            case '4:5': OUT_W = 1080; OUT_H = 1350; break;
            case '16:9': OUT_W = 1920; OUT_H = 1080; break;
            case '9:16': OUT_W = 1080; OUT_H = 1920; break;
            case '1.91:1': OUT_W = 1200; OUT_H = 630; break;
        }

        const P = padding;
        const W = OUT_W - (P * 2);
        const H = OUT_H - (P * 2);
        const gap = P;

        const layouts = [
            'single', 'scroll', 'double-h', 'double-v', 'grid-2x2',
            'left-focus', 'right-focus', 'bento-mixed', 'hero-grid',
            'center-focus', 'triple-cols', 'grid-mosaic'
        ];

        layouts.forEach(layout => {
            if (layout === 'scroll' || layout === 'single') return;
            const slots = this._getSlotsForDimensions(layout, P, W, H, gap);
            let totalSourceH = 0;
            for (const slot of slots) {
                const contentH = Math.max(1, slot.h - headerH);
                const slotAspect = slot.w / contentH;
                totalSourceH += imgW / slotAspect;
            }

            const btn = document.querySelector(`.layout-grid .grid-btn[data-layout="${layout}"]`);
            if (btn) {
                if (totalSourceH > imgH + 5) { // Small buffer for rounding
                    btn.classList.add('layout-disabled');
                    btn.setAttribute('title', 'Page too short for this layout');
                } else {
                    btn.classList.remove('layout-disabled');
                    const defaultTitles = {
                        'single': 'Single', 'double-h': 'Split Horizontal', 'double-v': 'Split Vertical',
                        'grid-2x2': 'Grid 2×2', 'left-focus': 'Bento Left', 'right-focus': 'Bento Right',
                        'bento-mixed': 'Bento Mixed', 'hero-grid': 'Hero + Grid', 'center-focus': 'Center Focus',
                        'triple-cols': 'Triple Columns', 'grid-mosaic': 'Mosaic'
                    };
                    if (defaultTitles[layout]) btn.setAttribute('title', defaultTitles[layout]);
                }
            }
        });
    }
}

new BentoMintEditor();
