# PromoShot — Architecture Deep-Dive & Redesign Plan

---

## 1. Current State Audit

### What's actually happening today

```
popup.js → content.js → background.js → editor.js
(click)    (scroll+msg)  (captureVisibleTab)  (stitch+render)
```

**Capture:** `chrome.tabs.captureVisibleTab()` captures at device pixel ratio (DPR). On a Retina Mac, that's `2x`. The content script scrolls in `viewportHeight` increments, waits 600ms, and requests a PNG data URL per viewport.

**Stitch:** `editor.js:processCaptures()` loads every data-URL as an `<img>`, creates one giant master canvas, and draws each viewport capture at `capture.y * ratio`.

**Render:** `render()` creates output canvases at fixed pixel dimensions (e.g. 1080×1080), slices the master image geometrically into layout slots, draws browser frames + backgrounds, and appends `<canvas>` elements to the DOM.

### Critical bugs I found

| # | Bug | Root Cause | Severity |
|---|-----|-----------|----------|
| 1 | **State overwritten in `bindEvents()`** | Lines 6–33 set state in the constructor, but lines 150–171 *re-assign* `this.state = {...}` inside `bindEvents()`, **wiping everything** set in constructor including `backgroundType`, `showWatermark`, etc. The constructor state is dead code. | 🔴 Critical |
| 2 | **Canvas ratio selector not affecting output** | `canvasRatio` defaults to `'1:1'` in the second state init, and while the switch/case in `render()` is correct, the `background` default is set to `'gradient-2'` (a string that **doesn't match any includes() check**). Falls through to `#222 → #000`. | 🔴 Critical |
| 3 | **Low quality screenshots** | `captureVisibleTab` already captures at DPR 2x on Retina, giving 2880×1620 for a 1440×810 viewport. BUT the master canvas is sized at `totalHeight * (firstImage.naturalWidth / viewportWidth)` — this is correct for DPR scaling. The actual quality loss happens in `createSlide()`: the intermediate `slice` canvas is sized at `slot.w × slot.h` which is only **1080px wide max** — so a 2880px-wide capture gets downscaled to 1080px at the slice level, then drawn at 1080px. **You lose 62% of captured resolution.** | 🔴 Critical |
| 4 | **Capture fails on restricted pages** | `content.js` is injected into `<all_urls>` including `chrome://`, `devtools://`, etc. where `captureVisibleTab` cannot operate. The manifest's `content_scripts.matches` should exclude these, but the popup also tries to inject via `chrome.scripting.executeScript` with no URL check. | 🟡 Medium |
| 5 | **"Failed to capture viewport" errors** | `captureVisibleTab` fails if the extension's popup is still focused (the tab isn't visible). After clicking "Capture", the popup steals focus. The 600ms wait is too short for heavy pages. | 🟡 Medium |
| 6 | **Duplicate scroll logic** | Lines 330–334 have an `if/else` block that does nothing (stub comments), followed by lines 342–432 with the **real** logic. The dead code block runs first but doesn't short-circuit, so it's harmless but confusing. | 🟢 Low |
| 7 | **Style buttons have no grid definition** | `.style-grid` had no `grid-template-columns` defined, so buttons used the default (no columns = one per row, stretched). Fixed now with `repeat(2, 1fr)`. | 🟢 Fixed |

---

## 2. Capture Architecture — What's Optimal

### Option Comparison

| Approach | Quality | Speed | Complexity | Works in Extension? |
|----------|---------|-------|------------|---------------------|
| `captureVisibleTab` + scroll (current) | ⭐⭐⭐ DPR-native | Slow (600ms × N scrolls) | Low | ✅ Yes |
| `chrome.debugger` + `Page.captureScreenshot` | ⭐⭐⭐⭐⭐ Arbitrary resolution | Fast | Medium | ✅ Yes (needs `debugger` permission) |
| Puppeteer / Playwright | ⭐⭐⭐⭐⭐ Best | Fast | High (needs server) | ❌ Not in extension |
| `html2canvas` | ⭐⭐ Re-render artifacts | Medium | Low | ✅ Yes |
| OffscreenDocument + `getDisplayMedia` | ⭐⭐⭐ Variable | Fast | High | ✅ MV3 |

### Recommended: **Keep `captureVisibleTab` + scroll, but fix it properly**

Why:
- **No extra permissions** needed beyond `activeTab` + `tabs`
- `chrome.debugger` requires user to approve a scary "debugging this tab" prompt — kills UX
- Puppeteer requires a server — over-engineering for a browser extension
- The current approach **already captures at DPR resolution** (2x on Retina = plenty sharp)

The quality problem **isn't in the capture — it's in the rendering pipeline.**

### Capture Fixes Required

```javascript
// FIX 1: Close popup before capturing so tab is visible
// In popup.js, close the popup IMMEDIATELY after sending message
chrome.tabs.sendMessage(tab.id, { type: "START_CAPTURE" });
window.close(); // ← This ensures the target tab is visible/focused

// FIX 2: Filter restricted URLs before injecting
const restrictedProtocols = ['chrome://', 'chrome-extension://', 'devtools://', 'edge://', 'about:'];
if (restrictedProtocols.some(p => tab.url.startsWith(p))) {
    statusText.textContent = 'Cannot capture this page.';
    return;
}

// FIX 3: Increase wait time, use requestAnimationFrame detection
await wait(300); // Initial settle
// Then verify scroll completed:
const scrollCheck = () => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
});
await scrollCheck();
await wait(200); // Extra settle for lazy-loaded content
```

---

## 3. Stitching — Current vs Correct

### Current Problem

```javascript
// Current: processCaptures()
masterCanvas.height = totalHeight * (firstImage.naturalWidth / viewportWidth);
// This uses `totalHeight` from the content script (CSS pixels)
// multiplied by the DPR ratio... which is correct.
// BUT: overlapping captures create duplicate content.
```

The scroll step is `viewportHeight` (CSS pixels), but the last viewport might overlap because `totalHeight` isn't always a clean multiple of `viewportHeight`. The current code draws each capture at `capture.y * ratio` which causes the **last capture to overlap** with the previous one — meaning the bottom of the page may show a duplicated section.

### Correct Stitching

```javascript
async processCaptures(data) {
    const { captures, totalHeight, viewportWidth, viewportHeight, devicePixelRatio } = data;

    if (!captures.length) return;

    const firstImg = await this.loadImage(captures[0].image);
    const captureW = firstImg.naturalWidth;  // Already at DPR resolution
    const captureH = firstImg.naturalHeight;
    const dpr = captureW / viewportWidth;    // Compute actual DPR from image

    // Master canvas at FULL DPR resolution
    const masterH = Math.ceil(totalHeight * dpr);
    const master = document.createElement('canvas');
    master.width = captureW;
    master.height = masterH;
    const ctx = master.getContext('2d');

    // Track what we've already drawn to handle overlap
    let drawnUpTo = 0; // in master-canvas pixels

    for (let i = 0; i < captures.length; i++) {
        const cap = captures[i];
        const img = await this.loadImage(cap.image);
        const drawY = Math.round(cap.y * dpr);

        if (i === 0) {
            // First capture: draw fully
            ctx.drawImage(img, 0, 0);
            drawnUpTo = captureH;
        } else {
            // Subsequent captures: only draw the NEW part (below drawnUpTo)
            const overlap = drawnUpTo - drawY;
            if (overlap > 0 && overlap < captureH) {
                // Crop out the overlapping top portion
                const srcY = overlap;
                const srcH = captureH - overlap;
                const dstY = drawnUpTo;
                ctx.drawImage(img, 0, srcY, captureW, srcH, 0, dstY, captureW, srcH);
                drawnUpTo = dstY + srcH;
            } else if (overlap <= 0) {
                // No overlap, gap — draw fully
                ctx.drawImage(img, 0, drawY);
                drawnUpTo = drawY + captureH;
            }
            // If overlap >= captureH, skip entirely (duplicate)
        }
    }

    // Trim to actual content
    const finalH = Math.min(drawnUpTo, masterH);
    const trimmed = document.createElement('canvas');
    trimmed.width = captureW;
    trimmed.height = finalH;
    trimmed.getContext('2d').drawImage(master, 0, 0, captureW, finalH, 0, 0, captureW, finalH);

    this.state.masterImage = trimmed;
    this.state.masterDPR = dpr;
    this.state.sections = data.sections || [];
}
```

### Memory Safety for Long Pages

A 10,000px page at DPR 2 = `2880 × 20000` = **230MB raw pixel buffer**. Chrome limits canvas to ~268MP (16384 × 16384). 

**Safe limits:**
- Max master canvas: 16384 × 16384 (Chrome), 32767 × 32767 (Safari)  
- For a 10,000px page at 2x: 2880 × 20000 = 57.6MP — **well within limits**  
- For a 30,000px page at 2x: 2880 × 60000 = 172.8MP — **within Chrome limits**
- Beyond ~16384px height at 2x: consider **tiling** (keep captures as separate images, only stitch on-demand per layout slot)

```javascript
// Safety check before creating master
const maxPixels = 268435456; // Chrome limit
const pixels = captureW * masterH;
if (pixels > maxPixels) {
    // Fall back to tile-based rendering (don't stitch, reference captures directly)
    this.state.useTileMode = true;
    this.state.captures = captures;
    return;
}
```

---

## 4. The Real Quality Problem — And The Fix

### Why it's blurry

Here's the pixel flow:

```
Captured Image: 2880 × 1620 (DPR 2x of 1440 × 810 viewport)
     ↓
Master Canvas: 2880 × totalH×2  (correct DPR resolution)
     ↓
Output Canvas: 1080 × 1080      ← HERE IS THE PROBLEM
     ↓
Slice Canvas:  ~940 × 940       (slot dimensions after padding)
     ↓
Display: CSS scales to ~800px   
     ↓
Export: 1080px PNG
```

**The output canvas is only 1080px wide.** You captured at 2880px and threw away 62% of the pixels.

### Fix: Render at 2x, display at half size

```javascript
const RENDER_SCALE = 2; // or device's DPR

// In render():
const canvasW = OUT_W * RENDER_SCALE;  // 2160 for 1080 base
const canvasH = OUT_H * RENDER_SCALE;  // 2160 for 1080 base

const canvas = document.createElement('canvas');
canvas.width = canvasW;
canvas.height = canvasH;

// CSS display size (looks crisp on retina)
canvas.style.width = `${OUT_W}px`;
canvas.style.height = `${OUT_H}px`;

// All drawing coordinates must be multiplied by RENDER_SCALE
const ctx = canvas.getContext('2d');
ctx.scale(RENDER_SCALE, RENDER_SCALE);
// Now all drawing code uses the SAME coordinates (1080px space)
// but the canvas is actually 2160px — sharp on export!
```

This is the **exact same technique** used by Figma, Canva, and every pro canvas app. Draw at 2x, display at CSS 1x.

---

## 5. Layout Engine Redesign

### Architecture

```
┌──────────────────────────────────────────────────────┐
│                    LayoutEngine                       │
│                                                       │
│  Input: masterImage, ratio, layout, padding, style    │
│                                                       │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────┐ │
│  │  getSlots() │→ │ fillSlots()  │→ │ drawSlide()  │ │
│  │  Pure math  │  │ Source crop  │  │ Canvas ops   │ │
│  └─────────────┘  └──────────────┘  └──────────────┘ │
│                                                       │
│  Output: Canvas[]                                     │
└──────────────────────────────────────────────────────┘
```

### Slot System (Already good, needs cleanup)

```javascript
// This is clean. Keep it. Just formalize it:

const LAYOUTS = {
    'single': (W, H, P) => [
        { x: P, y: P, w: W - 2*P, h: H - 2*P }
    ],
    'double-h': (W, H, P) => {
        const gap = P;
        const slotW = (W - 2*P - gap) / 2;
        const slotH = H - 2*P;
        return [
            { x: P, y: P, w: slotW, h: slotH },
            { x: P + slotW + gap, y: P, w: slotW, h: slotH }
        ];
    },
    // ... etc
};
```

### Content Fitting — "Contain" vs "Cover"

Current code stretches content to fit. This distorts the screenshot. The correct approach:

```javascript
function fitContent(sourceW, sourceH, slotW, slotH, mode = 'cover') {
    const sourceRatio = sourceW / sourceH;
    const slotRatio = slotW / slotH;

    if (mode === 'cover') {
        // Fill slot completely, crop excess (from top-left)
        if (sourceRatio > slotRatio) {
            // Source is wider → match height, crop width
            const cropW = sourceH * slotRatio;
            return { sx: 0, sy: 0, sw: cropW, sh: sourceH };
        } else {
            // Source is taller → match width, crop height
            const cropH = sourceW / slotRatio;
            return { sx: 0, sy: 0, sw: sourceW, sh: cropH };
        }
    } else if (mode === 'contain') {
        // Fit entire source, add letterbox
        if (sourceRatio > slotRatio) {
            // Source is wider → match width, pad height
            const drawH = slotW / sourceRatio;
            return { dx: 0, dy: (slotH - drawH) / 2, dw: slotW, dh: drawH };
        } else {
            const drawW = slotH * sourceRatio;
            return { dx: (slotW - drawW) / 2, dy: 0, dw: drawW, dh: slotH };
        }
    }
}
```

**Recommended default: `cover` with top-alignment** (show the hero section, crop the bottom). Users expect to see the top of a website, not the middle.

### Smart Scrolling Content Distribution

For multi-slot layouts (grid, bento), divide the full-page screenshot **evenly by height** across slots:

```javascript
function distributeContent(imgH, slotCount) {
    const sliceH = imgH / slotCount;
    return Array.from({ length: slotCount }, (_, i) => ({
        sy: Math.round(i * sliceH),
        sh: Math.round(sliceH)
    }));
}
```

This is simpler and more predictable than the current section-snapping logic (which is clever but brittle).

---

## 6. Proposed File Structure

Don't restructure into separate files for a browser extension — it adds complexity with no bundler. Instead, **modularize within `editor.js`** using clearly separated classes:

```
extension/
├── manifest.json
├── popup.html / popup.js          ← Trigger capture
├── content.js                     ← Scroll + capture coordination
├── background.js                  ← Service worker (captureVisibleTab)
├── editor.html                    ← Editor UI shell
├── editor.js                      ← REFACTORED (see below)
├── styles.css                     ← UI styles
└── bgimage/                       ← Background assets
```

### `editor.js` Internal Architecture

```javascript
// ═══════════════════════════════════════════════════
// Section 1: CONSTANTS
// ═══════════════════════════════════════════════════
const RENDER_SCALE = 2;
const RATIOS = {
    '1:1':    { w: 1080, h: 1080 },
    '4:5':    { w: 1080, h: 1350 },
    '16:9':   { w: 1920, h: 1080 },
    '9:16':   { w: 1080, h: 1920 },
    '1.91:1': { w: 1200, h: 630  },
};

const LAYOUTS = { /* ... slot definitions ... */ };

const GRADIENTS = {
    'gradient-1': ['#6366f1', '#a855f7'],
    'gradient-2': ['#3b82f6', '#2dd4bf'],
    'gradient-3': ['#f43f5e', '#f59e0b'],
    'gradient-4': ['#10b981', '#059669'],
    'gradient-5': ['#8b5cf6', '#ec4899'],
};

// ═══════════════════════════════════════════════════
// Section 2: STITCHER (processCaptures)
// ═══════════════════════════════════════════════════

// ═══════════════════════════════════════════════════
// Section 3: LAYOUT ENGINE (getSlots, fillSlots)
// ═══════════════════════════════════════════════════

// ═══════════════════════════════════════════════════
// Section 4: RENDERER (drawBackground, drawWindow, etc.)
// ═══════════════════════════════════════════════════

// ═══════════════════════════════════════════════════
// Section 5: UI CONTROLLER (bindEvents, state)
// ═══════════════════════════════════════════════════

// ═══════════════════════════════════════════════════
// Section 6: EXPORT
// ═══════════════════════════════════════════════════
```

---

## 7. Implementation Plan — Phased

### Phase 1: Fix Critical Bugs (30 min) ← DO THIS NOW
1. **Merge the two state initializations** into one (remove the duplicate in `bindEvents()`)
2. **Fix gradient parsing** — use the `GRADIENTS` lookup map instead of `includes()` string matching
3. **Fix popup** to call `window.close()` immediately after sending capture message
4. **Add URL check** in popup to skip restricted protocols

### Phase 2: Quality Fix (1 hour)
1. **Add `RENDER_SCALE = 2`** to `createSlide()`
2. **Apply `ctx.scale(RENDER_SCALE, RENDER_SCALE)`** so all coordinates stay in logical space
3. **Set CSS `width`/`height` on canvas** for display scaling
4. **Export at full canvas resolution** (already works — `toDataURL()` uses actual pixels)

### Phase 3: Stitch Fix (1 hour)
1. **Implement overlap-aware stitching** (see Section 3 above)
2. **Add memory safety check** before creating master canvas
3. **Store `masterDPR`** for accurate coordinate mapping

### Phase 4: Layout Engine Cleanup (2 hours)
1. **Extract `LAYOUTS` constant** with pure-function slot definitions
2. **Replace section-snapping** with simple equal-height distribution
3. **Implement `cover` content fitting** with top-alignment
4. **Remove dead code** (stub if/else block at lines 330–334, duplicate state init)

### Phase 5: UI Polish (1 hour)
1. Style grid buttons already fixed
2. Ensure Canvas Size dropdown updates correctly
3. Add visual feedback for active states

---

## 8. Quick-Win Diff — What to Change RIGHT NOW

### Priority 1: Fix the state initialization bug

The constructor creates state at line 6, then `bindEvents()` **overwrites it entirely** at line 150. This means:
- Constructor state (lines 6-33) is thrown away
- Event listeners bound to `this.state` before line 150 reference the old object
- After line 150, `this.state` is a completely new object

**Fix:** Remove one of them. Keep only the constructor version. Delete lines 150-171.

### Priority 2: Fix gradient rendering

```javascript
// Replace the includes() chain with a proper lookup:
const GRADIENTS = {
    'gradient-1': ['#6366f1', '#a855f7'],
    'gradient-2': ['#3b82f6', '#2dd4bf'],
    'gradient-3': ['#f43f5e', '#f59e0b'],
    'gradient-4': ['#10b981', '#059669'],
    'gradient-5': ['#8b5cf6', '#ec4899'],
};

// In drawBackground:
if (backgroundType === 'gradient' && GRADIENTS[background]) {
    const [c1, c2] = GRADIENTS[background];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
}
```

### Priority 3: 2x rendering

```javascript
// In createSlide():
const canvas = document.createElement('canvas');
canvas.width = w * RENDER_SCALE;
canvas.height = h * RENDER_SCALE;
canvas.style.width = w + 'px';  // CSS display size
canvas.style.height = h + 'px';
const ctx = canvas.getContext('2d');
ctx.scale(RENDER_SCALE, RENDER_SCALE);
ctx.imageSmoothingEnabled = true;
ctx.imageSmoothingQuality = 'high';
```

---

## 9. Summary — What's Wrong vs What To Do

| Problem | Root Cause | Fix |
|---------|-----------|-----|
| Blurry exports | Output canvas is 1080px, captured at 2880px | Render at 2x scale |
| Canvas always 1:1 | Ratio selector exists but `canvasRatio` state works | Already working (verified in screenshots) |
| Style buttons too big | No CSS grid columns for `.style-grid` | Add `repeat(2, 1fr)` ✅ Done |
| Capture failures | Popup steals focus, restricted URLs | Close popup, filter URLs |
| Background doesn't show | `gradient-2` string doesn't match `includes('#3b82f6')` | Use gradient map lookup |
| Single slide for grid | Correct — bento/grid layouts ARE single-slide | Working as designed |
| Inconsistent state | Two state initializations, second overwrites first | Remove duplicate |

---

*This document should be treated as the source of truth for the PromoShot rendering architecture going forward.*
