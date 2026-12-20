<div align="center">

<p align="center">
  <img src="./docs/assets/hero-banner.svg" alt="OpenCanva — Open-Source Canva Alternative, AI Studio & Visual Flow Canvas" width="100%" />
</p>

<h3>The Open-Source Alternative to Canva + Midjourney + ComfyUI — All in One Workspace.</h3>

<p>
  <strong>Design graphics, generate AI images &amp; videos, remove backgrounds locally, collaborate in real time, and build node-based AI pipelines — self-hosted or on the edge.</strong>
</p>

<p>
  <a href="#-60-second-quick-start"><img src="https://img.shields.io/badge/Quick%20Start-60s-00C4CC?style=for-the-badge&logo=rocket&logoColor=white" alt="Quick Start" /></a>
  <a href="#-screenshots"><img src="https://img.shields.io/badge/4%20Workspaces-Design%20%7C%20AI%20%7C%20Flow%20%7C%20Home-7D2AE8?style=for-the-badge" alt="4 Workspaces" /></a>
  <a href="#-api-usage-openai-compatible"><img src="https://img.shields.io/badge/API-OpenAI%20Compatible-5A32FA?style=for-the-badge&logo=openai&logoColor=white" alt="OpenAI Compatible" /></a>
  <a href="./docs/en/DEPLOYMENT.md"><img src="https://img.shields.io/badge/Deploy-Cloudflare%20%7C%20Docker%20%7C%20Vercel-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Deploy" /></a>
</p>

<p>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=flat-square" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Hono-4-E36002?style=flat-square&logo=hono&logoColor=white" alt="Hono" />
  <img src="https://img.shields.io/badge/Tauri-v2%20Desktop-FFC131?style=flat-square&logo=tauri&logoColor=black" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Tests-149%20Passing-10B981?style=flat-square" alt="Tests Passing" />
</p>

<p>
  <a href="#-why-opencanva">Why OpenCanva</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-features">Features</a> ·
  <a href="#-architecture">Architecture</a> ·
  <a href="#-60-second-quick-start">Quick Start</a> ·
  <a href="#-api-usage-openai-compatible">API</a> ·
  <a href="./README.zh.md">中文文档</a>
</p>

</div>

---

## ⚡ Why OpenCanva?

Most creators juggle **3+ paid subscriptions** just to ship visual content: a graphic design tool, an AI image/video generator, and a node workflow canvas. **OpenCanva** merges all three into one blazing-fast, self-hostable suite:

| Capability | Proprietary Tools | **OpenCanva** |
| :--- | :--- | :--- |
| **Graphic Design Studio** | Paywalled templates, brand kits & resize | Full multi-page editor, Magic Resize, Brand Kit, QR codes, 200k+ SVG icons, PDF/SVG export |
| **AI Image & Video** | Monthly credit lock-in | **Free providers** (HuggingFace Spaces, Cloudflare 10k Neurons/day, ChatGPT OAuth) + BYOK |
| **Background Removal** | Paid "Pro" feature | **100% client-side BG Remover** — zero cost, zero upload |
| **Node AI Pipelines** | Separate desktop-only tool | **Visual Flow Canvas** right in the browser with batch generation & ZIP export |
| **Collaboration** | Per-seat SaaS pricing | Built-in live multiplayer rooms (`?room=...`) & pinned canvas comments |
| **Privacy & Hosting** | Vendor cloud only | **AES-256-GCM** encrypted local keys, Cloudflare Workers, Docker, or Tauri Desktop |

---

## 📸 Screenshots

<table>
  <tr>
    <td width="50%">
      <p align="center"><strong>🏠 Canva-Style Home &amp; Template Hub (<code>/</code>)</strong></p>
      <img src="./docs/assets/screenshot-home.png" alt="OpenCanva Home and Template Hub" width="100%" />
    </td>
    <td width="50%">
      <p align="center"><strong>🎨 Design Studio Editor (<code>/design</code>)</strong></p>
      <img src="./docs/assets/screenshot-design.png" alt="OpenCanva Design Studio" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <p align="center"><strong>✨ AI Image Studio &amp; Inpainting (<code>/studio</code>)</strong></p>
      <img src="./docs/assets/screenshot-studio.png" alt="OpenCanva AI Studio" width="100%" />
    </td>
    <td width="50%">
      <p align="center"><strong>🔀 Visual Node Flow Canvas (<code>/flow</code>)</strong></p>
      <img src="./docs/assets/screenshot-flow.png" alt="OpenCanva Flow Canvas" width="100%" />
    </td>
  </tr>
</table>

---

## ✨ Features

### 🎨 Design Studio (`/design`)
- **Full Interactive Artboard**: 8-point resize handles, rotation with 45° snap, center alignment guides, multi-select (`Shift+Click`), Group/Ungroup, and full keyboard shortcuts (`Ctrl+Z/Y`, `Ctrl+C/V/D`, Arrow nudge).
- **Multi-Page & Present Mode**: Add, duplicate, switch, and present multi-page decks fullscreen (`←` / `→` / `Esc`).
- **Magic Resize Presets**: Instant layouts for Instagram Post (`1080×1080`), Story/Reel (`1080×1920`), YouTube Thumbnail (`1280×720`), Presentation (`1920×1080`), Poster (`1200×1600`), and X Banner (`1500×500`).
- **Zero-Cost Assets Built In**:
  - **200,000+ Crisp SVG Icons** via Iconify search
  - **Free Stock Photos** via Wikimedia Commons & curated libraries
  - **18 Google Fonts** loaded dynamically with Drop Shadow, Stroke, Highlight & Uppercase styling
  - **QR Code Generator** & **Image Frame Masks** (Circle, Arch, Hexagon, Diamond)
- **Client-Side BG Remover & Brand Kit**: Remove solid/studio backgrounds locally in the browser and extract dominant hex palettes from any image.
- **Real-Time Collaboration & Comments**: Share a `?room=...` link for live multi-cursor sync and drop numbered feedback pins anywhere on the artboard.
- **Social Scheduler & Multi-Format Export**: Generate AI social captions, export `.ics` Post Packs, trigger Zapier/Make/Buffer webhooks, and export crisp **PNG, JPG, SVG, or multi-page PDF**.

### ✨ AI Image Studio (`/studio`)
- **Multi-Provider Engine**: HuggingFace Spaces (Free `z-image-turbo`, `FLUX.1-schnell`, `Qwen Image Fast`), Cloudflare Workers AI (`10k Neurons/day` free), ChatGPT OAuth (`gpt-image-2`, `dall-e-3`), Fal.ai, Gitee AI, ModelScope, and A4F.
- **Inpainting, Upscaling & Img2Img**: Brush-mask retouching, smart erase, 2x/4x/8K clarity upscale, and split-view comparison.
- **1-Click Design Handoff**: Hit **Design** on any generated image to drop it straight onto a Design Studio artboard.
- **AES-256-GCM Encryption & Token Rotation**: Keys stay encrypted on your device; comma-separated tokens automatically rotate on `429` rate limits.

### 🔀 Visual Flow Canvas (`/flow`)
- **Node-Based AI Workflows**: Powered by `@xyflow/react` with persistent IndexedDB storage.
- **Specialized Nodes**: `PromptEnhancerNode`, `ConfigNode`, `ImageNode`, `VideoNode` (Text-to-Video & Image-to-Video), and `UpscalerNode`.
- **1-Click Workflow Templates & Batch ZIP**: Launch pre-wired pipelines and export entire generation batches as `.zip`.

### 🖥️ Native Desktop App (Tauri v2)
- Download the pre-built Windows binary from **[GitHub Releases](https://github.com/kunalbuildAi/opencanva/releases)** or build from source (`pnpm desktop:build`) backed by Rust + WebView2 and the local Hono API server.

---

## 🏗️ Architecture

<p align="center">
  <img src="./docs/assets/architecture.svg" alt="OpenCanva System Architecture" width="100%" />
</p>

---

## 🚀 60-Second Quick Start

### Prerequisites
- **Node.js 18+** and **pnpm 10+** (`corepack enable`)

### Run Locally

```bash
git clone https://github.com/kunalbuildAi/opencanva.git
cd opencanva
pnpm install

# Configure environment (optional — works out of the box with free HuggingFace Spaces)
cp .env.example .env
cp apps/web/.env.example apps/web/.env

# Start API (port 8787) + Web UI (port 5173)
pnpm dev
```

Open **[http://localhost:5173](http://localhost:5173)** and start designing.

> **Using your personal ChatGPT account for free?**
> ```bash
> pnpm openai-oauth:login   # First-time ChatGPT OAuth sign-in
> pnpm openai-oauth         # Starts local proxy at http://127.0.0.1:10531/v1
> ```
> Then choose **ChatGPT (OAuth)** or **`gpt-image-2`** inside OpenCanva Studio!

---

## 🔌 API Usage (OpenAI-Compatible)

OpenCanva exposes a clean OpenAI-compatible `/v1` gateway powered by **Hono** (runs on Node.js, Docker, or Cloudflare Workers):

```bash
curl -X POST http://localhost:8787/v1/images/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer hf:your-optional-hf-token" \
  -d '{
    "model": "z-image-turbo",
    "prompt": "editorial studio photography of a translucent glass camera, soft rim light, 8k",
    "size": "1024x1024",
    "steps": 9,
    "n": 1
  }'
```

**Provider Prefix Routing:**
- `z-image-turbo` (no prefix) → HuggingFace Spaces (free tier ready)
- `cf/@cf/black-forest-labs/flux-1-schnell` → Cloudflare Workers AI (`Authorization: Bearer cf:<accountId>:<token>`)
- `openai-oauth/gpt-image-2` → Local ChatGPT OAuth proxy
- `fal/fal-ai/flux/schnell` → Fal.ai (`Authorization: Bearer fal:<key>`)
- `gitee/...` / `ms/...` / `a4f/...` → Gitee AI / ModelScope / A4F

📖 **[Full API Reference](./docs/en/API.md)** · **[Provider Setup Guide](./docs/en/PROVIDERS.md)** · **[Python CLI Toolkit](./scripts/pixza_api.py)**

---

## ☁️ One-Click Deployment

[![Deploy to Cloudflare](https://img.shields.io/badge/Cloudflare-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://dash.cloudflare.com)
[![Deploy to Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com/new/clone?repository-url=https://github.com/kunalbuildAi/opencanva)
[![Deploy to Netlify](https://img.shields.io/badge/Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://app.netlify.com/start/deploy?repository=https://github.com/kunalbuildAi/opencanva)

```bash
# Docker Compose (Web + API)
docker compose up
```

See **[Deployment Guide](./docs/en/DEPLOYMENT.md)** for Cloudflare Pages + Workers, Vercel, Netlify, and Docker instructions.

---

## 📚 Documentation

| Document | Description |
| :--- | :--- |
| [FEATURES.md](./FEATURES.md) | Complete feature inventory across Design Studio, AI Studio & Flow |
| [SPEC.md](./SPEC.md) | Technical specification, data models & collaboration protocol |
| [docs/en/API.md](./docs/en/API.md) | OpenAI-compatible endpoints, parameters & SDK examples |
| [docs/en/PROVIDERS.md](./docs/en/PROVIDERS.md) | Provider setup, token rotation & free tiers |
| [docs/en/DEPLOYMENT.md](./docs/en/DEPLOYMENT.md) | Cloudflare, Vercel, Netlify & Docker deployment |
| [docs/en/CONTRIBUTING.md](./docs/en/CONTRIBUTING.md) | Local dev setup & contribution guidelines |

---

## 📄 License & Attribution

OpenCanva is released under the **[MIT License](./LICENSE)** by **[Kunal (@kunalbuildAi)](https://github.com/kunalbuildAi)**.

You are free to use, modify, distribute, and build anything (including commercial projects) with OpenCanva, **as long as you keep the copyright and attribution notice crediting Kunal (`https://github.com/kunalbuildAi/opencanva`)** in your copies or substantial portions of the software.

---

<div align="center">

**If OpenCanva saved you from a subscription, consider giving it a ⭐ on GitHub!**

</div>
