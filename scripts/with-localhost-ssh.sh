#!/usr/bin/env bash
# Run a command against a private loopback sshd; never uses ~/.ssh or the system daemon.
set -euo pipefail
if [[ $# == 0 ]]; then echo "Usage: bash scripts/with-localhost-ssh.sh <command> [args...]" >&2; exit 2; fi
sshd=$(command -v sshd || true)
sshd=${sshd:-/usr/sbin/sshd}
[[ -x "$sshd" ]] || { echo "Install openssh-server before running the SSH release proof" >&2; exit 1; }
fixture=$(mktemp -d /tmp/wisa-ssh.XXXXXX)
pid=
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  rm -rf "$fixture"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
ssh-keygen -q -t ed25519 -N '' -f "$fixture/host"
ssh-keygen -q -t ed25519 -N '' -f "$fixture/client"
cp "$fixture/client.pub" "$fixture/authorized_keys"
# Let the kernel choose an available port instead of relying on a fixed CI port.
port=$(bun -e 'const s = Bun.listen({hostname:"127.0.0.1", port:0, socket:{data(){}}}); console.log(s.port); s.stop(true)')
cat > "$fixture/sshd_config" <<EOF
ListenAddress 127.0.0.1
Port $port
HostKey $fixture/host
PidFile $fixture/pid
AuthorizedKeysFile $fixture/authorized_keys
# The key lives inside a private mktemp directory under world-writable /tmp.
StrictModes no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
UsePAM yes
PermitRootLogin prohibit-password
AllowUsers $(id -un)
LogLevel VERBOSE
EOF
cat > "$fixture/config" <<EOF
Host *
  HostName 127.0.0.1
  Port $port
  User $(id -un)
  IdentityFile $fixture/client
  IdentitiesOnly yes
  IdentityAgent none
  UserKnownHostsFile $fixture/known_hosts
  GlobalKnownHostsFile /dev/null
  StrictHostKeyChecking yes
  ControlMaster no
  ControlPath none
EOF
printf '[127.0.0.1]:%s %s\n' "$port" "$(cut -d ' ' -f 1,2 "$fixture/host.pub")" > "$fixture/known_hosts"
"$sshd" -D -e -f "$fixture/sshd_config" > "$fixture/log" 2>&1 &
pid=$!
ready=false
for ((i=0; i<50; i++)); do
  if /usr/bin/ssh -F "$fixture/config" -o BatchMode=yes localhost true 2>"$fixture/client.log"; then ready=true; break; fi
  if ! kill -0 "$pid" 2>/dev/null; then cat "$fixture/log" >&2; exit 1; fi
  sleep 0.1
done
if [[ "$ready" != true ]]; then cat "$fixture/log" "$fixture/client.log" >&2; echo 'Private SSH fixture did not become ready' >&2; exit 1; fi
WISA_CORE_SSH_CONFIG="$fixture/config" "$@"
