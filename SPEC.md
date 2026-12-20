# OpenCanva — Technical Specification (`SPEC.md`)

> Open-source Canva-compatible graphic design, node-based workflow, and multi-modal AI studio built for **Web (Vite + React)** and **Desktop (Tauri v2)**.

---

## 1. System Architecture

| Layer | Technology | Entry Point |
| :--- | :--- | :--- |
| **Frontend UI** | React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, `@xyflow/react` | `apps/web/src/App.tsx` |
| **Desktop Shell** | Tauri v2 (Rust + WebView2) | `apps/web/src-tauri/` (`com.opencanva.app`) |
| **Backend API** | Hono (Node.js / Cloudflare Workers compatible) | `apps/api/src/app.ts` (Port `8787`) |
| **Shared Types** | TypeScript workspace package (`@z-image/shared`) | `packages/shared/src/types/video.ts` |

### Application Routes
- `/` — **Canva Home** (`apps/web/src/pages/CanvaHome.tsx`): Template gallery, quick format presets, Brand Kit, and recent projects.
- `/studio` — **AI Studio** (`apps/web/src/pages/ImageGenerator.tsx`): Single-canvas AI image generation, inpainting, upscaling, split comparison, and 1-click handoff to Design Studio.
- `/flow` — **Flow Canvas** (`apps/web/src/pages/FlowPageV2.tsx`): Node-based visual AI pipeline (`ConfigNode`, `ImageNode`, `VideoNode`, `PromptEnhancerNode`, `UpscalerNode`, Workflow Templates).
- `/design` — **Design Studio** (`apps/web/src/pages/DesignStudio.tsx`): Full Canva-style multi-page graphic editor with Canva color system, templates, stock library, collaboration, and social scheduling.

---

## 2. Canva Visual & Color Specification

All three modes share a unified Canva-inspired header and brand palette:
- **Header Gradient:** `linear-gradient(90deg, #00C4CC 0%, #5A32FA 52%, #7D2AE8 100%)`
- **Brand Swatches (`CANVA_BRAND_COLORS`):**
  - Canva Teal: `#00C4CC`
  - Canva Purple: `#7D2AE8`
  - Electric Indigo: `#5A32FA`
  - Coral Magenta: `#FF4F81`
  - Sunshine Gold: `#FFB800`
  - Charcoal: `#0E1318`
- **Design Studio Workspace Surfaces:**
  - Left Icon Rail: `#18191B`
  - Expandable Tool Drawer: `#252627`
  - Canvas Stage: `#EBECF0`
  - Active Artboard: `#FFFFFF` (or custom solid/gradient background)

---

## 3. Data Model (`apps/web/src/stores/designStore.ts`)

### `DesignElement`
Supports four element types: `'text' | 'shape' | 'image' | 'path'`.
- **Geometry & Transform:** `id`, `name`, `x`, `y`, `width`, `height`, `rotation`, `opacity`, `locked`, `hidden`, `groupId`.
- **Text Properties:** `text`, `fontSize`, `fontFamily`, `fontWeight`, `fontStyle`, `textDecoration`, `textAlign`, `color`, `letterSpacing`, `lineHeight`, `uppercase`, `textShadow`, `textStrokeColor`, `textStrokeWidth`, `textBgColor`.
- **Shape Properties:** `shapeKind` (`rect | circle | triangle | star | pill | line | arrow`), `fill`, `stroke`, `strokeWidth`, `borderRadius`.
- **Image Properties:** `src`, `flipX`, `flipY`, `filters` (`brightness`, `contrast`, `saturate`, `blur`, `grayscale`, `sepia`).
- **Freehand Path:** `points: Array<{ x: number; y: number }>`.

### Document, History & Persistence
- **Multi-Page (`DesignPage`):** `id`, `name`, `background`, `elements[]`.
- **Undo/Redo (`HistorySnapshot`):** 30-step past/future snapshot stack (`pages`, `activePageId`, `canvasWidth`, `canvasHeight`).
- **Auto-Save (`SavedDesignProject`):** Automatically persisted every 1.8s to `localStorage` (`pixza_design_projects_v1`, up to 20 projects).
- **Cross-Mode Handoff:** `opencanva_pending_design_image` in `localStorage` transfers generated images from AI Studio (`/studio`) directly onto the Design Studio artboard.

---

## 4. API & Zero-Cost Integrations

### Backend Endpoints (`apps/api/src/`)
| Method & Path | Purpose | Source |
| :--- | :--- | :--- |
| `POST /v1/images/generations` | OpenAI-compatible AI image generation | `apps/api/src/openai/routes.ts` |
| `POST /v1/chat/completions` | Prompt enhancement & AI social captions | `apps/api/src/openai/routes.ts` |
| `POST /v1/videos/generations` | Text-to-Video & Image-to-Video (Fal.ai Kling/SVD) | `apps/api/src/openai/routes.ts` |
| `POST /v1/images/upscale` | 2x/4x Neural Clarity Upscaling | `apps/api/src/openai/routes.ts` |
| `GET /v1/collab/:roomId` | Fetch room state, comments, active cursors | `apps/api/src/collab/routes.ts` |
| `POST /v1/collab/:roomId/sync` | Push canvas state, comments, and cursor position | `apps/api/src/collab/routes.ts` |

### Zero-Cost Client-Side & Open APIs
- **Stock Photos (`apps/web/src/lib/freeStock.ts`):** Wikimedia Commons API (`origin=*`), Lorem Picsum curated seeds, Pollinations.ai fallback.
- **Vector Icons (`apps/web/src/lib/freeStock.ts`):** Iconify API (`api.iconify.design/search`, 200k+ SVG icons).
- **Typography:** Dynamic Google Fonts CSS2 loader (18 commercial-free fonts).
- **Real-Time Sync (`apps/web/src/lib/collabSync.ts`):** Dual-layer `BroadcastChannel` (instant local tab sync) + `/v1/collab/:roomId` API polling/push.
- **Export & Image Processing (`apps/web/src/lib/designExport.ts`):**
  - Offscreen HTML5 Canvas renderer for **PNG** and **JPEG** at full artboard resolution.
  - Pure TypeScript **SVG** serializer.
  - Pure TypeScript **PDF 1.4** multi-page binary generator (`exportPagesAsPdf`).
  - Client-side corner-sampled **Background Remover** (`removeImageBackgroundClient`).
