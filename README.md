# PromoShot (BentoMint) Extension

[![AI Searchable — AI crawler access badge for bentomint.dev](https://amisearchable.cc/badge/bentomint.dev?v=6&show=score%2Cready%2Cage%2Ccited&engines=grok%2Cgemini%2Cchatgpt)](https://amisearchable.cc/report/bentomint.dev)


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
