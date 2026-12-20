<div align="center">

<p align="center">
  <img src="./docs/assets/hero-banner.svg" alt="OpenCanva — 开源 Canva 替代方案、AI 创作工作室与可视化工作流画布" width="100%" />
</p>

<h3>开源版 Canva + Midjourney + ComfyUI — 一站式平面设计与 AI 创作平台</h3>

<p>
  <strong>集多页平面设计、多模型 AI 生图/视频、本地智能抠图、实时多人协作与可视化节点流于一体，支持自托管与边缘部署。</strong>
</p>

<p>
  <a href="#-快速开始"><img src="https://img.shields.io/badge/Quick%20Start-60s-00C4CC?style=for-the-badge&logo=rocket&logoColor=white" alt="Quick Start" /></a>
  <a href="#-界面预览"><img src="https://img.shields.io/badge/4%20Workspaces-Design%20%7C%20AI%20%7C%20Flow%20%7C%20Home-7D2AE8?style=for-the-badge" alt="4 Workspaces" /></a>
  <a href="#-api-调用"><img src="https://img.shields.io/badge/API-OpenAI%20Compatible-5A32FA?style=for-the-badge&logo=openai&logoColor=white" alt="OpenAI Compatible" /></a>
  <a href="./docs/zh/DEPLOYMENT.md"><img src="https://img.shields.io/badge/Deploy-Cloudflare%20%7C%20Docker%20%7C%20Vercel-F38020?style=for-the-badge&logo=cloudflare&logoColor=white" alt="Deploy" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10B981?style=for-the-badge" alt="MIT License" /></a>
</p>

<p>
  <a href="./README.md">English</a> ·
  <a href="#-界面预览">界面预览</a> ·
  <a href="#-核心特性">核心特性</a> ·
  <a href="#-系统架构">系统架构</a> ·
  <a href="#-快速开始">快速开始</a> ·
  <a href="#-api-调用">API 调用</a>
</p>

</div>

---

## 📸 界面预览

<table>
  <tr>
    <td width="50%">
      <p align="center"><strong>🏠 首页与模板中心 (<code>/</code>)</strong></p>
      <img src="./docs/assets/screenshot-home.png" alt="OpenCanva 首页" width="100%" />
    </td>
    <td width="50%">
      <p align="center"><strong>🎨 在线平面设计工作室 (<code>/design</code>)</strong></p>
      <img src="./docs/assets/screenshot-design.png" alt="OpenCanva 设计工作室" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="50%">
      <p align="center"><strong>✨ AI 图像生成与局部重绘 (<code>/studio</code>)</strong></p>
      <img src="./docs/assets/screenshot-studio.png" alt="OpenCanva AI 生图工作室" width="100%" />
    </td>
    <td width="50%">
      <p align="center"><strong>🔀 可视化节点流画布 (<code>/flow</code>)</strong></p>
      <img src="./docs/assets/screenshot-flow.png" alt="OpenCanva 节点流画布" width="100%" />
    </td>
  </tr>
</table>

---

## ✨ 核心特性

- **🎨 Canva 级平面设计编辑器 (`/design`)**：多页画板、智能对齐参考线、8 向缩放与旋转、内联文字编辑、Google Fonts、20 万+ Iconify 矢量图标、免费图库检索、二维码生成、本地浏览器端 **一键抠图 (BG Remover)**、品牌色板提取、全屏演示模式、实时多人协作房间 (`?room=...`)、画布评论标注，以及 **PNG / JPG / SVG / 多页 PDF** 导出。
- **✨ 多提供商 AI 生图工作室 (`/studio`)**：支持 HuggingFace Spaces（免费 `z-image-turbo` / `FLUX`）、Cloudflare Workers AI（每日免费 10k Neurons）、ChatGPT OAuth（`gpt-image-2` / `dall-e-3`）、Fal.ai、Gitee AI、ModelScope、A4F；支持涂抹重绘、超分放大、对比预览与 **一键导入 Design Studio**。
- **🔀 可视化 Flow 节点流 (`/flow`)**：基于 `@xyflow/react` 构建节点工作流（提示词增强、批量生图、图生视频、超分放大），支持预设模板与批量 ZIP 导出。
- **🔒 本地安全与 Token 轮询**：API Key 使用 **AES-256-GCM** 本地加密存储；支持多 Token 逗号分隔配置，触发 429 限流自动切换。
- **🖥️ 桌面端支持**：基于 Tauri v2 构建跨平台桌面客户端 (`pnpm desktop:build`)。

---

## 🏗️ 系统架构

<p align="center">
  <img src="./docs/assets/architecture.svg" alt="OpenCanva 系统架构图" width="100%" />
</p>

---

## 🚀 快速开始

```bash
git clone https://github.com/kunalbuildAi/opencanva.git
cd opencanva
pnpm install

cp .env.example .env
cp apps/web/.env.example apps/web/.env

# 同时启动后端 API (8787) 与前端界面 (5173)
pnpm dev
```

浏览器访问 **[http://localhost:5173](http://localhost:5173)** 即可使用。

---

## 🔌 API 调用

后端提供完全兼容 OpenAI 格式的 `/v1` 接口：

```bash
curl -X POST http://localhost:8787/v1/images/generations \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer hf:your-optional-hf-token" \
  -d '{
    "model": "z-image-turbo",
    "prompt": "a serene minimalist studio workspace, cinematic soft light, 8k",
    "size": "1024x1024",
    "steps": 9,
    "n": 1
  }'
```

更多说明请参阅 [API 文档](./docs/zh/API.md)、[服务商配置](./docs/zh/PROVIDERS.md) 与 [部署指南](./docs/zh/DEPLOYMENT.md)。

---

## 📄 开源协议与署名

本项目基于 **[MIT License](./LICENSE)** 开源（作者：**[Kunal (@kunalbuildAi)](https://github.com/kunalbuildAi)**）。你可以自由地使用、修改、分发或用于任何个人与商业项目，但**必须在所有副本或实质性部分中保留原作者署名及版权声明**。
