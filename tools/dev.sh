#!/bin/sh
# Ejecuta un comando de Node dentro de Docker, sin instalar Node en el equipo.
# Uso: tools/dev.sh npm test
cd "$(dirname "$0")/.." || exit 1
exec docker run --rm --init --ipc=host --user "$(id -u):$(id -g)" ${DOCKER_ARGS:-} \
  -e HOME=/tmp -e npm_config_cache=/work/.npm-cache -v "$PWD:/work" -w /work \
  mcr.microsoft.com/playwright:v1.66.1-noble "$@"
