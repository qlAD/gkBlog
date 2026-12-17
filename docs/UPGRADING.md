# 升级与演进路线

本文记录当前未在常规修复中直接执行的较大迁移项，避免在没有充分验证的情况下破坏现有功能。

## ESLint 9 + Flat Config

当前状态：根目录使用 ESLint `8.57.1` + `.eslintrc.js`，内部 `eslint-config-*` 包使用 Airbnb 配置，`next lint` 已标记废弃。

建议步骤：

1. 将根目录与内置包升级到 ESLint 9，内部配置包声明 `peerDependencies: { "eslint": "^9" }`。
2. 将 `@typescript-eslint/*` 升级到与 ESLint 9 兼容的版本，或使用 `@eslint/eslintrc` 的 `FlatCompat` 过渡。
3. 用 `eslint.config.mjs` 替换 `.eslintrc.js`，将 `eslint-config-next`、Airbnb、Prettier、`simple-import-sort` 组合为 flat config。
4. 将 `next lint` 替换为 `eslint .`，并在 CI 中保留现有 `pnpm lint` 检查。

## Tailwind CSS 4

当前状态：Tailwind CSS `3.4`，通过 PostCSS 插件与 `tailwindcss-accent`、`@headlessui/tailwindcss` 集成。

建议步骤：

1. 先确认 `tailwindcss-accent` 与 `@headlessui/tailwindcss` 对 Tailwind 4 的兼容性。
2. 引入 `@tailwindcss/postcss`，将 `src/styles/main.css` 的 `@import "tailwindcss/*"` 迁移为 `@import "tailwindcss"`，并通过 `@config` 暂时保留 JS 配置。
3. 迁移完成后运行 `pnpm build`，并对首页、文章页、暗色模式、focus mode 做视觉回归检查。

## 图片与静态资源

当前状态：`images.unoptimized = true`，图片来自外部 CDN；`public/assets` 中存在多张 500KB–1.6MB 的 NeoDB 封面与 GLB 素材。

建议：

- 引入 `sharp` 编写构建前优化脚本，将 `public/assets/images/neodb/cover` 下的大图压缩为 WebP/AVIF 并更新 JSON 引用。
- 或让 CDN 统一处理图片缩放与格式（查询参数/自动 WebP），移除仓库内重复的大体积副本。
- 为首页 3D GLB 模型增加压缩（Draco/Meshopt）与离线回退占位图。

## 可观测性

当前已为 API 提供结构化错误日志（JSON 输出到 `console.error`）。

如需接入 Sentry 等错误追踪服务，需要：

1. 安装对应 SDK 并配置 `SENTRY_DSN` 环境变量；
2. 在 `_app.tsx` 与 API 错误处理处上报异常；
3. 在 Vercel / Docker 环境注入对应环境变量。

## 字体构建依赖

`next/font/google` 会在构建时从 Google Fonts 拉取字体，离线/受限网络环境会导致构建失败。后续可将 JetBrains Mono、Plus Jakarta Sans、Noto Sans SC 改为 `next/font/local` 自托管 WOFF2，消除构建期外网依赖。

## Docker 运行镜像

当前 Dockerfile 复制构建后的 monorepo 与依赖运行。可进一步启用 Next.js `output: "standalone"`（配置 `outputFileTracingRoot`），在运行阶段只保留 standalone 产物、静态资源与 Prisma Client，显著缩小镜像体积。

## 端到端测试

当前单测基于 Node 内置 `node --test`，覆盖 3D 动画数据与 API/会话辅助函数。

如需浏览器级验证，可引入 Playwright，优先覆盖：首页加载与 3D 场景回退、文章页渲染、`/rss.xml`、`/sitemap.xml`、访问计数 API。

## 蓝绿部署

`docker-compose.yml` 目前只定义 `gkblog-green` 服务，切换时依赖手工操作。可在宿主机通过反向代理（Nginx/Caddy）配合两个容器服务与健康检查脚本完成自动化切换。
