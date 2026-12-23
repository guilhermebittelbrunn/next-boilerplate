#!/usr/bin/env bash
# Prepara o ambiente de nuvem (tarefa agendada do Claude Code) para rodar as etapas do board.
# O resultado fica em cache no ambiente; ajuste ao que o repositório precisa.
set -euo pipefail

# Dependências do repositório: troque pelo comando do projeto (o mesmo de environment.install no board.yml).
# npm ci

# Validação visual do /test (skill agent-browser).
if ! command -v agent-browser >/dev/null 2>&1; then
    npm install -g agent-browser
    agent-browser install
fi

# A skill ui-ux-pro-max roda scripts em Python.
command -v python3 >/dev/null 2>&1 || echo "aviso: python3 não encontrado; a skill ui-ux-pro-max não vai rodar os scripts"
