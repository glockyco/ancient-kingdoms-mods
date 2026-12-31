#!/bin/bash
# Brings the private copy of the game to the installed version, and creates it on the first run.
#
# Exports and mod tests run in the copy, so they never touch the player's installation, saves or Steam
# session. The copy has a CrossOver bottle of its own in .local/private/game-copy/, never gets a save from
# the installation, and wine-offline.sh keeps it off the network.
#
# Usage: ./scripts/update-game-copy.sh
#
# The script writes Local.copy.props. Every build-tool command that starts or changes the game works on
# the copy when LOCAL_PROPS names that file:
#
#   LOCAL_PROPS=Local.copy.props dotnet run --project build-tool deploy

set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
LOCAL_PROPS="$REPO_DIR/Local.props"
COPY_PROPS="$REPO_DIR/Local.copy.props"
BOTTLES="$REPO_DIR/.local/private/game-copy/bottles"
BOTTLE="ak-private"
STEAM_APPS="$BOTTLES/$BOTTLE/drive_c/Steam/steamapps"
COPY="$STEAM_APPS/common/Ancient Kingdoms"
MANIFEST="appmanifest_2241380.acf"
# Not the port of the installed game, so that a client never talks to the wrong one.
PORT=18611

die() {
  echo "Error: $1" >&2
  exit 1
}

setting() {
  sed -n "s:.*<$1>\(.*\)</$1>.*:\1:p" "$LOCAL_PROPS"
}

[ -f "$LOCAL_PROPS" ] || die "Local.props not found. Run build-tool setup first."
GAME="$(setting ANCIENT_KINGDOMS_PATH)"
CROSSOVER="$(dirname "$(setting WINE_PATH)")"
[ -f "$GAME/ancientkingdoms.exe" ] || die "game not found: $GAME"
ps -axo command= | grep -qi '^ancientkingdoms\.exe' && die "Close the game first."

if [ ! -d "$BOTTLES/$BOTTLE" ]; then
  echo "Creating the bottle..."
  mkdir -p "$BOTTLES"
  CX_BOTTLE_PATH="$BOTTLES" "$CROSSOVER/cxbottle" --create --bottle "$BOTTLE" \
    --template win10_64 --scope private > /dev/null
fi

if [ ! -d "$COPY/MelonLoader" ]; then
  echo "Installing MelonLoader..."
  mkdir -p "$COPY"
  URL="$(sed -n 's/.*"url": "\(.*\)".*/\1/p' "$REPO_DIR/loader/release.json")"
  ZIP="$(mktemp -d)/loader.zip"
  curl -fsSL -o "$ZIP" "$URL"
  unzip -qo "$ZIP" -d "$COPY"
  rm -r "$(dirname "$ZIP")"
fi

# Steam's files only: neither the loader and the mods nor a save, which the copy must never hold.
CHANGED=0
while IFS= read -r -d '' FILE; do
  cmp -s "$GAME/$FILE" "$COPY/$FILE" && continue
  mkdir -p "$COPY/$(dirname "$FILE")"
  # A clone, which takes no space until one of the two changes.
  /bin/cp -c "$GAME/$FILE" "$COPY/$FILE"
  CHANGED=$((CHANGED + 1))
done < <(cd "$GAME" && find . \
  \( -path ./MelonLoader -o -path ./Mods -o -path ./Plugins -o -path ./UserData -o -path ./UserLibs \
  -o -path './ancientkingdoms_Data/game*dat*' -o -path './ancientkingdoms_Data/verification-scratch*' \) -prune \
  -o -type f ! -name version.dll ! -name '*.png' ! -name '.*' -print0)
# The export names the Steam build from this manifest.
/bin/cp "$GAME/../../$MANIFEST" "$STEAM_APPS/$MANIFEST"
# Without Steam, the game asks this file for its number.
echo 2241380 > "$COPY/steam_appid.txt"

cat > "$COPY_PROPS" << EOF
<Project>
  <PropertyGroup>
    <ANCIENT_KINGDOMS_PATH>$COPY</ANCIENT_KINGDOMS_PATH>
    <DATA_EXPORT_PATH>$(setting DATA_EXPORT_PATH)</DATA_EXPORT_PATH>
    <WINE_PATH>$REPO_DIR/scripts/wine-offline.sh</WINE_PATH>
    <WINE_PREFIX>$BOTTLES/$BOTTLE</WINE_PREFIX>
    <HOTREPL_ENDPOINT>ws://127.0.0.1:$PORT</HOTREPL_ENDPOINT>
  </PropertyGroup>
</Project>
EOF

BUILD="$(sed -n 's/.*"buildid"[^"]*"\([0-9]*\)".*/\1/p' "$STEAM_APPS/$MANIFEST" | head -1)"
echo "The copy holds Steam build $BUILD. $CHANGED files changed."
