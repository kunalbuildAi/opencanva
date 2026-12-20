# DESIGN.md — OpenCanva Studio (Awwwards Direction)

## Phase 0: Brief
- **Subject**: OpenCanva Studio — Open-source design studio & generative AI creative suite with neural diffusion pipelines (Txt2Img, Img2Img, Inpaint Retouch, 8K Upscale) & visual Flow orchestration.
- **Audience**: Creative directors, digital artists, prompt engineers, concept designers who demand precision, speed, and uncompromising aesthetic craft.
- **Site's Job**: Provide an immersive, award-winning creative studio experience that feels like operating high-end anamorphic optics and darkroom chemistry rather than a toy chatbot.
- **Assumptions**: Dark-mode primary, high contrast, keyboard-first, zero layout shifts, continuous motion between state changes.

## Phase 1: Concept Card
```
Idea:        An optical darkroom laboratory where raw thought crystallizes into cinematic imagery through precision aperture optics.
Metaphor:    Anamorphic darkroom exposure & camera optics (crosshairs, iris bloom, latent emulsion developing, telemetry readouts).
Signature:   The "Exposure Shutter" shutter-iris synthesis pulse: when generating, the viewport locks into an optical caliper with dynamic focal coordinates, shutter exposure sweeps, and an interactive lens loupe inspector upon completion.
Emotion:     Hushed, focused precision; the quiet tension of an exposure room just before the print emerges.
Motion verb: "Calibrate & Expose" — mechanical snap into focus, buttery fluid damping (cubic-bezier(0.16, 1, 0.3, 1)), zero floatiness.
Screenshot:  The darkroom stage with optical alignment markers, active focal telemetry pill, and glowing amber exposure lamp.
```

## Phase 2: Art Direction System

### Palette
- **Ground (`--ground`)**: `#07080a` — Deep obsidian darkroom floor.
- **Panel (`--surface`)**: `#0d0f15` — Machined matte anodized aluminum.
- **Ink (`--ink`)**: `#f4f4f6` — Phosphor white text with high legibility.
- **Muted (`--muted`)**: `#71717a` — Precision slate telemetry & captions.
- **Line (`--line`)**: `rgba(255, 255, 255, 0.07)` — Hairline technical calipers.
- **Accent (`--accent`)**: `#f59e0b` — Warm amber darkroom exposure glow (with `#d97706` hover and `rgba(245, 158, 11, 0.25)` ambient halo).
- **Curtain (`--curtain`)**: `rgba(7, 8, 10, 0.88)` — Frosted exposure glass.

### Typography
- **Display Type**: `Outfit`, weights 600-800, tracking `-0.03em`, optical kerning.
- **Interface / Body**: `Plus Jakarta Sans`, weights 400-600, tracking `-0.01em`, line-height 1.55.
- **Telemetry & Technical**: `JetBrains Mono`, weights 400-600, tabular figures (`font-variant-numeric: tabular-nums`).

### Grid & Composition
- Monolithic centered optical stage flanked by technical corner calipers (`+` markers, coordinates `[LATENT: 512x512]`, aspect ratio indicators).
- Unified command capsule anchored with subtle kinetic elevation and tactile shortcut tags (`⌘↵`, `/`, `ESC`).
- Fluid session filmstrip at the bottom with film sprocket borders and active exposure ring.

### Micro-Interactions & States
- **Primary CTA ("Expose / Generate")**: Solid amber gradient with internal iris glow, responsive press deflection (`scale: 0.98`), keyboard badge indicator.
- **Token Pills**: Tactical capsules with subtle frosted backdrop, active border illumination, and spring popovers.
- **Canvas Inspection**: Hover reveals optical crosshair loupe, quick-action lens bar (Download, Img2Img, Inpaint, Upscale, Copy), and instant exposure metadata.
