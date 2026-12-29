"""A map whose world a patch changed can't stay online unnoticed."""

import json

import pytest

from compendium.map_world import StaleMap, record_world, require_current_map

BEFORE = "2026-01-01T10:00:00.1234567Z"
AFTER = "2026-01-01T12:00:00.1234567Z"
EXPORTED = "2026-01-01T11:00:00.123456Z"


@pytest.fixture
def folders(tmp_path):
    session, screenshots = tmp_path / "session", tmp_path / "screenshots"
    session.mkdir()
    screenshots.mkdir()
    export(session)
    capture(screenshots, AFTER)
    return session, screenshots


def export(session, **digests) -> None:
    files = {
        "zone_info.json": "a",
        "zone_triggers.json": "b",
        "images/world/map.png": "c",
        "items.json": "d",
        **digests,
    }
    manifest = {
        "started_at": EXPORTED,
        "files": [{"path": path, "sha256": digest} for path, digest in files.items()],
    }
    (session / "manifest.json").write_text(json.dumps(manifest))


def capture(screenshots, timestamp: str) -> None:
    (screenshots / "metadata.json").write_text(json.dumps({"timestamp": timestamp}))


def test_a_capture_after_the_export_shows_its_world(folders):
    record_world(*folders, accept=False)
    require_current_map(*folders)


def test_a_patch_without_a_new_world_keeps_the_map(folders):
    record_world(*folders, accept=False)
    export(folders[0], **{"items.json": "new"})
    require_current_map(*folders)


@pytest.mark.parametrize(
    "path", ["zone_info.json", "zone_triggers.json", "images/world/map.png"]
)
def test_a_changed_world_needs_a_capture_or_an_acceptance(folders, path):
    record_world(*folders, accept=False)
    capture_time = json.loads((folders[1] / "metadata.json").read_text())
    export(folders[0], **{path: "new"})
    with pytest.raises(StaleMap, match=f"changed since the map screenshots: {path}"):
        require_current_map(*folders)

    record_world(*folders, accept=True)

    require_current_map(*folders)
    assert json.loads((folders[1] / "metadata.json").read_text()) == capture_time


def test_an_old_capture_is_not_tied_to_a_newer_export(folders):
    capture(folders[1], BEFORE)
    with pytest.raises(StaleMap, match="Nobody recorded"):
        record_world(*folders, accept=False)


def test_tiles_can_be_cut_again_from_an_accepted_capture(folders):
    capture(folders[1], BEFORE)
    record_world(*folders, accept=True)
    record_world(*folders, accept=False)


def test_a_new_capture_needs_new_tiles(folders):
    capture(folders[1], BEFORE)
    record_world(*folders, accept=True)
    capture(folders[1], AFTER)
    with pytest.raises(StaleMap, match="newer than the map"):
        require_current_map(*folders)
