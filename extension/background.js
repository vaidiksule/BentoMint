// background.js - Service Worker

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "CAPTURE_VISIBLE_TAB") {
    // robust capture
    const windowId = sender.tab ? sender.tab.windowId : null;
    chrome.tabs.captureVisibleTab(windowId, { format: "png" }, (dataUrl) => {
      if (chrome.runtime.lastError) {
        console.error("Capture failed:", chrome.runtime.lastError.message);
        sendResponse({ error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ dataUrl });
      }
    });
    return true; // Keep the message channel open for async response
  }

  if (message.type === "OPEN_EDITOR") {
    // Open the editor page with the captured data
    // We store the data in local storage to pass it to the new tab
    chrome.storage.local.set({
      capturedData: message.data,
      isNewCapture: true
    }, () => {
      chrome.tabs.create({ url: chrome.runtime.getURL("editor/editor.html") });
    });
  }

  if (message.type === "SYNC_SESSION") {
    chrome.storage.local.set({ sb_session: message.session }, () => {
      console.log("Session synced to extension storage");
    });
  }
});

// Installation event
chrome.runtime.onInstalled.addListener(() => {
  console.log("BentoMint extension installed.");
});
