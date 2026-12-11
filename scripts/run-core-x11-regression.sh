#!/usr/bin/env bash
# A fresh real Xorg is required: Xvfb cannot hotplug the Core's uinput slaves.
set -euo pipefail
command -v Xorg >/dev/null
command -v xdpyinfo >/dev/null
test -w /dev/uinput
unset DISPLAY XAUTHORITY
work=$(mktemp -d)
server=
cleanup() {
  if [[ -n "$server" ]]; then
    sudo -n kill "$server" 2>/dev/null || true
    wait "$server" 2>/dev/null || true
  fi
  rm -rf "$work"
}
trap cleanup EXIT
cat > "$work/xorg.conf" <<'XORG'
Section "ServerFlags"
  Option "AutoAddDevices" "true"
  Option "AutoEnableDevices" "true"
EndSection
Section "Device"
  Identifier "dummy"
  Driver "dummy"
  VideoRam 16384
EndSection
Section "Monitor"
  Identifier "monitor"
  HorizSync 5.0-1000.0
  VertRefresh 5.0-200.0
  Modeline "1280x720" 74.50 1280 1344 1472 1664 720 723 728 748
EndSection
Section "Screen"
  Identifier "screen"
  Device "dummy"
  Monitor "monitor"
  DefaultDepth 24
  SubSection "Display"
    Depth 24
    Modes "1280x720"
  EndSubSection
EndSection
Section "InputClass"
  Identifier "WISA test uinput devices"
  MatchProduct "OMP MPX"
  MatchDevicePath "/dev/input/event*"
  Driver "libinput"
EndSection
XORG
# sudo closes extra file descriptors; publish the display on stdout instead.
sudo -n Xorg -config "$work/xorg.conf" -logfile "$work/Xorg.log" \
  -displayfd 1 -noreset -nolisten tcp -ac -novtswitch -sharevts \
  >"$work/display" 2>"$work/server.log" &
server=$!
for ((attempt=0; attempt<100; attempt++)); do
  if [[ -s "$work/display" ]]; then
    export DISPLAY=":$(cat "$work/display")"
    if xdpyinfo >/dev/null 2>&1; then break; fi
  fi
  if ! kill -0 "$server" 2>/dev/null; then
    cat "$work/server.log" "$work/Xorg.log" >&2
    exit 1
  fi
  sleep 0.1
done
if [[ -z "${DISPLAY:-}" ]] || ! xdpyinfo >/dev/null 2>&1; then
  cat "$work/server.log" "$work/Xorg.log" >&2
  exit 1
fi
# Keep the test unprivileged, with the caller's exact pinned harness and env.
status=0
"$@" || status=$?
if ((status != 0)); then cat "$work/server.log" "$work/Xorg.log" >&2; fi
exit "$status"
