// content.js - Handling page scrolling and capturing

// Utility to sleep
// Use window.wait check or var to prevent redeclaration errors on re-injection
if (typeof wait === 'undefined') {
    var wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
}

async function captureFullPage() {
    // --- Full Page Capture Mode ---
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const devicePixelRatio = window.devicePixelRatio || 1;

    // We scroll the entire page and stitch it together.
    const totalHeight = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight,
        document.body.offsetHeight,
        document.documentElement.offsetHeight,
        document.body.clientHeight,
        document.documentElement.clientHeight
    );

    let currentScroll = 0;
    const captures = [];

    // Hide scrollbars for cleaner capture
    const originalOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    // Hide sticky elements (simplified approach)
    // This prevents headers from appearing in every slice
    const fixedElements = [];
    try {
        const allElems = document.querySelectorAll('*');
        for (const el of allElems) {
            const style = window.getComputedStyle(el);
            if (style.position === 'fixed' || style.position === 'sticky') {
                fixedElements.push({ el, original: el.style.display });
                el.style.display = 'none'; // Temporarily hide
            }
        }
    } catch (e) { console.log('Error hiding fixed elements', e); }

    try {
        while (currentScroll < totalHeight) {
            window.scrollTo(0, currentScroll);
            await wait(600); // Wait for render

            // Get the actual scroll position (it might be clamped at the bottom)
            const actualY = window.scrollY;

            // Send message to background to capture current viewport
            let response = null;
            let retries = 0;
            while (retries < 3 && !response) {
                try {
                    response = await chrome.runtime.sendMessage({ type: "CAPTURE_VISIBLE_TAB" });
                    if (response && response.error) {
                        const errMsg = response.error; // Save before nullifying
                        console.warn(`Capture error (attempt ${retries + 1}):`, errMsg);
                        response = null;
                        throw new Error(errMsg);
                    }
                    if (!response || !response.dataUrl) {
                        response = null;
                        throw new Error("Empty response");
                    }
                } catch (e) {
                    retries++;
                    console.log(`Capture retry ${retries}...`);
                    await wait(1000); // Backoff
                }
            }

            if (response && response.dataUrl) {
                captures.push({
                    y: actualY, // Use actual Y for accurate stitching
                    image: response.dataUrl,
                    viewportHeight: viewportHeight,
                    viewportWidth: viewportWidth,
                    devicePixelRatio: devicePixelRatio
                });
            } else {
                console.error("Failed to capture viewport at scrollY:", currentScroll);
            }

            // If we are already at the bottom (actualY didn't move to currentScroll), we might be done?
            // But loop variable currentScroll keeps increasing. 
            // If actualY < currentScroll, it means we hit bottom.
            // We still generally want that last capture (which we just got).
            // But we should break if we are completely done to avoid dupe captures if totalHeight calculation was slightly off.

            if (currentScroll > 0 && actualY < currentScroll - 5) {
                // We tried to scroll past the bottom.
                break;
            }

            currentScroll += viewportHeight;
        }
    } catch (err) {
        console.error("Capture failed:", err);
    } finally {
        // Restore scrollbars
        document.documentElement.style.overflow = originalOverflow;
        window.scrollTo(0, 0);

        // Restore fixed elements
        fixedElements.forEach(item => {
            item.el.style.display = item.original;
        });
    }

    return {
        captures,
        totalHeight,
        viewportWidth,
        viewportHeight,
        devicePixelRatio,
        sections: getPageSections()
    };
}

function getPageSections() {
    const sectionTags = ['SECTION', 'HEADER', 'FOOTER', 'NAV', 'ARTICLE', 'MAIN', 'ASIDE'];
    let elements = [];

    // 1. Try semantic tags
    document.querySelectorAll(sectionTags.join(',')).forEach(el => {
        if (isVisible(el)) elements.push(el);
    });

    // 2. If valid sections are scarce, try divs with specific classes or IDs
    if (elements.length < 3) {
        document.querySelectorAll('div[id*="section"], div[class*="section"], div[id*="container"], div[class*="container"]').forEach(el => {
            if (isVisible(el)) elements.push(el);
        });
    }

    // 3. Fallback to direct children of body if still nothing
    if (elements.length < 3) {
        Array.from(document.body.children).forEach(el => {
            if (el.tagName === 'DIV' && isVisible(el)) elements.push(el);
        });
    }

    // Filter and map to coordinates
    const sections = elements.map(el => {
        const rect = el.getBoundingClientRect();
        return {
            y: window.scrollY + rect.top,
            height: rect.height,
            type: el.tagName
        };
    })
        .filter(s => s.height > 100) // Filter out tiny headers/navs
        .sort((a, b) => a.y - b.y);

    // Remove duplicates or heavily overlapping sections?
    // For now, let's just return unique top positions to avoid duplicates
    const uniqueSections = [];
    let lastY = -1;
    sections.forEach(s => {
        if (Math.abs(s.y - lastY) > 50) { // arbitrary threshold
            uniqueSections.push(s);
            lastY = s.y;
        }
    });

    return uniqueSections;
}

function isVisible(el) {
    if (!el) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0' && el.offsetHeight > 0;
}

// --- Auth Bridge ---
// Listen for messages from the website (BentoMint.dev)
window.addEventListener("message", (event) => {
    // Only trust messages from our own window
    if (event.source !== window) return;

    if (event.data && event.data.type === "BENTOMINT_SESSION") {
        console.log("Auth Bridge: Session received from website");
        chrome.runtime.sendMessage({
            type: "SYNC_SESSION",
            session: event.data.session
        });
    }
});

// Listen for messages from popup
if (!window.hasBentoMintListener) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        if (message.type === "START_CAPTURE") {
            captureFullPage().then((data) => {
                // Send data back to be opened in editor
                chrome.runtime.sendMessage({ type: "OPEN_EDITOR", data });
            });
        }
    });
    window.hasBentoMintListener = true;
}
