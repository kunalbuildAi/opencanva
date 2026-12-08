# Pixza × Canva Studio — Features Inventory (`FEATURES.md`)

A complete feature map of **Pixza Suite** (Web + Tauri Desktop), covering Canva Design Studio parity features, Pixza AI multi-modal tools, and Flow Canvas capabilities.

---

## 1. Canva Design Studio (`/design`)

### Canvas & Manipulation
- [x] **Interactive Artboard:** Drag-to-move, 8-point resize handles (`nw`, `n`, `ne`, `e`, `se`, `s`, `sw`, `w`), rotation handle with 45° snap, and smart center-alignment snap guides.
- [x] **Multi-Select & Grouping:** `Shift+Click` to select multiple elements; **Group / Ungroup** from the toolbar.
- [x] **Inline Text Editing:** Double-click any text element to edit directly on the canvas.
- [x] **Keyboard Shortcuts:** `Ctrl+Z` (Undo), `Ctrl+Y` / `Ctrl+Shift+Z` (Redo), `Ctrl+C` / `Ctrl+V` (Copy/Paste), `Ctrl+D` (Duplicate), `Del` / `Backspace` (Delete), Arrow keys (`Shift` for 10px) nudge.
- [x] **Multi-Page Documents:** Add, duplicate, switch, and delete pages in the bottom page bar, plus zoom slider (15%–150%).
- [x] **Magic Resize Presets:** Instagram Post (`1080×1080`), Story/Reel (`1080×1920`), YouTube Thumbnail (`1280×720`), Presentation (`1920×1080`), Poster (`1200×1600`), X Banner (`1500×500`).

### Sidebar Tools (`DesignSidebar.tsx`)
- [x] **Design Templates (`designTemplates.ts`):** 5+ multi-layer editable templates (*Product Launch Promo*, *YouTube Viral Thumbnail*, *Editorial Quote Card*, *Flash Sale Story*, *Tech Pitch Slide*).
- [x] **Elements:** Shapes (Square, Circle, Triangle, Star, Pill, Arrow, Line), Canva Brand Swatches, and **QR Code Generator** (URL/text to crisp SVG QR with custom colors).
- [x] **Image Frames & Masks:** Clip any image into Circle, Arch, Hexagon, or Diamond frames (live & exported).
- [x] **Brand Kit & Palette Extractor:** Extract top 6 dominant hex colors from any image onto your Brand Kit palette.
- [x] **Present Mode:** Fullscreen multi-page slideshow presentation with keyboard navigation (`←` / `→` / `Esc`).
- [x] **Free Stock Library (`freeStock.ts`):**
  - **Free Photos:** Search Wikimedia Commons (CC0/public domain), curated Picsum, and Pollinations AI.
  - **200k+ SVG Icons:** Search and insert crisp vector icons from Iconify.
- [x] **Text & Font Combinations:** Add heading, subheading, body text, and styled combinations.
- [x] **Pixza Magic Studio (AI):** Generate AI images directly inside the Canva sidebar and insert them onto the active artboard.
- [x] **Uploads:** Upload local PNG, JPG, or SVG files directly onto the canvas.
- [x] **Freehand Draw:** Configurable brush size and Canva color swatches for freehand strokes.
- [x] **Layers Stack:** View all layers, select, toggle visibility (hide/show), lock/unlock, and delete.
- [x] **Backgrounds:** Canva signature gradients and solid color swatches.

### Contextual Property Toolbar (`DesignToolbar.tsx`)
- [x] **Typography:** 18 Google Fonts loaded on demand, font size stepper, Bold, Italic, Underline, Left/Center/Right alignment, Uppercase (`aA`).
- [x] **Text Effects:** Drop Shadow, Outline/Stroke (width + color), and Highlight Background pill.
- [x] **Shape Styling:** Corner radius slider, border width & color, fill color picker.
- [x] **Image Editing:** Brightness, Contrast, Saturation, Grayscale, Blur filters, Flip Horizontal/Vertical, Opacity slider.
- [x] **AI & Local Image Tools:** **Magic Upscale 2x** (Pixza Clarity AI) and **BG Remover** (100% client-side local cutout).
- [x] **Position & Alignment:** Layer order (Forward, Backward, Front, Back) and Page Alignment (Left, Center, Right, Top, Middle, Bottom).

### Collaboration, Scheduling & Export
- [x] **Real-Time Multiplayer (`collabSync.ts`):** Live multi-cursor tracking, state sync, and invite links (`?room=...`) across tabs (`BroadcastChannel`) and devices (`/v1/collab/:roomId`).
- [x] **Pinned Canvas Comments:** Drop numbered comment pins anywhere on the artboard, reply/resolve, and delete feedback.
- [x] **Auto-Save & Projects Manager:** Auto-saves designs to `localStorage`; create blank designs, switch projects, or delete saved designs.
- [x] **Social Content Scheduler (`SocialSchedulerModal.tsx`):** Platform selector (Instagram, X/Twitter, LinkedIn, TikTok, Facebook), AI caption/hashtag writer, optional Webhook auto-post (Zapier/Make/Buffer), scheduled queue, and 1-click **Post Pack** (`.png` + `.ics` calendar reminder + clipboard caption).
- [x] **Multi-Format Export (`designExport.ts`):** High-res **PNG**, **JPG**, **SVG** vector, and multi-page **PDF** export.

---

## 2. Pixza AI Studio (`/`)

- [x] **Multi-Provider Image Generation:** Supports HuggingFace, Gitee, ModelScope, Cloudflare Workers AI, A4F, and OpenAI OAuth (`z-image-turbo`, FLUX, etc.).
- [x] **Interactive Retouch & Tools:** Inpainting mask brush/eraser, smart content-aware erase, 8K upscale, split-view comparison, history drawer, and watermark toggle.
- [x] **1-Click Design Handoff:** **Design** button on generated images sends the artwork directly onto a new Canva Design Studio artboard.

---

## 3. Pixza Flow Canvas (`/flow`)

- [x] **Node-Based Visual Pipelines:** Powered by `@xyflow/react` with persistent IndexedDB state (`flowStore.ts`).
- [x] **Specialized Nodes:**
  - `ConfigNode` & `ImageNode`: Batch image generation with seed & dimension controls.
  - `VideoNode`: AI Text-to-Video and Image-to-Video (`5s`/`10s`, `16:9`/`9:16`/`1:1`) with inline MP4 player and download.
  - `PromptEnhancerNode`: Style & lighting preset chips + LLM prompt synthesis.
  - `UpscalerNode`: 2x/4x neural detail reconstruction with PNG export.
- [x] **Workflow Templates (`WorkflowTemplatesModal.tsx`):** 1-click pre-wired pipelines (*Product Photography Studio*, *Character Design & Motion*, *Drone Landscape & Video*).

---

## 4. Desktop Application (`Pixza-Suite.exe`)

- [x] **Native Windows App:** Built with Tauri v2 (`pnpm desktop:build`) bundling the full React frontend with [start-desktop.bat](file:///c:/Users/ks209/Downloads/pixza%20final/start-desktop.bat) for automatic local API startup on port `8787`.
