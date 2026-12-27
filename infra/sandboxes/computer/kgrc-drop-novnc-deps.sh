#!/bin/sh
# Fork-owned (see Dockerfile.kgrc): drop the packages Debian's novnc drags in
# that the computer image never runs, keeping the static noVNC client files.
#
# Debian 12 (bookworm): novnc depends on nodejs 18 (end of life) and on
# python3-novnc, which pulls in python3-pil 9.4 and, through
# python3-oslo.config -> python3-requests, python3-urllib3 1.26.
# Debian 13 (trixie): novnc still depends on nodejs (20, end of life); there
# is no python3-novnc and no Pillow, and python3-urllib3 2.x stays because
# websockify itself needs python3-requests.
#
# start.sh only serves /usr/share/novnc through `websockify --web`, and
# websockify is its own package. So: keep the files, purge whichever of these
# packages the release installed, autoremove the orphans, and put the files
# back. python3-pil is also *recommended* by python3-openpyxl, which keeps it
# from autoremove on bookworm, so it is purged by name.
#
# Packages are purged only if installed: the image has no apt lists by now,
# so naming one the release never installed would fail to resolve.
set -eu
unset LD_PRELOAD

installed() {
  dpkg-query -W -f '${Status}' "$1" 2>/dev/null | grep -q 'install ok installed'
}

keep="$(mktemp -d)"
cp -a /usr/share/novnc "$keep/novnc"
cp -a /usr/share/doc/novnc "$keep/doc"

purge=""
for pkg in novnc python3-novnc nodejs python3-pil; do
  if installed "$pkg"; then purge="$purge $pkg"; fi
done
# shellcheck disable=SC2086 # word splitting is the point
[ -z "$purge" ] || apt-get purge -y $purge
apt-get autoremove --purge -y
rm -rf /var/lib/apt/lists/*

rm -rf /usr/share/novnc /usr/share/doc/novnc
cp -a "$keep/novnc" /usr/share/novnc
cp -a "$keep/doc" /usr/share/doc/novnc
rm -rf "$keep"

# Nothing that was dropped may come back through another dependency.
for pkg in nodejs python3-novnc python3-pil; do
  if installed "$pkg"; then echo "$pkg is still installed" >&2; exit 1; fi
done
if dpkg-query -W -f '${Package} ${Status}\n' 'libnode*' 2>/dev/null | grep -q 'install ok installed'; then
  echo "a libnode package is still installed" >&2; exit 1
fi
if command -v node >/dev/null 2>&1; then echo "node is still on PATH" >&2; exit 1; fi
# urllib3 may stay only as a 2.x release (websockify's own dependency on trixie).
if installed python3-urllib3; then
  case "$(dpkg-query -W -f '${Version}' python3-urllib3)" in
    1.* | *:1.*) echo "python3-urllib3 1.x is still installed" >&2; exit 1 ;;
  esac
fi

# What the image does use still works.
for f in vnc.html embed.html clipboard-bridge.js mobile-keyboard.js core/rfb.js; do
  test -f "/usr/share/novnc/$f"
done
websockify --help >/dev/null
python3 -c 'import websockify.token_plugins'
python3 -c 'import openpyxl; print(openpyxl.__version__)'
