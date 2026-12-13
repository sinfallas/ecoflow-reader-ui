# SPDX-License-Identifier: MIT
# Multi-stage hardened production Dockerfile (QA-11X / Non-Root / Locked pnpm-lock.yaml)

FROM sinfallas/base-node-ionic:26@sha256:4d5e0875682fc64f5063940093a24c422968662fe79a4555fb42fd4ecf1686a4 AS builder

WORKDIR /app
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=${VITE_API_URL} \
    HOME=/tmp \
    pnpm_config_manage_package_manager_versions=false

COPY .npmrc package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts

COPY index.html tsconfig.json tsconfig.app.json tsconfig.build.json tsconfig.node.json vite.config.ts ./
COPY public ./public
COPY src ./src

RUN pnpm run build

FROM nginxinc/nginx-unprivileged:1.27-alpine@sha256:65e3e85dbaed8ba248841d9d58a899b6197106c23cb0ff1a132b7bfe0547e4c0 AS runtime

COPY --from=builder --chown=101:101 /app/dist /usr/share/nginx/html
COPY --chown=101:101 nginx/default.conf /etc/nginx/conf.d/default.conf

USER 101:101
EXPOSE 8080 8443

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
    CMD ["wget", "-qO-", "http://127.0.0.1:8080/healthz"]

CMD ["nginx", "-g", "daemon off;"]
