document.addEventListener('DOMContentLoaded', async () => {
    // 1. Check Auth Status
    const session = await BentoAuth.getSession();
    const authGate = document.getElementById('authGate');
    const mainUI = document.getElementById('mainUI');

    if (!session) {
        authGate.style.display = 'flex';
        mainUI.style.display = 'none';

        const authBtn = document.getElementById('goToAuth');
        if (authBtn) {
            authBtn.addEventListener('click', () => {
                console.log("Redirecting to login...");
                chrome.tabs.create({ url: 'https://bentomint.dev/screenshots/' });
            });
        }

        // Initialize Lucide for the gate
        lucide.createIcons();
        return;
    }

    // Initialize Lucide icons
    lucide.createIcons();
});

document.getElementById('captureBtn').addEventListener('click', async () => {
    const btn = document.getElementById('captureBtn');
    const status = document.getElementById('statusMessage');
    const statusText = document.getElementById('statusText');

    // Block restricted URLs
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
        statusText.textContent = 'No active tab found.';
        status.style.display = 'block';
        return;
    }

    const blocked = ['chrome://', 'chrome-extension://', 'devtools://', 'edge://', 'about:', 'chrome-search://'];
    if (blocked.some(p => tab.url && tab.url.startsWith(p))) {
        statusText.textContent = 'Cannot capture this page.';
        status.style.display = 'block';
        btn.innerText = 'Cannot Capture';
        btn.disabled = true;
        return;
    }

    // UI Feedback — keep popup open with status
    btn.disabled = true;
    btn.style.opacity = '0.5';
    btn.innerHTML = '<span>Processing...</span>';
    status.style.display = 'flex';
    statusText.textContent = 'Analyzing page layout...';

    console.log("Capturing tab:", tab.id, tab.url);

    // Inject content script
    chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['scripts/content.js']
    }, () => {
        if (chrome.runtime.lastError) {
            console.error("Injection failed:", chrome.runtime.lastError.message);
            statusText.textContent = 'Error: ' + chrome.runtime.lastError.message;
            btn.innerText = 'Retry';
            btn.disabled = false;
            btn.style.opacity = '1';
            return;
        }

        // Send capture command — popup stays open
        chrome.tabs.sendMessage(tab.id, { type: "START_CAPTURE" });
        statusText.textContent = 'Brewing your bento... please wait';
    });
});

// Listen for editor opening — that means capture finished
chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'OPEN_EDITOR') {
        const statusText = document.getElementById('statusText');
        if (statusText) statusText.textContent = 'Ready! Launching editor...';
        // Close popup after a short delay to let user see the "Done" message
        setTimeout(() => window.close(), 1200);
    }
});
