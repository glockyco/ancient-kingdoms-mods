"""Every input of the site has to describe the same game version."""

import json

import pytest

from compendium.versions import VersionMismatch, require_one_version


def write(root, **changes) -> None:
    values = {
        "export": "1.0.0.2",
        "export_build": "20",
        "scripts": "1.0.0.2",
        "scripts_build": "20",
        "citations": "1.0.0.2",
        "citations_build": "20",
        "references": "1.0.0.2",
        "site": "1.0.0.2",
        **changes,
    }
    files = {
        "session/manifest.json": json.dumps(
            {
                "game_version": values["export"],
                "steam_build_id": values["export_build"],
            }
        ),
        "server-scripts/SNAPSHOT.toml": (
            f'game_version = "{values["scripts"]}"\n'
            f'steam_build_id = "{values["scripts_build"]}"\n'
        ),
        "citations.lock.json": json.dumps(
            {
                "snapshot": {
                    "game_version": values["citations"],
                    "steam_build_id": values["citations_build"],
                }
            }
        ),
        "lib/game/game.json": json.dumps({"gameVersion": values["references"]}),
        "website/src/lib/constants/version.ts": (
            f'export const COMPENDIUM_VERSION = "{values["site"]}";\n'
        ),
    }
    for name, content in files.items():
        path = root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")


def test_one_version_everywhere_is_returned(tmp_path):
    write(tmp_path)
    assert require_one_version(tmp_path, tmp_path / "session") == "1.0.0.2"


@pytest.mark.parametrize(
    ("place", "name"),
    [
        ("export", "the export"),
        ("scripts", "server-scripts"),
        ("citations", "citations.lock.json"),
        ("references", "lib/game"),
        ("site", "version.ts"),
    ],
)
def test_an_older_version_anywhere_is_named(tmp_path, place, name):
    write(tmp_path, **{place: "1.0.0.1"})
    with pytest.raises(
        VersionMismatch, match=rf"game versions differ.*{name} has 1\.0\.0\.1"
    ):
        require_one_version(tmp_path, tmp_path / "session")


@pytest.mark.parametrize("place", ["export_build", "scripts_build", "citations_build"])
def test_another_build_of_the_same_version_is_refused(tmp_path, place):
    write(tmp_path, **{place: "19"})
    with pytest.raises(VersionMismatch, match="Steam builds differ"):
        require_one_version(tmp_path, tmp_path / "session")
