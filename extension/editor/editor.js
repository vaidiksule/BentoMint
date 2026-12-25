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
            shadowBlur: 50,
            shadowOpacity: 0.6,
            shadowOffsetX: 0,
            shadowOffsetY: 10,

            // Frame
            frameType: 'none',
            frameStyle: 'default',
            frameScale: 1.0,

            // Background
            backgroundType: 'image',
            background: 'linear-gradient(135deg, #3b82f6, #2dd4bf)',
            backgroundImage: null,
            backgroundOpacity: 1.0,

            // Export
            exportFormat: 'png',
            exportResolution: '2x', // '1x' = 1080p, '2x' = 4K

            // Zoom
            zoom: 1.0,

            // Adjustment
            slotYOffsets: {}, // Map of slotIndex -> % offset (0 to 1) or pixels
            slotXOffsets: {},
            slotZooms: {},    // Map of slotIndex -> scale (1.0 = base fit)
            slotScales: {},   // Map of slotIndex -> UI scale (1.0 = base size)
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

        // UI Updates for Plan
        const planIndicator = document.getElementById('planIndicator');
        if (planIndicator) {
            const badge = planIndicator.querySelector('.plan-badge');
            const upgradeLink = document.getElementById('upgradeLink');

            if (plan === 'pro') {
                badge.innerText = 'PRO';
                badge.style.background = 'rgba(99, 102, 241, 0.2)';
                badge.style.color = '#818cf8';
                badge.style.borderColor = 'rgba(99, 102, 241, 0.3)';
                upgradeLink.style.display = 'none';
            } else {
                badge.innerText = 'FREE';
                upgradeLink.style.display = 'flex';
            }
        }

        // Base scale for the screen (DPR) to ensure sharpness
        const screenDpr = window.devicePixelRatio || 1;
        this.renderScale = (plan === 'pro') ? Math.max(2, screenDpr) : screenDpr;

        if (this.state.userPlan === 'free') {
            this.state.showWatermark = true;
            this.state.exportResolution = '1x';
            this.state.exportFormat = 'jpeg';

            // Disable resolution selector higher than 1x
            const resSelect = document.getElementById('exportResolution');
            if (resSelect) {
                Array.from(resSelect.options).forEach(opt => {
                    if (opt.value !== '1x') {
                        opt.disabled = true;
                        if (!opt.text.includes('(PRO)')) opt.text += ' (PRO)';
                    }
                });
            }

            // Lock PNG for Free users
            const pngBtn = document.querySelector('.format-btn[data-format="png"]');
            if (pngBtn) {
                pngBtn.disabled = true;
                pngBtn.style.opacity = '0.5';
                pngBtn.title = 'PRO Feature: PNG Export';
            }

            // Disable watermark toggle
            const watermarkToggle = document.getElementById('watermark');
            if (watermarkToggle) {
                watermarkToggle.disabled = true;
                watermarkToggle.checked = true;
                watermarkToggle.parentElement.style.opacity = '0.5';
                watermarkToggle.parentElement.title = 'Upgrade to PRO to remove watermark';
            }
        }

        // Restore saved state if exists
        const saved = await chrome.storage.local.get(['editor_state', 'isNewCapture']);
        const savedState = saved.editor_state;
        const isNewCapture = saved.isNewCapture;

        if (savedState) {
            // Merge saved state (except captures and userPlan)
            const { masterImage, masterScale, sections, userPlan, ...rest } = savedState;
            Object.assign(this.state, rest);

            // New capture = Fresh start for positioning/zoom
            if (isNewCapture) {
                console.log("New capture initiated. Resetting transient state...");
                this.state.zoom = 1.0;
                this.state.slotXOffsets = {};
                this.state.slotYOffsets = {};
                this.state.slotZooms = {};
                this.state.slotScales = {};
                this.state.activeAdjustmentSlot = null;
                this.state.layout = 'single'; // Default to single layout
                this.state.canvasRatio = '16:9';

                // Clear the flag so reloads don't reset again
                chrome.storage.local.remove('isNewCapture');
            }

            // Final enforcement if Free
            if (this.state.userPlan === 'free') {
                this.state.showWatermark = true;
                this.state.exportFormat = 'jpeg';
                this.state.exportResolution = '1x';
            }

            // Load background image if it was saved
            if (this.state.backgroundType === 'image' && this.state.backgroundUrl) {
                try {
                    const bgImg = await this.loadImage(this.state.backgroundUrl);
                    this.state.backgroundImage = bgImg;
                } catch (e) {
                    console.warn('Saved bg image failed to load', e);
                }
            }

            this.syncUItoState();
            this.render();
        } else {
            // Load default background image only if no saved state
            try {
                const bgImg = await this.loadImage('../assets/backgrounds/gradientBg-1.jpg');
                this.state.backgroundImage = bgImg;
                this.state.backgroundType = 'image';
                this.state.backgroundUrl = '../assets/backgrounds/gradientBg-1.jpg';
            } catch (e) {
                console.warn('Default bg image failed to load', e);
            }
        }

        // Load logo for watermark
        try {
            this.logoImg = await this.loadImage('../icons/icon128.png');
        } catch (e) {
            console.warn('Logo failed to load', e);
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
        this.syncUItoState();
    }

    bindEvents() {
        // --- Tabs ---
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                btn.classList.add('active');
                const tabId = `tab-${btn.dataset.tab}`;
                const content = document.getElementById(tabId);
                if (content) content.classList.add('active');
                this.state.activeTab = btn.dataset.tab;
                this.saveState();
            });
        });

        // --- Layout Grid ---
        document.querySelectorAll('.layout-grid .grid-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.classList.contains('layout-disabled')) return;

                // PRO locking logic
                if (btn.dataset.pro === 'true' && this.state.userPlan === 'free') {
                    this.showUpgradeModal();
                    btn.classList.add('shake');
                    setTimeout(() => btn.classList.remove('shake'), 400);
                    return;
                }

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
                // Check if LOCKED for free users
                if (btn.dataset.pro === 'true' && this.state.userPlan === 'free') {
                    this.showUpgradeModal();
                    return;
                }

                this.state.backgroundType = 'image';
                const url = btn.dataset.bgUrl;

                // Update active state
                document.querySelectorAll('.color-grid .color-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.color-grid .image-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                this.state.backgroundType = 'image';
                this.state.backgroundUrl = url;
                this.saveState();

                try {
                    const img = await this.loadImage(url);
                    this.state.backgroundImage = img;
                    this.render();
                } catch (err) {
                    console.error("Failed to load bg image", err);
                }
            });
        });

        // --- Modals & Upgrades ---
        const upgradeLink = document.getElementById('upgradeLink');
        const upgradeModal = document.getElementById('upgradeModal');
        const closeModal = document.getElementById('closeModal');
        const upgradeSubmitBtn = document.getElementById('upgradeSubmitBtn');

        if (upgradeLink) upgradeLink.onclick = () => chrome.tabs.create({ url: 'https://bentomint.dev/screenshots/#pricing' });
        if (closeModal) closeModal.onclick = () => upgradeModal.classList.remove('active');
        if (upgradeModal) {
            upgradeModal.addEventListener('click', (e) => {
                if (e.target === upgradeModal) {
                    upgradeModal.classList.remove('active');
                }
            });
        }
        if (upgradeSubmitBtn) {
            upgradeSubmitBtn.addEventListener('click', () => {
                console.log("Redirecting to pricing...");
                chrome.tabs.create({ url: 'https://bentomint.dev/screenshots/#pricing' });
            });
        }

        // --- Resets (Double Click) ---
        const opacityInput = document.getElementById('backgroundOpacityInput');
        if (opacityInput) {
            opacityInput.addEventListener('dblclick', () => {
                opacityInput.value = 100;
                this.state.backgroundOpacity = 1.0;
                this.render();
            });
        }

        const shadowInput = document.getElementById('shadowBlurInput');
        if (shadowInput) {
            shadowInput.addEventListener('dblclick', () => {
                shadowInput.value = 50;
                this.state.shadowBlur = 50;
                this.render();
            });
        }

        // --- Sliders & Inputs ---
        document.getElementById('paddingInput').addEventListener('input', (e) => {
            this.state.padding = parseInt(e.target.value);
            this.render();
        });

        document.getElementById('radiusInput').addEventListener('input', (e) => {
            this.state.borderRadius = parseInt(e.target.value);
            this.syncUItoState(); // To update active preset
            this.render();
        });

        document.querySelectorAll('.radius-grid .grid-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const r = parseInt(btn.dataset.radius);
                this.state.borderRadius = r;
                this.syncUItoState();
                this.render();
            });
        });

        document.getElementById('shadowBlurInput').addEventListener('input', (e) => {
            this.state.shadowBlur = parseInt(e.target.value);
            this.render();
        });

        document.getElementById('shadowOpacityInput').addEventListener('input', (e) => {
            this.state.shadowOpacity = parseInt(e.target.value) / 100;
            this.render();
        });

        const offsetX = document.getElementById('shadowOffsetX');
        const offsetY = document.getElementById('shadowOffsetY');

        offsetX.addEventListener('input', (e) => {
            this.state.shadowOffsetX = parseInt(e.target.value) || 0;
            this.render();
        });
        offsetY.addEventListener('input', (e) => {
            this.state.shadowOffsetY = parseInt(e.target.value) || 0;
            this.render();
        });

        // Setup scrubbers for X/Y
        this.setupScrubber('shadowOffsetX', 'shadowOffsetX');
        this.setupScrubber('shadowOffsetY', 'shadowOffsetY');

        document.getElementById('watermark').addEventListener('change', (e) => {
            this.state.showWatermark = e.target.checked;
            this.render();
        });

        document.getElementById('bgColor').addEventListener('input', (e) => {
            this.state.backgroundType = 'solid';
            this.state.background = e.target.value;
            const textInput = document.getElementById('colorText');
            if (textInput) textInput.value = e.target.value.toUpperCase();
            this.render();
        });

        const colorText = document.getElementById('colorText');
        if (colorText) {
            colorText.addEventListener('input', (e) => {
                const val = e.target.value;
                if (/^#[0-9A-F]{6}$/i.test(val)) {
                    this.state.backgroundType = 'solid';
                    this.state.background = val;
                    document.getElementById('bgColor').value = val;
                    this.render();
                }
            });
        }

        const bgOpacityIn = document.getElementById('backgroundOpacityInput');
        if (bgOpacityIn) {
            bgOpacityIn.addEventListener('input', (e) => {
                this.state.backgroundOpacity = parseInt(e.target.value) / 100;
                this.render();
            });
            bgOpacityIn.addEventListener('dblclick', () => {
                this.state.backgroundOpacity = 1.0;
                bgOpacityIn.value = 100;
                this.render();
            });
        }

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
        document.querySelectorAll('.format-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                if (btn.disabled) {
                    this.showUpgradeModal();
                    return;
                }
                this.state.exportFormat = btn.dataset.format;
                document.querySelectorAll('.format-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });

        // --- Export Resolution ---
        const exportResSelect = document.getElementById('exportResolution');
        if (exportResSelect) {
            exportResSelect.addEventListener('change', (e) => {
                if (e.target.value === '2x' && this.state.userPlan === 'free') {
                    this.showUpgradeModal();
                    e.target.value = '1x';
                    return;
                }
                this.state.exportResolution = e.target.value;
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

        const resetBtn = document.getElementById('resetScaling');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (this.state.activeAdjustmentSlot) {
                    const id = this.state.activeAdjustmentSlot;
                    delete this.state.slotScales[id];
                    delete this.state.slotXOffsets[id];
                    delete this.state.slotYOffsets[id];
                    delete this.state.slotZooms[id];
                    this.render();
                }
            });
        }

        // --- Slot Adjustment ---
        this.container.addEventListener('dblclick', (e) => {
            const slot = this.getSlotAtEvent(e);
            if (slot) {
                if (this.state.activeAdjustmentSlot === slot.id) {
                    this.state.activeAdjustmentSlot = null;
                    this.container.style.cursor = 'default';
                } else {
                    this.state.activeAdjustmentSlot = slot.id;
                    this.container.style.cursor = 'grab';
                }
                this.render();
            }
        });

        let isDragging = false;
        let isResizing = false;
        let startX = 0, startY = 0;
        let startOffX = 0, startOffY = 0;
        let startScale = 1.0;

        this.container.addEventListener('mousedown', (e) => {
            const slot = this.getSlotAtEvent(e);

            if (this.state.activeAdjustmentSlot) {
                if (slot && slot.id === this.state.activeAdjustmentSlot) {
                    // PRO Check for resizing
                    if (this.isResizeHandleHit(e, slot)) {
                        isResizing = true;
                        this.container.style.cursor = 'nwse-resize';
                        startX = e.clientX;
                        startY = e.clientY;
                        startScale = this.state.slotScales[slot.id] || 1.0;
                    } else {
                        isDragging = true;
                        this.container.style.cursor = 'grabbing';
                        startX = e.clientX;
                        startY = e.clientY;
                        startOffX = this.state.slotXOffsets[slot.id] || 0;
                        startOffY = this.state.slotYOffsets[slot.id] || 0;
                    }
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
            if (!this.state.activeAdjustmentSlot) return;

            if (isDragging) {
                const dx = (e.clientX - startX) / this.state.zoom * 1.2;
                const dy = (e.clientY - startY) / this.state.zoom * 1.2;

                const slot = this.state.currentSlots.find(s => s.id === this.state.activeAdjustmentSlot);
                if (slot) {
                    const imgScale = slot.op.dw / slot.op.sw;
                    this.state.slotXOffsets[this.state.activeAdjustmentSlot] = startOffX - (dx / imgScale);
                    this.state.slotYOffsets[this.state.activeAdjustmentSlot] = startOffY - (dy / imgScale);
                    this.render();
                }
            } else if (isResizing) {
                const dy = (e.clientY - startY) / this.state.zoom;
                const dx = (e.clientX - startX) / this.state.zoom;

                // Uniform scaling based on average movement (Lower sensitivity)
                const delta = (dx + dy) / 1000;
                let newScale = startScale + delta;

                // Limit: 0.5x to 2.5x
                newScale = Math.max(0.5, Math.min(2.5, newScale));

                this.state.slotScales[this.state.activeAdjustmentSlot] = newScale;
                this.render();
            }
        });

        window.addEventListener('mouseup', () => {
            if (isDragging || isResizing) {
                isDragging = false;
                isResizing = false;
                if (this.state.activeAdjustmentSlot) {
                    this.container.style.cursor = 'grab';
                } else {
                    this.container.style.cursor = 'default';
                }
            }
        });

        // Zoom with wheel
        this.container.addEventListener('wheel', (e) => {
            if (!this.state.activeAdjustmentSlot) return;

            const slot = this.getSlotAtEvent(e);
            if (slot && slot.id === this.state.activeAdjustmentSlot) {
                e.preventDefault();
                const delta = -e.deltaY;
                const zoomSpeed = 0.0025; // Increased from 0.001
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

    showUpgradeModal() {
        const modal = document.getElementById('upgradeModal');
        if (modal) {
            modal.classList.add('active');
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
    }

    syncUItoState() {
        // Sync values to inputs based on current state
        const controls = {
            'padding': 'paddingInput',
            'borderRadius': 'radiusInput',
            'shadowBlur': 'shadowBlurInput',
            'shadowOffsetX': 'shadowOffsetX',
            'shadowOffsetY': 'shadowOffsetY',
            'frameScale': 'frameScaleInput',
            'backgroundOpacity': 'backgroundOpacityInput'
        };

        for (const [stateKey, elId] of Object.entries(controls)) {
            const el = document.getElementById(elId);
            if (el) {
                let val = this.state[stateKey];
                if (stateKey === 'backgroundOpacity') val *= 100;
                if (stateKey === 'shadowOpacity') val *= 100;
                el.value = val;
            }
        }

        const shadowOpacityIn = document.getElementById('shadowOpacityInput');
        if (shadowOpacityIn) shadowOpacityIn.value = this.state.shadowOpacity * 100;

        // Radius presets
        document.querySelectorAll('.radius-grid .grid-btn').forEach(btn => {
            if (parseInt(btn.dataset.radius) === this.state.borderRadius) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        if (document.getElementById('canvasRatio')) document.getElementById('canvasRatio').value = this.state.canvasRatio;

        // Sync Tab
        if (this.state.activeTab) {
            const tabBtn = document.querySelector(`.tab-btn[data-tab="${this.state.activeTab}"]`);
            if (tabBtn) {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                tabBtn.classList.add('active');
                const tabContent = document.getElementById(`tab-${this.state.activeTab}`);
                if (tabContent) tabContent.classList.add('active');
            }
        }

        // Sync Layout Selection
        // Sync Layout Selection
        document.querySelectorAll('.layout-grid .grid-btn').forEach(btn => {
            // Apply PRO lock UI
            if (btn.dataset.pro === 'true' && this.state.userPlan === 'free') {
                btn.classList.add('pro-locked');
            } else {
                btn.classList.remove('pro-locked');
            }

            if (btn.dataset.layout === this.state.layout) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Sync Browser Frame
        document.querySelectorAll('.browser-grid .grid-btn').forEach(btn => {
            if (btn.dataset.frame === this.state.frameType) {
                btn.classList.add('active');
                const frameSizeGroup = document.getElementById('frameSizeGroup');
                if (frameSizeGroup) {
                    frameSizeGroup.style.display = btn.dataset.frame === 'none' ? 'none' : 'flex';
                }
            } else {
                btn.classList.remove('active');
            }
        });

        // Sync Style Selection
        document.querySelectorAll('.style-grid .grid-btn').forEach(btn => {
            if (btn.dataset.style === this.state.frameStyle) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Sync Background Selection
        document.querySelectorAll('.color-grid .image-btn').forEach(btn => {
            // Apply PRO lock UI
            if (btn.dataset.pro === 'true' && this.state.userPlan === 'free') {
                btn.classList.add('pro-locked');
            } else {
                btn.classList.remove('pro-locked');
            }

            if (this.state.backgroundType === 'image') {
                if (btn.dataset.bgUrl === this.state.backgroundUrl) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            } else {
                btn.classList.remove('active');
            }
        });

        if (this.state.backgroundType !== 'image') {
            document.querySelectorAll('.color-grid .color-btn').forEach(btn => {
                if (btn.dataset.bg === this.state.background) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
        }

        // Sync Format Buttons
        document.querySelectorAll('.format-btn').forEach(btn => {
            if (btn.dataset.format === this.state.exportFormat) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        if (document.getElementById('exportResolution')) document.getElementById('exportResolution').value = this.state.exportResolution;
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

        // Check slots in REVERSE order so foreground elements are hit-tested first
        return this.state.currentSlots.findLast(s =>
            s.slideIndex === slideIndex &&
            x >= s.x && x <= s.x + s.w &&
            y >= s.y && y <= s.y + s.h
        );
    }

    isResizeHandleHit(e, slot) {
        if (!slot || this.state.userPlan !== 'pro') return false;

        const canvas = e.target.closest('canvas');
        if (!canvas) return false;

        const rect = canvas.getBoundingClientRect();
        const logicW = canvas.width / this.renderScale;
        const scale = logicW / rect.width;

        const x = (e.clientX - rect.left) * scale;
        const y = (e.clientY - rect.top) * scale;

        const hitArea = 35;

        // Check all 4 corners
        const corners = [
            { cx: slot.x, cy: slot.y },              // Top Left
            { cx: slot.x + slot.w, cy: slot.y },     // Top Right
            { cx: slot.x, cy: slot.y + slot.h },     // Bot Left
            { cx: slot.x + slot.w, cy: slot.y + slot.h } // Bot Right
        ];

        return corners.some(c => {
            const dx = Math.abs(x - c.cx);
            const dy = Math.abs(y - c.cy);
            return dx < hitArea && dy < hitArea;
        });
    }

    setupScrubber(labelId, stateKey) {
        // Find the label span (X or Y) next to the input
        const input = document.getElementById(labelId);
        if (!input) return;
        const label = input.previousElementSibling;
        if (!label) return;

        let isDragging = false;
        let startX = 0;
        let startVal = 0;

        label.addEventListener('mousedown', (e) => {
            isDragging = true;
            startX = e.clientX;
            startVal = this.state[stateKey];
            document.body.style.cursor = 'ew-resize';
            e.preventDefault();
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const dx = Math.round((e.clientX - startX) / 2);
            const newVal = startVal + dx;
            input.value = newVal;
            this.state[stateKey] = newVal;
            this.render();
        });

        window.addEventListener('mouseup', () => {
            if (isDragging) {
                isDragging = false;
                document.body.style.cursor = 'default';
                this.saveState();
            }
        });
    }

    setZoom(z) {
        this.state.zoom = Math.max(0.3, Math.min(3.0, z));
        this.container.style.transform = `scale(${this.state.zoom})`;
        this.container.style.transformOrigin = 'top center';
        const label = document.getElementById('zoomLabel');
        if (label) label.textContent = `${Math.round(this.state.zoom * 100)}%`;
    }

    updateGridSelection(selector, activeBtn) {
        if (selector) {
            document.querySelectorAll(`${selector} .grid-btn`).forEach(b => b.classList.remove('active'));
        } else {
            // If selector is null, find parent or siblings
            const parent = activeBtn.parentElement;
            if (parent) parent.querySelectorAll('.grid-btn, .image-btn').forEach(b => b.classList.remove('active'));
        }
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
                    // 4 corner windows meeting in the middle, center focus window on top
                    const sideW = W * 0.45;
                    const sideH = H * 0.45;
                    const centerW = W * 0.6;
                    const centerH = H * 0.6;

                    return [
                        { x: P, y: P, w: sideW, h: sideH, sourceIdx: 1 },           // Top Left
                        { x: P + W - sideW, y: P, w: sideW, h: sideH, sourceIdx: 2 }, // Top Right
                        { x: P, y: P + H - sideH, w: sideW, h: sideH, sourceIdx: 3 }, // Bot Left
                        { x: P + W - sideW, y: P + H - sideH, w: sideW, h: sideH, sourceIdx: 4 }, // Bot Right
                        { x: P + (W - centerW) / 2, y: P + (H - centerH) / 2, w: centerW, h: centerH, sourceIdx: 0 } // Center Focus (FRONT)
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

                case 'stack-focus': {
                    const centerW = W * 0.5;
                    const sideW = W * 0.35;
                    const centerH = H * 0.75;
                    const sideH = H * 0.55;
                    const sideOverlap = sideW * 0.45; // Adjusted overlap for balanced look

                    return [
                        { x: P + (W - centerW) / 2 - (sideW - sideOverlap), y: P + (H - sideH) / 2, w: sideW, h: sideH, sourceIdx: 1 }, // Left (Back)
                        { x: P + (W - centerW) / 2 + (centerW - sideOverlap), y: P + (H - sideH) / 2, w: sideW, h: sideH, sourceIdx: 2 }, // Right (Back)
                        { x: P + (W - centerW) / 2, y: P + (H - centerH) / 2, w: centerW, h: centerH, sourceIdx: 0 } // Center (Front)
                    ];
                }

                case 'overlap-stack': {
                    const winW = W * 0.7;
                    const winH = H * 0.7;
                    return [
                        { x: P + W - winW, y: P + H - winH, w: winW, h: winH, sourceIdx: 1 }, // Back
                        { x: P, y: P, w: winW, h: winH, sourceIdx: 0 } // Front
                    ];
                }

                case 'overlap-stack-2': {
                    const winW = W * 0.7;
                    const winH = H * 0.7;
                    return [
                        { x: P, y: P, w: winW, h: winH, sourceIdx: 1 }, // Back
                        { x: P + W - winW, y: P + H - winH, w: winW, h: winH, sourceIdx: 0 } // Front
                    ];
                }

                case 'split-70-30': {
                    const lw = W * 0.7 - gap / 2;
                    const rw = W * 0.3 - gap / 2;
                    return [{ x: P, y: P, w: lw, h: H }, { x: P + lw + gap, y: P, w: rw, h: H }];
                }

                case 'split-30-70': {
                    const lw = W * 0.3 - gap / 2;
                    const rw = W * 0.7 - gap / 2;
                    return [{ x: P, y: P, w: lw, h: H }, { x: P + lw + gap, y: P, w: rw, h: H }];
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

                case 'cascade-three': {
                    const winW = W * 0.65, winH = H * 0.65;
                    const step = Math.min(W, H) * 0.12;
                    return [
                        { x: P + step * 2, y: P + step * 2, w: winW, h: winH, sourceIdx: 2 }, // Back
                        { x: P + step, y: P + step, w: winW, h: winH, sourceIdx: 1 },        // Mid
                        { x: P, y: P, w: winW, h: winH, sourceIdx: 0 }                      // Front
                    ];
                }

                case 'floating-card': {
                    const cardW = W * 0.5, cardH = H * 0.5;
                    return [
                        { x: P, y: P, w: W, h: H, sourceIdx: 1 }, // Background
                        { x: P + (W - cardW) / 2, y: P + (H - cardH) / 2, w: cardW, h: cardH, sourceIdx: 0 } // Floating Card
                    ];
                }

                case 'side-peek': {
                    const mainW = W * 0.85, mainH = H * 0.9;
                    const peekW = W * 0.35, peekH = H * 0.8;
                    return [
                        { x: P, y: P + (H - peekH) / 2, w: peekW, h: peekH, sourceIdx: 1 }, // Peek (Back)
                        { x: P + W - mainW, y: P + (H - mainH) / 2, w: mainW, h: mainH, sourceIdx: 0 } // Main (Front)
                    ];
                }

                default:
                    return [{ x: P, y: P, w: W, h: H }];
            }
        };

        const rawSlots = getSlots();
        const slots = rawSlots.map((s, idx) => {
            const combinedId = `0-${idx}`;
            const sc = this.state.slotScales[combinedId] || 1.0;
            if (sc === 1.0) return s;

            // Scale from center
            const newW = s.w * sc;
            const newH = s.h * sc;
            return {
                ...s,
                x: s.x + (s.w - newW) / 2,
                y: s.y + (s.h - newH) / 2,
                w: newW,
                h: newH
            };
        });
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
                for (let i = 0; i < chunks; i++) {
                    const sy = Math.floor(i * (imgH / chunks));
                    const nextSy = Math.floor((i + 1) * (imgH / chunks));
                    const sh = nextSy - sy;

                    const visualH = sh * (availW / imgW);
                    slides.push([
                        { sx: 0, sy: sy, sw: imgW, sh: sh, dx: Math.round(scaledPadding), dy: Math.round(scaledPadding), dw: Math.round(availW), dh: Math.round(visualH + headerH) }
                    ]);
                }
            }
        } else {
            // ─── ASPECT-CORRECT SLOT FILLING ────────────────────────
            const slideOps = [];

            // Pre-calculate natural source Y positions for all slots
            const sourceYMap = [];
            let tempY = 0;
            for (let i = 0; i < slots.length; i++) {
                const s = slots[i];
                const sH = Math.max(1, s.h - headerH);
                sourceYMap.push(tempY);
                tempY += (imgW / (s.w / sH));
            }

            for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
                const slot = slots[slotIdx];
                const sourceIdx = slot.sourceIdx !== undefined ? slot.sourceIdx : slotIdx;
                const naturalSourceY = sourceYMap[sourceIdx] || 0;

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
                let sy = naturalSourceY;
                let sx = (imgW - sw) / 2;

                // 4. Apply Custom Offsets
                const offX = this.state.slotXOffsets[combinedIndex] || 0;
                const offY = this.state.slotYOffsets[combinedIndex] || 0;
                sx += offX;
                sy += offY;

                // 5. Hard clamp to prevent scrolling past image boundaries
                const clampedSx = Math.max(0, Math.min(imgW - sw, sx));
                const clampedSy = Math.max(0, Math.min(imgH - sh, sy));

                // Synchronize state offsets with clamped values to prevent "dead zones" when dragging
                if (sx !== clampedSx) this.state.slotXOffsets[combinedIndex] = clampedSx - (imgW - sw) / 2;
                if (sy !== clampedSy) this.state.slotYOffsets[combinedIndex] = clampedSy - naturalSourceY;

                sx = clampedSx;
                sy = clampedSy;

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

        // Sync Reset Scaling button visibility
        const resetBtn = document.getElementById('resetScaling');
        if (resetBtn) {
            resetBtn.style.display = this.state.activeAdjustmentSlot ? 'block' : 'none';
        }

        // Save progress to storage
        this.saveState();
    }

    async saveState() {
        // Don't save large binary images in state storage
        const { masterImage, backgroundImage, generatedCanvases, ...serializable } = this.state;
        chrome.storage.local.set({ 'editor_state': serializable });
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
            const sW = Math.round(contentW * this.renderScale);
            const sH = Math.round(contentH * this.renderScale);
            slice.width = sW;
            slice.height = sH;
            const sCtx = slice.getContext('2d');
            sCtx.imageSmoothingEnabled = true;
            sCtx.imageSmoothingQuality = 'high';

            this.drawWrappedSource(sCtx, sourceImg, Math.round(op.sx), Math.round(op.sy), Math.round(op.sw), Math.round(op.sh), Math.round(contentW * this.renderScale), Math.round(contentH * this.renderScale));
            this.drawWindow(Math.round(op.dx), Math.round(op.dy), Math.round(op.dw), Math.round(op.dh), slice, ctx, op.id, 1);
        }

        // 3. Watermark
        if (this.state.showWatermark) {
            this.drawWatermark(w, h, ctx, resScale);
        }

        this.container.appendChild(canvas);
        this.state.generatedCanvases.push(canvas);
    }

    drawWatermark(w, h, ctx, resScale) {
        // Enforce watermark for FREE users
        if (!this.state.showWatermark && this.state.userPlan !== 'free') return;

        ctx.save();
        ctx.globalAlpha = 0.49;
        const brand = "BentoMint";
        const fontSize = Math.round(22 * resScale);
        ctx.font = `600 ${fontSize}px Inter, -apple-system, sans-serif`;

        const brandW = ctx.measureText(brand).width;
        const logoSize = Math.round(30 * resScale);
        const gap = Math.round(10 * resScale);
        const totalW = logoSize + gap + brandW;

        const margin = 28 * resScale;
        const cx = w - totalW - margin;
        // Align logo and text vertically
        const cy = h - logoSize - margin;

        // Glow / Drop shadow
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
        ctx.shadowBlur = 12 * resScale;
        ctx.shadowOffsetY = 2 * resScale;

        // Draw logo (ICON128PNG)
        if (this.logoImg) {
            ctx.drawImage(this.logoImg, cx, cy, logoSize, logoSize);
        }

        // Draw brand name
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.textBaseline = 'alphabetic'; // Use alphabetic for better control with Inter
        ctx.textAlign = 'left';

        // Manual vertical centering for the text:
        // Logo is logoSize tall. Text has fontSize. 
        // We want the baseline of the text to be at a position that centers it.
        // Approx: cy + logoSize/2 + fontSize/3 (v-offset for baseline)
        ctx.fillText(brand, cx + logoSize + gap, cy + (logoSize * 0.82));

        ctx.restore();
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
        const { background, backgroundType, backgroundImage, backgroundOpacity = 1.0 } = this.state;
        ctx.save();
        ctx.globalAlpha = backgroundOpacity;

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
        ctx.restore();
    }

    getHeaderHeight() {
        const { frameType, frameScale } = this.state;
        if (frameType === 'none') return 0;
        const baseH = (frameType.includes('chrome')) ? 60 : 48;
        return baseH * (frameScale || 1);
    }

    drawWindow(x, y, w, h, content, ctx, slotId = null, styleScale = 1) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const { borderRadius, shadowBlur, shadowOpacity, shadowOffsetX, shadowOffsetY, frameType, frameStyle, frameScale = 1, activeAdjustmentSlot } = this.state;
        const isActive = slotId && slotId === activeAdjustmentSlot;

        const scaledBR = borderRadius * styleScale;
        const scaledBlur = shadowBlur * styleScale;
        const scaledOffX = shadowOffsetX * styleScale;
        const scaledOffY = shadowOffsetY * styleScale;

        // Shadow
        ctx.save();
        if (isActive) {
            // Stronger shadow and glow for active slot
            ctx.shadowColor = 'rgba(99, 102, 241, 0.8)';
            ctx.shadowBlur = 40 * styleScale;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
        } else {
            ctx.shadowColor = `rgba(0,0,0, ${shadowOpacity})`;
            ctx.shadowBlur = scaledBlur;
            ctx.shadowOffsetX = scaledOffX;
            ctx.shadowOffsetY = scaledOffY;
        }

        this.roundRect(ctx, x, y, w, h, scaledBR);
        ctx.fillStyle = '#1e1e1e';
        ctx.fill();
        ctx.restore();

        // Active Border
        if (isActive) {
            ctx.save();
            this.roundRect(ctx, x, y, w, h, scaledBR);
            ctx.strokeStyle = '#6366f1';
            ctx.lineWidth = 4 * styleScale;
            ctx.stroke();
            ctx.restore();
        }

        // Style Effects (Glow)
        if (frameStyle === 'glow' && !isActive) {
            ctx.save();
            ctx.shadowColor = 'rgba(99, 102, 241, 0.5)';
            ctx.shadowBlur = 40 * styleScale;
            this.roundRect(ctx, x, y, w, h, scaledBR);
            ctx.strokeStyle = 'rgba(99, 102, 241, 0.5)';
            ctx.lineWidth = 3 * styleScale;
            ctx.stroke();
            ctx.restore();
        }

        // Container Fill (Background for the whole window)
        ctx.save();
        this.roundRect(ctx, x, y, w, h, scaledBR);
        ctx.clip();
        ctx.fillStyle = (frameType !== 'none' && frameType.includes('dark')) ? '#1e1e1e' : '#fff';
        ctx.fillRect(x, y, w, h);
        ctx.restore();

        // Header
        const headerH = this.getHeaderHeight() * styleScale;
        if (headerH > 0) {
            ctx.save();
            // Use full window path for clipping to ensure top corners match perfectly
            this.roundRect(ctx, x, y, w, h, scaledBR);
            ctx.clip();

            // Draw Header Background
            ctx.fillStyle = (frameType.includes('dark')) ? '#2d2d2d' : '#f1f3f5';
            ctx.fillRect(x, y, w, headerH);

            // Subtle separator line
            ctx.fillStyle = (frameType.includes('dark')) ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
            ctx.fillRect(x, y + headerH - (1 * styleScale), w, 1 * styleScale);

            const dotSize = 8 * frameScale * styleScale;
            const dotGap = 30 * frameScale * styleScale;
            const startX = x + (20 * frameScale * styleScale);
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
        this.roundRect(ctx, x, y, w, h, scaledBR);
        ctx.clip();
        if (h > headerH) {
            ctx.drawImage(
                content,
                Math.round(x), Math.round(y + headerH),
                Math.round(w), Math.round(h - headerH)
            );
        }

        if (frameStyle === 'glass') {
            this.roundRect(ctx, x, y, w, h, scaledBR);
            ctx.strokeStyle = 'rgba(255,255,255,0.1)';
            ctx.lineWidth = 2 * styleScale;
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
            this.roundRect(ctx, x, y, w, h, scaledBR);
            ctx.strokeStyle = (frameType.includes('dark') || frameStyle === 'glow')
                ? 'rgba(255,255,255,0.12)'
                : 'rgba(0,0,0,0.08)';
            ctx.lineWidth = 1 * styleScale;
            ctx.stroke();
            ctx.restore();
        }

        // 5. Draw Resize Handles if active (PRO only)
        if (isActive && this.state.userPlan === 'pro') {
            this.drawResizeHandle(ctx, x, y, w, h, 'br');
            this.drawResizeHandle(ctx, x, y, w, h, 'bl');
            this.drawResizeHandle(ctx, x, y, w, h, 'tr');
            this.drawResizeHandle(ctx, x, y, w, h, 'tl');
        }

        ctx.restore();
    }

    drawResizeHandle(ctx, x, y, w, h, corner) {
        ctx.save();
        const size = 22;

        switch (corner) {
            case 'tl': ctx.translate(x, y); ctx.rotate(Math.PI); break;
            case 'tr': ctx.translate(x + w, y); ctx.rotate(-Math.PI / 2); break;
            case 'bl': ctx.translate(x, y + h); ctx.rotate(Math.PI / 2); break;
            case 'br': ctx.translate(x + w, y + h); break;
        }

        // Triangular handle corner
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-size, 0);
        ctx.lineTo(0, -size);
        ctx.closePath();

        ctx.fillStyle = '#6366f1';
        ctx.shadowColor = 'rgba(0,0,0,0.4)';
        ctx.shadowBlur = 8;
        ctx.fill();

        // Grip lines
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-6, -3); ctx.lineTo(-3, -6);
        ctx.moveTo(-11, -3); ctx.lineTo(-3, -11);
        ctx.moveTo(-16, -3); ctx.lineTo(-3, -16);
        ctx.stroke();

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
        const { exportFormat, exportResolution, userPlan } = this.state;

        // Final guard for Pro features
        let finalRes = exportResolution;
        if (userPlan === 'free' && finalRes !== '1x' && finalRes !== '0.5x') {
            this.showUpgradeModal();
            return;
        }

        const exportScale = (finalRes === '2x' || finalRes === '4k') ? 2 : 1;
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
        const rawSlots = this._getSlotsForDimensions(layout, P, W, H, gap);
        const slots = rawSlots.map((s, idx) => {
            const sc = this.state.slotScales[`0-${idx}`] || 1.0;
            if (sc === 1.0) return s;
            const newW = s.w * sc;
            const newH = s.h * sc;
            return {
                ...s,
                x: s.x + (s.w - newW) / 2,
                y: s.y + (s.h - newH) / 2,
                w: newW,
                h: newH
            };
        });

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
            // ─── ASPECT-CORRECT SLOT FILLING ────────────────────────
            const slideOps = [];

            // Pre-calculate natural source Y positions for all slots
            for (let i = 0; i < slots.length; i++) {
                const s = slots[i];
                const sH = Math.max(1, s.h - headerH);
                sourceYMap.push(tempY);
                tempY += (imgW / (s.w / sH));
            }

            for (let slotIdx = 0; slotIdx < slots.length; slotIdx++) {
                const slot = slots[slotIdx];
                const sourceIdx = slot.sourceIdx !== undefined ? slot.sourceIdx : slotIdx;
                const naturalSourceY = sourceYMap[sourceIdx] || 0;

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
                let sy = naturalSourceY;
                let sx = (imgW - sw) / 2;

                // 4. Apply Custom Offsets
                const offX = this.state.slotXOffsets[combinedIndex] || 0;
                const offY = this.state.slotYOffsets[combinedIndex] || 0;
                sx += offX;
                sy += offY;

                // 5. Clamp to prevent empty borders
                sx = Math.max(0, Math.min(imgW - sw, sx));
                sy = Math.max(0, Math.min(imgH - sh, sy));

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
                    this.drawWindow(op.dx, op.dy, op.dw, op.dh, slice, ctx, null, exportScale);
                }
            }

            if (this.state.showWatermark) {
                this.drawWatermark(OUT_W, OUT_H, ctx, exportScale);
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
            case 'center-focus': {
                const sW = W * 0.45, sH = H * 0.45, cW = W * 0.6, cH = H * 0.6;
                return [
                    { x: P, y: P, w: sW, h: sH },
                    { x: P + W - sW, y: P, w: sW, h: sH },
                    { x: P, y: P + H - sH, w: sW, h: sH },
                    { x: P + W - sW, y: P + H - sH, w: sW, h: sH },
                    { x: P + (W - cW) / 2, y: P + (H - cH) / 2, w: cW, h: cH }
                ];
            }
            case 'stack-focus': {
                const cW = W * 0.5, sW = W * 0.35, cH = H * 0.75, sH = H * 0.55, oL = sW * 0.45;
                return [
                    { x: P + (W - cW) / 2 - (sW - oL), y: P + (H - sH) / 2, w: sW, h: sH },
                    { x: P + (W - cW) / 2 + (cW - oL), y: P + (H - sH) / 2, w: sW, h: sH },
                    { x: P + (W - cW) / 2, y: P + (H - cH) / 2, w: cW, h: cH }
                ];
            }
            case 'overlap-stack': { const wW = W * 0.7, wH = H * 0.7; return [{ x: P + W - wW, y: P + H - wH, w: wW, h: wH }, { x: P, y: P, w: wW, h: wH }]; }
            case 'overlap-stack-2': { const wW = W * 0.7, wH = H * 0.7; return [{ x: P, y: P, w: wW, h: wH }, { x: P + W - wW, y: P + H - wH, w: wW, h: wH }]; }
            case 'split-70-30': { const lw = W * 0.7 - gap / 2, rw = W * 0.3 - gap / 2; return [{ x: P, y: P, w: lw, h: H }, { x: P + lw + gap, y: P, w: rw, h: H }]; }
            case 'split-30-70': { const lw = W * 0.3 - gap / 2, rw = W * 0.7 - gap / 2; return [{ x: P, y: P, w: lw, h: H }, { x: P + lw + gap, y: P, w: rw, h: H }]; }
            case 'grid-mosaic': { const lw = W * 0.55 - gap / 2, rw = W * 0.45 - gap / 2, rh = (H - gap * 2) / 3; return [{ x: P, y: P, w: lw, h: H }, { x: P + lw + gap, y: P, w: rw, h: rh }, { x: P + lw + gap, y: P + rh + gap, w: rw, h: rh }, { x: P + lw + gap, y: P + rh * 2 + gap * 2, w: rw, h: rh }]; }
            case 'cascade-three': {
                const wW = W * 0.65, wH = H * 0.65, s = Math.min(W, H) * 0.12;
                return [{ x: P + s * 2, y: P + s * 2, w: wW, h: wH }, { x: P + s, y: P + s, w: wW, h: wH }, { x: P, y: P, w: wW, h: wH }];
            }
            case 'floating-card': { const cW = W * 0.5, cH = H * 0.5; return [{ x: P, y: P, w: W, h: H }, { x: P + (W - cW) / 2, y: P + (H - cH) / 2, w: cW, h: cH }]; }
            case 'side-peek': { const mW = W * 0.85, mH = H * 0.9, pW = W * 0.35, pH = H * 0.8; return [{ x: P, y: P + (H - pH) / 2, w: pW, h: pH }, { x: P + W - mW, y: P + (H - mH) / 2, w: mW, h: mH }]; }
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
            'center-focus', 'triple-cols', 'stack-focus', 'overlap-stack',
            'overlap-stack-2', 'split-70-30', 'split-30-70', 'grid-mosaic',
            'cascade-three', 'floating-card', 'side-peek'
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
                // Remove disabling — we now repeat the image if it's too short
                btn.classList.remove('layout-disabled');
                const defaultTitles = {
                    'single': 'Single', 'double-h': 'Split Horizontal', 'double-v': 'Split Vertical',
                    'grid-2x2': 'Grid 2×2', 'left-focus': 'Bento Left', 'right-focus': 'Bento Right',
                    'bento-mixed': 'Bento Mixed', 'hero-grid': 'Hero + Grid', 'center-focus': 'Center Focus',
                    'triple-cols': 'Triple Columns', 'stack-focus': 'Stack Focus',
                    'overlap-stack': 'Overlap Stack', 'overlap-stack-2': 'Overlap Stack 2',
                    'split-70-30': 'Split 70/30', 'split-30-70': 'Split 30/70',
                    'grid-mosaic': 'Mosaic', 'cascade-three': 'Cascade Three',
                    'floating-card': 'Floating Card', 'side-peek': 'Side Peek'
                };
                if (defaultTitles[layout]) btn.setAttribute('title', defaultTitles[layout]);
            }
        });
    }

    drawWrappedSource(ctx, img, sx, sy, sw, sh, dw, dh) {
        const imgW = img.width;
        const imgH = img.height;

        let startX = sx % imgW;
        if (startX < 0) startX += imgW;
        let startY = sy % imgH;
        if (startY < 0) startY += imgH;

        const scaleX = dw / sw;
        const scaleY = dh / sh;

        let remainingY = sh;
        let targetY = 0;
        let currentSy = startY;

        while (remainingY > 0) {
            let chunkH = Math.min(remainingY, imgH - currentSy);
            // Calculate NEXT integer position to find integer height of current tile
            let nextTargetY = Math.round(targetY + chunkH * scaleY);
            let drawChunkH = nextTargetY - Math.round(targetY);

            let remainingX = sw;
            let targetX = 0;
            let currentSx = startX;

            while (remainingX > 0) {
                let chunkW = Math.min(remainingX, imgW - currentSx);
                let nextTargetX = Math.round(targetX + chunkW * scaleX);
                let drawChunkW = nextTargetX - Math.round(targetX);

                if (drawChunkW > 0 && drawChunkH > 0) {
                    ctx.drawImage(
                        img,
                        currentSx, currentSy, chunkW, chunkH,
                        Math.round(targetX), Math.round(targetY), drawChunkW, drawChunkH
                    );
                }

                remainingX -= chunkW;
                targetX += chunkW * scaleX;
                currentSx = 0;
            }

            remainingY -= chunkH;
            targetY += chunkH * scaleY;
            currentSy = 0;
        }
    }
}

new BentoMintEditor();
