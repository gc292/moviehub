#!/usr/bin/env bash
# Start the Group 22 runner. Requires Bash and Docker running Linux containers.
set -euo pipefail

runner_name=g22-gitlab-runner
runner_image=gitlab/gitlab-runner:alpine
runner_config="$HOME/.config/g22-gitlab-runner"

if ! docker info >/dev/null 2>&1; then
  echo 'Docker is unavailable. Start Docker and check your access permissions.' >&2
  exit 1
fi

# Reuse this machine's runner without registering it again.
if docker container inspect "$runner_name" >/dev/null 2>&1; then
  docker start "$runner_name" >/dev/null
else
  mkdir -p "$runner_config"
  chmod 700 "$runner_config"
  docker pull "$runner_image"

  if ! docker run --rm -v "$runner_config:/etc/gitlab-runner" \
    --entrypoint sh "$runner_image" -c 'test -s /etc/gitlab-runner/config.toml'; then
    echo 'GitLab: Settings > CI/CD > Runners > New project runner.'
    echo 'Enable "Run untagged jobs" and restrict it to this project.'
    echo 'Add tag amd64 on an amd64 build host; add g22-local if it can reach the deployment cluster.'
    echo 'Copy its glrt- token.'
    read -r -s -p 'Runner authentication token (not Docker Hub): ' runner_token
    printf '\n'
    if [[ "$runner_token" != glrt-* ]]; then
      echo 'Expected a runner authentication token starting with glrt-.' >&2
      exit 1
    fi

    # Send the token through stdin, never through command arguments or repo files.
    if ! printf '%s\n' "$runner_token" | docker run --rm -i \
      -v "$runner_config:/etc/gitlab-runner" \
      --entrypoint sh "$runner_image" -c '
        umask 077
        IFS= read -r CI_SERVER_TOKEN
        export CI_SERVER_TOKEN
        exec gitlab-runner register --non-interactive \
          --url https://gitlab.rnl.tecnico.ulisboa.pt \
          --name "g22-$(hostname)" --executor docker \
          --docker-image node:24-alpine --docker-privileged \
          --docker-memory 2g --docker-cpus 2 \
          --docker-volumes /cache --env FF_NETWORK_PER_BUILD=1
      ' >/dev/null 2>&1; then
      unset runner_token
      echo 'Registration failed. Check the token, network and GitLab runner settings.' >&2
      exit 1
    fi
    unset runner_token
  fi

  docker run -d --name "$runner_name" --restart unless-stopped \
    -v "$runner_config:/etc/gitlab-runner" \
    -v /var/run/docker.sock:/var/run/docker.sock \
    "$runner_image" >/dev/null
fi

if ! docker exec "$runner_name" gitlab-runner verify >/dev/null 2>&1; then
  echo 'Runner started, but GitLab verification failed. Check its registration/network.' >&2
  exit 1
fi

echo 'Group 22 runner is running and its registration is valid.'
echo "Stop when finished: docker stop $runner_name"
