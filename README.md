# BentoMint

**[bentomint.dev](https://bentomint.dev/)** finds small YouTube creators who already cover apps like yours, checks that their channels are active, and writes a pitch for each one. Your first 3 matches are free.

- [How to find small YouTubers to promote your app](https://bentomint.dev/guides/find-youtubers-to-promote-your-app/)
- [YouTube sponsorship calculator](https://bentomint.dev/tools/youtube-sponsorship-calculator/), free
- [Blog](https://bentomint.dev/blog/)

This repository holds the website (built with `python3 tools/build_site.py`) and the [BentoMint screenshot extension for Chrome](https://bentomint.dev/screenshots/), described below.

---

## BentoMint screenshot extension

Run scalable, production-grade promo image generation directly from your browser.

## 🚀 Getting Started

### 1. Load Unpacked Extension
1. Open Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** in the top right corner.
3. Click **Load unpacked**.
4. Select the `extension` folder inside this project directory (`/Users/vaidiksule/Desktop/Data/Business/BentoMint/extension`).

### 2. Usage
1. Open any webpage you want to capture.
2. Click the PromoShot extension icon in the toolbar.
3. Click "Capture Full Page".
4. Wait for the scrolling capture to finish.
5. The Editor will open automatically with your capture.

### 3. Features
- **Manual Scroll Stitching**: Captures full-length pages by stitching viewports.
- **Layouts**: Single, Horizontal Split, Vertical Split, 2x2 Grid, Bento Layout.
- **Styling**: Backgrounds (Solid/Gradient), Shadows, Border Radius, Browser Frame.
- **Export**: PNG/JPEG, 1080p or 4K.

## 🛠 Support & Development
To debug or view logs:
- Right-click the extension icon -> "Manage Extension".
- Inspect views: `service worker` to see background logs.
- Right-click inside the popup or editor page -> "Inspect" to see UI logs.
