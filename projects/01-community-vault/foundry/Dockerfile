# One-shot deploy image. Dependencies are installed at build time and baked in,
# so `docker compose up` needs no network for soldeer and writes nothing to the
# host tree. The actual deploy runs at container start (see compose command),
# once anvil is healthy.
FROM ghcr.io/foundry-rs/foundry:latest

USER root
WORKDIR /app

COPY foundry.toml remappings.txt soldeer.lock ./
COPY src ./src
COPY script ./script

RUN forge soldeer install
