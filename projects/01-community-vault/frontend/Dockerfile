# Dev image: Next.js with hot-reload. Source is bind-mounted by compose, so this
# only needs the dependency layer; app code arrives via the volume at runtime.
FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

EXPOSE 3000

# Bind to 0.0.0.0 so the dev server is reachable through the mapped host port.
# Turbopack (Next 16 default) is required — the webpack dev bundler fails to
# resolve some wagmi/WalletConnect optional deps. Hot-reload relies on Docker
# Desktop propagating file events over the bind mount; if edits don't refresh
# on your setup, save again or reload the page.
CMD ["npx", "next", "dev", "-H", "0.0.0.0"]
