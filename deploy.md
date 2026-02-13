# 🚀 BentoMint Deployment Guide

Follow these steps to take BentoMint live on the web and the Chrome Web Store.

---

## 1. Deploy Website (GitHub Pages)

Since this is a lightweight static site, GitHub Pages is the best (and free) choice.

### **Step A: Push to GitHub**
1. Create a new repository named `bentomint` on GitHub.
2. Initialize and push your project:
   ```bash
   git init
   git add .
   git commit -m "initial launch"
   git remote add origin https://github.com/YOUR_USERNAME/bentomint.git
   git push -u origin main
   ```

### **Step B: Enable Pages**
1. Go to your Repo **Settings > Pages**.
2. Under **Build and deployment**, set:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/ (root)` (or move the contents of `website/` to root if you only want the site live).

---

## 2. Connect Custom Domain

### **Step A: GitHub Settings**
1. In **Settings > Pages**, scroll to **Custom domain**.
2. Enter your domain (e.g., `bentomint.com`).
3. Check **Enforce HTTPS**.

### **Step B: DNS Records (In your Registrar - GoDaddy/Namecheap)**
Add these **A Records** to point to GitHub's servers:
- `185.199.108.153`
- `185.199.109.153`
- `185.199.110.153`
- `185.199.111.153`

Add one **CNAME Record**:
- Type: `CNAME`
- Host: `www`
- Value: `YOUR_USERNAME.github.io`

---

## 3. Update Supabase & Polar.sh

### **Supabase (Auth)**
1. Go to [Supabase Dashboard](https://supabase.com/dashboard).
2. **Authentication > URL Configuration**:
   - **Site URL**: `https://bentomint.com`
   - **Redirect URLs**: Add `https://bentomint.com/index.html`

### **Polar.sh (Payments)**
1. In your `website/auth.js`, update the `initiateCheckout` function:
   ```javascript
   async function initiateCheckout() {
       window.location.href = "https://polar.sh/your-product-link";
   }
   ```

---

## 4. Chrome Web Store Packaging

1. Open your terminal.
2. Create a production ZIP of the extension:
   ```bash
   zip -r bento_mint_v1.zip extension/ -x "*.DS_Store*"
   ```
3. Upload `bento_mint_v1.zip` to the [Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole).

---

## 5. Metadata Checklist
- [ ] **Icon**: Check `extension/icons/` are all present.
- [ ] **Title**: "BentoMint — Premium Screenshots"
- [ ] **Description**: "Turn any webpage into a portfolio-ready masterpiece in seconds."
- [ ] **Screenshots**: Use the images from `website/assets/images/` for your store listing.
