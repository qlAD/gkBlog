# Contributing to gkBlog

Thanks for your interest in contributing! 🎉

## Getting Started

### Prerequisites

- [pnpm](https://pnpm.io/installation)
- Node.js 22+

### Setup

1. **Fork** this repository (click the "Fork" button at the top right)
2. **Clone** your fork to your local machine:

   ```bash
   git clone https://github.com/<your_github_username>/gkBlog.git
   cd gkBlog
   ```

3. **Install dependencies**:

   ```bash
   pnpm install
   ```

4. **Set up environment variables**:

   ```bash
   cp ./apps/gkBlog/.env.example ./apps/gkBlog/.env.local
   ```

   Edit `.env.local` with your MongoDB connection string and other values.

5. **Start the dev server**:

   ```bash
   pnpm dev
   ```

   The site will be available at `http://localhost:3000`.

### Project Structure

```
apps/gkBlog/          # Main Next.js blog app
packages/
  remark-plugins/     # Custom remark plugins
  rehype-plugins/     # Custom rehype plugins
  tsconfig/           # Shared TypeScript configs
  eslint-config-*     # Shared ESLint configs
```

See [Project.md](Project.md) for a detailed directory structure and [CLAUDE.md](CLAUDE.md) for architecture documentation.

## Development Workflow

### Running Commands

```bash
pnpm dev          # Start dev server (all apps)
pnpm build        # Production build
pnpm lint         # Run linter
pnpm test         # Run unit tests
pnpm format       # Format code with Prettier
pnpm clean        # Clean build outputs
```

For single-workspace commands:

```bash
pnpm --filter gkblog lint:types    # TypeScript type check
pnpm --filter gkblog test          # Run app unit tests (node --test)
pnpm --filter gkblog analyze       # Bundle analysis
```

### Code Style

- TypeScript for all new code
- Use the `cn()` utility from `src/lib/utils.ts` for conditional CSS classes
- Follow existing component patterns in `src/components/`
- Run `pnpm format` before committing

### Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(blog): add series navigation component
fix(styles): correct dark mode colors in code blocks
docs(readme): add deployment instructions
```

## Creating Blog Posts (Content Contributions)

Blog content lives in `apps/gkBlog/src/pages/blog/<slug>/index.mdx`. Each post is a folder with an MDX file:

```mdx
---
title: Your Post Title
description: "A brief description for SEO and previews"
date: "2024-01-01"
lang: en
tags:
  - tag1
  - tag2
category: Your Category
cover: https://your-cdn.com/cover.png
---

Post content in Markdown...
```

## Pull Request Guidelines

This repository follows GitFlow:

- `feature/<slug>` branches start from `origin/develop` and open PRs against `develop`.
- `release/<version>` branches open PRs against `main`, then merge back into `develop`.
- `hotfix/<slug>` branches start from `origin/main` and open PRs against `main`, then merge back into `develop`.

1. Fetch and create a branch from the right base branch (`git fetch origin`, then `git switch -c feature/<slug> origin/develop`)
2. Make your changes
3. Ensure lint, typecheck, tests, and build pass: `pnpm lint && pnpm --filter gkblog lint:types && pnpm test && pnpm build`
4. Push and open a PR against `develop` (or `main` for release/hotfix) with a clear description
5. Link any related issues

---

如果您是中文贡献者，欢迎直接使用中文提交 issue 和 PR。
