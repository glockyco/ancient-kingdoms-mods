#!/usr/bin/env python3
"""Tests in the game whether players can update to a new MelonLoader build.

    python3 loader/test-update.py <zip from package-loader> [--old <zip>]

Copies the game inside its CrossOver bottle and installs what players have now: the MelonLoader and
the Pocket Compendium that the live mod list names, or the MelonLoader in --old. Then it hands the
new zip to the updater as a finished download and starts the game three more times. The first
start installs, the second has to generate and load the mods, and the third has to load them without
generating. The copy's folder name holds characters that broke updates before.

It quits in the main menu and never enters a world, so it reads no character. The copy is deleted at
the end, and kept when a start fails.
"""

import argparse
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import time
import urllib.request
import zipfile
from pathlib import Path

SITE = "https://ancient-kingdoms.compendiums.org"
WINE = "/Applications/CrossOver.app/Contents/SharedSupport/CrossOver/bin/wine"
EXE = "ancientkingdoms.exe"
# MelonLoader needs its own version.dll, and without the audio driver the test is silent.
OVERRIDES = "version=n,b;winecoreaudio.drv=d"
LOADED = r"\[Pocket_Compendium\] Pocket Compendium .* Switched on"
GENERATED = "Assembly Generation Successful"
MOD_FOLDERS = ("MelonLoader", "Mods", "Plugins", "UserData", "UserLibs", "version.dll")

repo = Path(__file__).resolve().parent.parent
game = Path(re.search(r"<ANCIENT_KINGDOMS_PATH>(.*?)</", (repo / "Local.props").read_text())[1])
bottle = Path(str(game).split("/drive_c/")[0])
# No accented letter, because MelonLoader 0.7.3 itself does not start in such a folder under CrossOver.
copy = bottle / "drive_c" / "ak update test 100%^"
updates = copy / "UserData" / "PocketCompendium" / "Updates"
wine_env = dict(os.environ, CX_BOTTLE=bottle.name, WINEPREFIX=str(bottle))
wine_env.pop("DOTNET_ROOT", None)


def running() -> list[int]:
    lines = subprocess.run(["ps", "-axo", "pid=,comm="], capture_output=True, text=True).stdout.splitlines()
    return [int(line.split()[0]) for line in lines if EXE in line.lower()]


def wine(*command: str) -> subprocess.Popen[bytes]:
    return subprocess.Popen(
        [WINE, "--dll", OVERRIDES, *command], cwd=copy, env=wine_env,
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True,
    )  # fmt: skip


def measure(pattern: str, *command: str) -> float:
    return float(re.search(pattern, subprocess.run(command, capture_output=True, text=True).stdout)[1])


def check_memory() -> float:
    """Returns the game's memory in GB. Stops the test before the game, which needs up to 11 GB, slows down everything else on the Mac."""
    free = measure(r"percentage: (\d+)%", "memory_pressure", "-Q")
    sizes = [measure(r"phys_footprint: (\d+)", "footprint", "-f", "bytes", str(pid)) for pid in running()]
    used = sum(sizes) / 1e9
    if free < 25 or used > 14:
        close_game()
        raise SystemExit(f"Stopped at {used:.1f} GB for the game and {free:.0f}% free memory.")
    return used


def close_game() -> None:
    """Closes the game's window as a player would, because a killed start counts as a crash."""
    deadline = time.time() + 60
    while running():
        if time.time() > deadline:
            for pid in running():
                subprocess.run(["kill", "-9", str(pid)])
            raise SystemExit("The game did not close and was killed.")
        # After an update, the first request closes only the message that asks for a restart.
        wine("taskkill", "/IM", EXE)
        time.sleep(5)


def start(name: str, expected: str) -> str:
    """Starts the game, waits for a log line, closes the game and returns the log."""
    log = copy / "MelonLoader" / "Latest.log"
    log.unlink(missing_ok=True)
    print(f"{name} ...", flush=True)
    while measure(r"(\d+)", "sysctl", "-n", "kern.memorystatus_vm_pressure_level") > 1:
        time.sleep(5)
    began = time.time()
    wine(EXE)
    text = ""
    peak = 0.0
    while time.time() - began < 300:
        time.sleep(2)
        peak = max(peak, check_memory())
        text = log.read_text(errors="replace") if log.exists() else ""
        if re.search(expected, text):
            print(f"  passed after {time.time() - began:.0f} seconds with up to {peak:.1f} GB", flush=True)
            time.sleep(5)
            close_game()
            return text
    if running():
        close_game()
    raise SystemExit(f"{name} failed: the log never matched {expected!r}. See {log}")


def fetch(path: str) -> bytes:
    # The site refuses Python's own user agent.
    address = path if path.startswith("https:") else SITE + path
    request = urllib.request.Request(address, headers={"User-Agent": "ancient-kingdoms-update-test"})
    with urllib.request.urlopen(request) as response:
        return response.read()


def download(path: str, sha256: str) -> bytes:
    data = fetch(path)
    if hashlib.sha256(data).hexdigest() != sha256:
        raise SystemExit(f"{path} does not match the live mod list")
    return data


parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("zip", type=Path)
parser.add_argument("--old", type=Path)
args = parser.parse_args()

if running():
    raise SystemExit("Close the game first.")
new = args.zip.read_bytes()
with zipfile.ZipFile(io.BytesIO(new)) as archive:
    build = json.loads(archive.read("MelonLoader/PocketCompendium/loader.json"))["build"]
live = {mod["id"]: mod for mod in json.loads(fetch("/mods/manifest.json"))["mods"]}
loader, mod = live["melonloader"], live["pocket-compendium"]
old = args.old.read_bytes() if args.old else download(loader["downloadPath"], loader["sha256"])

shutil.rmtree(copy, ignore_errors=True)
subprocess.run(["/bin/cp", "-cR", str(game), str(copy)], check=True)
for name in MOD_FOLDERS:
    path = copy / name
    if path.is_dir():
        shutil.rmtree(path)
    else:
        path.unlink(missing_ok=True)
(copy / "steam_appid.txt").write_text("2241380")
with zipfile.ZipFile(io.BytesIO(old)) as archive:
    archive.extractall(copy)
(copy / "Mods" / "PocketCompendium.dll").write_bytes(download(mod["downloadPath"], mod["sha256"]))
(updates / "loader").mkdir(parents=True)
(updates / "settings.json").write_text(json.dumps({"answer": "Install", "lastVersion": mod["version"]}))

start("Start with the MelonLoader players have", LOADED)
(updates / "loader" / "melonloader.zip").write_bytes(new)
(updates / "loader" / "melonloader.json").write_text(
    json.dumps({"Build": build, "Sha256": hashlib.sha256(new).hexdigest()})
)
start(f"Start that installs build {build}", f"Installed MelonLoader build {build} ")
start("First start after the update", f"(?s)Loader build {build}, .*{GENERATED}.*{LOADED}")
if GENERATED in start("Second start after the update", f"(?s)Loader build {build}, .*{LOADED}"):
    raise SystemExit("The second start generated again, so every start would take a minute longer.")
shutil.rmtree(copy)
print(f"Players can update to build {build}.")
