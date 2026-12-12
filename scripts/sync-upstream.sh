#!/usr/bin/env bash
# omp upstream → GUI feature-sync.
#
# Merges upstream into the current Core main, then re-provisions the sidecar
# and verifies the GUI. Run from a nested checkout, or set WISA_CORE_ROOT to
# the absolute path of the separate Core checkout.
#
# Steps:
#   1. fetch upstream, show what's incoming
#   2. merge upstream/main (stop on conflict for manual resolution)
#   3. bun install (lockfile may have moved)
#   4. build the host addon from the merged Core source
#   5. gen:stats (re-embed the stats dashboard client bundle)
#   6. build:omp (rebuild the bundled sidecar with upstream + local changes)
#   7. build the GUI renderer + typecheck + tests
set -euo pipefail
GUI="$(cd "$(dirname "$0")/.." && pwd)"
cd "${WISA_CORE_ROOT:-$GUI/../..}"
if [ ! -f packages/coding-agent/scripts/compile-binary.ts ]; then
	echo "Set WISA_CORE_ROOT to the OMP Core checkout before syncing from a standalone GUI checkout." >&2
	exit 1
fi
export WISA_CORE_ROOT="$(node -p 'process.cwd()')"
# Keep the build cache outside the runtime profile roots so a build cannot preempt their migration.
export PI_NATIVES_DIR="${PI_NATIVES_DIR:-${WISA_PROFILE_ROOT:-$HOME}/.wisa/build/natives}"
say() { printf '\n\033[1m== %s ==\033[0m\n' "$*"; }

if [ "${SKIP_MERGE:-0}" = "1" ]; then
	say "1-2/7 resume after resolved merge"
	if [ -n "$(git diff --name-only --diff-filter=U)" ]; then
		echo "CONFLICT — unresolved files remain; resolve and commit them before resuming"
		git status --short
		exit 1
	fi
else
	say "1/7 fetch upstream"
	target=upstream/main
	if [ -n "${UPSTREAM_TAG:-}" ]; then
		if ! [[ "$UPSTREAM_TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
			echo "UPSTREAM_TAG must be a stable upstream version tag" >&2
			exit 1
		fi
		target="refs/tags/$UPSTREAM_TAG"
		git fetch --quiet upstream "$target:$target"
	else
		git fetch upstream --quiet
	fi
	incoming=$(git rev-list --count "HEAD..$target")
	echo "incoming commits: $incoming"
	git log --oneline "HEAD..$target" | head -15 || true

	say "2/7 merge $target"
	if [ "$incoming" = "0" ]; then
		echo "already up to date"
	elif ! git merge "$target" --no-edit; then
		echo "CONFLICT — resolve and commit the listed files, then re-run with SKIP_MERGE=1"
		echo "  SKIP_MERGE=1 bash packages/gui/scripts/sync-upstream.sh"
		echo "  git status --short"
		exit 1
	fi
fi

say "3/7 bun install"
bun install

host="$(node -p '`${process.platform}-${process.arch}`')"
if [[ "$host" != win32-x64 && "$host" != darwin-arm64 ]]; then
	echo "WISA release builds support only Windows x64 and macOS Apple Silicon; unsupported host: $host"
	exit 1
fi
say "4/7 build the host native addon from Core ($host)"
# Core main can add native APIs without changing the published package version.
bun --cwd=packages/natives run build

say "5/7 gen:stats (embed stats dashboard)"
bun --cwd=packages/stats run gen:stats

say "6/7 build:omp (rebuild bundled sidecar)"
sidecar=omp
build=build:omp
if [[ "$host" == win32-x64 ]]; then
	sidecar=omp.exe
	build=build:omp:win
fi
(cd "$GUI" && bun run "$build" && "./resources/$sidecar" --smoke-test)

say "7/7 GUI build + typecheck + tests"
(cd "$GUI" && bun run build && bun run check:types && bun run test)

# Record the monorepo commit the bundled sidecar was built from. The Windows
# and Apple Silicon release workflows use this pin to reproduce the exact sidecar.
printf '{\n  "repo": "%s",\n  "commit": "%s"\n}\n' \
	"$(git remote get-url origin | sed -E 's#.*github.com[/:]##; s#\.git$##')" \
	"$(git rev-parse HEAD)" > "$GUI/sidecar-source.json"

say "sync complete — review with: git log --oneline -5; git status --short"
