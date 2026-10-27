#!/usr/bin/env bash
# Runs on the GitHub Actions runner: copies the compose file and scripts to the VM and runs
# remote-deploy.sh there. Env: SSH_HOST, SSH_USER, SSH_KEY, SSH_KNOWN_HOSTS, GHCR_TOKEN, OWNER, TAG.
set -euo pipefail

mkdir -p ~/.ssh
chmod 700 ~/.ssh
printf '%s\n' "$SSH_KEY" >~/.ssh/deploy_key
chmod 600 ~/.ssh/deploy_key
printf '%s\n' "$SSH_KNOWN_HOSTS" >~/.ssh/known_hosts

ssh_opts=(-i ~/.ssh/deploy_key -o StrictHostKeyChecking=yes -o BatchMode=yes)
target="$SSH_USER@$SSH_HOST"
owner="${OWNER,,}"

scp "${ssh_opts[@]}" deploy/docker-compose.prod.yml "$target:/opt/recoleccion/"
scp "${ssh_opts[@]}" deploy/scripts/*.sh "$target:/opt/recoleccion/scripts/"
printf '%s' "$GHCR_TOKEN" |
  ssh "${ssh_opts[@]}" "$target" "bash /opt/recoleccion/scripts/remote-deploy.sh '$owner' '$TAG'"
