# 使用 Node.js 22 的 Debian slim 版本作为基础镜像
FROM node:22-slim AS base

# 安装必要的系统依赖
RUN apt-get update && \
    apt-get install -y openssl && \
    rm -rf /var/lib/apt/lists/*

# 安装 pnpm（版本与 package.json 中的 packageManager 保持一致）
RUN npm install -g pnpm@10.10.0

#######################################################

# 创建安装阶段
FROM base AS installer
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY . .
RUN pnpm install --frozen-lockfile

#######################################################

# 创建构建阶段
FROM installer AS builder
WORKDIR /app
RUN pnpm build

#######################################################

# 创建运行阶段
FROM base AS runner
WORKDIR /app

# 仅复制构建产物与运行所需文件
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/turbo.json ./turbo.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/gkBlog ./apps/gkBlog

# 切换到非 root 用户
RUN addgroup --system --gid 1001 web-group && \
    adduser --system --uid 1001 --home /home/web-user web-user && \
    chown -R web-user:web-group /app

USER web-user
ENV HOME=/home/web-user
ENV PNPM_HOME=/home/web-user/.local/share/pnpm
ENV NODE_ENV=production

# 暴露端口
EXPOSE 3000

# 启动命令
CMD ["pnpm", "--filter", "gkblog", "start"]
