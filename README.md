# 是非共勉 · 3D 粒子个人博客

> 一个以「深空银河 + 3D 粒子 Morph」为视觉主线的 Hexo 个人博客，用 Markdown 写文章，推送到 GitHub 即自动上线。

**在线访问：** https://insland.github.io

---

## 简介

站点基于 Hexo 8 构建，使用自定义主题 `themes/quiet`，**主题视觉与交互设计参考自 [zeekeai.com](https://zeekeai.com/)**。整站由一套统一的 3D 粒子池驱动，在滚动时于不同章节形态之间连续变形（Morph），并叠加 Bloom 辉光、差速自转、指针流体扩散与 3D 空间标签投影。所有文章、归档、标签均由真实 Hexo 数据生成，不是静态展示页。

博客定位是「记录与分享」——所见、所闻、所想，随手放进来。

## 主要特性

- **统一粒子 Morph 系统**：`position → aTarget` 逐粒子插值 + curl 过渡，章节间平滑变形，无硬切。
- **11 个叙事章节**：首页多层星环、下近上远银河盘、确定性 7 节点思绪链、光影穿越、唱机融合、双曲面沙漏归档、3D 粒子书（保留翻页交互）、收尾粒子大字等。
- **3D 标签投影**：分类标签与粒子共享差速自转、组变换与视差，背侧自动隐藏，hover 延展。
- **左下角外观坞**：主题切换、光调、辉光强度、自转速度、3D 粒子密度，偏好持久化到 `localStorage`（`quiet-appearance` / `quiet-spin`）。
- **指针流体扩散**：光标处高斯径向扩散 + 切向涡旋，无残留拖尾。
- **本地化依赖**：Three.js r170 与后处理模块（EffectComposer / UnrealBloomPass / ShaderPass 等）全部内置于 `themes/quiet/source/js/vendor/`，不依赖外部 CDN。
- **多端兼容**：响应式布局；WebGL 不可用时自动降级为 Canvas 2D 星空；移动端精简粒子与标签。

## 技术栈

| 项目 | 说明 |
| --- | --- |
| 框架 | Hexo 8.1（EJS 模板 + marked） |
| 3D | 原生 Three.js r170（BufferGeometry / ShaderMaterial / Points / LineSegments） |
| 后处理 | 本地 EffectComposer + UnrealBloomPass + 自定义 ShaderPass |
| 样式 | 原生 CSS（玻璃拟态、深空配色、响应式） |
| 部署 | GitHub Actions → GitHub Pages（`main` 分支 push 自动构建） |

## 目录结构

```text
.
├── _config.yml                 # 站点配置（标题、url、theme: quiet）
├── package.json                # Hexo 依赖与 npm scripts
├── scaffolds/                  # hexo new 文章模板
├── source/
│   ├── _posts/                 # 文章（Markdown，唯一需要日常编辑的地方）
│   ├── _data/                  # 站点数据
│   ├── images/                 # 文章与页面图片
│   └── .nojekyll               # 禁用 Jekyll，保证 _ 开头目录正常发布
├── themes/quiet/               # 自定义 3D 主题（视觉设计参考 zeekeai.com）
│   ├── layout/                 # layout.ejs / index.ejs / post.ejs
│   └── source/
│       ├── css/style.css
│       ├── images/             # SVG 记忆卡、影视海报、Logo
│       └── js/
│           ├── hero-3d.js      # 粒子形态、Morph、shader、Bloom、标签投影
│           ├── main.js         # 滚动章节、交互、外观坞与持久化
│           └── vendor/         # Three.js 与后处理模块（本地）
└── .github/workflows/pages.yml # 自动构建与发布
```

## 本地运行

需要 Node.js 20 LTS 或更高版本。

```bash
npm install
npm run server      # 本地预览 http://localhost:4000
npm run build       # 生成静态站点到 public/
npm run clean       # 清理缓存与 public/
```

## 写文章与发布

**方式一：直接新建 Markdown 文件**

在 `source/_posts/` 下新建 `任意标题.md`：

```markdown
---
title: 某天随手记
date: 2026-12-30 18:10:00
tags:
  - 随笔
---

正文随便写，支持标准 Markdown：标题、列表、引用、代码块、图片等。
```

**方式二：命令行生成**

```bash
npx hexo new "文章标题"          # 新建文章
npx hexo new draft "草稿标题"    # 新建草稿（source/_drafts/）
npx hexo publish "草稿标题"      # 发布草稿
```

图片放到 `source/images/`，正文用 `![说明](/images/xxx.png)` 引用。

**发布上线**（无需本地 build，也无需提交 `public/`）：

```bash
git add .
git commit -m "新文章：某天随手记"
git push
```

推送到 `main` 后，`.github/workflows/pages.yml` 会自动执行 `npm install && npm run build`，并把 `public/` 发布到 GitHub Pages。新文章会自动出现在首页「归档」章节和 `/archives/`。

## 换电脑继续维护

仓库本身即完整备份（源码、主题、文章、图片、配置都在里面）。新环境只需：

```bash
git clone https://github.com/insland/insland.github.io.git
cd insland.github.io
npm install
npm run server
```

`node_modules/` 与 `public/` 已被 `.gitignore` 忽略，不需要迁移，部署时由 Actions 自动重建。首次在新电脑 push 需配置 GitHub 凭据（HTTPS Token 或 SSH Key）。

## 致谢与说明

- **设计来源**：博客主题的视觉风格与 3D 交互设计参考自 [https://zeekeai.com/](https://zeekeai.com/)，本站在此基础上使用 Hexo + Three.js 进行了独立重构与实现；相关设计版权归原作者所有，此处仅作个人学习与记录用途。
- Three.js 与后处理模块遵循各自上游开源许可。
- 本项目主要作为个人记录与视觉实验，未声明额外开源协议；如需复用主题代码请与作者联系。
