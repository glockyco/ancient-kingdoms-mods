"""The scan of what the website build published, which gates a release."""

import gzip
import json
import sqlite3

import pytest

from compendium.commands import redactions
from compendium.commands.tiles import blanked_areas_digest
from compendium.redactions.config import RedactionConfig

WITHHELD_AREA = {
    "bounds_min_x": 0,
    "bounds_min_y": 0,
    "bounds_max_x": 10,
    "bounds_max_y": 10,
}


@pytest.fixture
def site(tmp_path, monkeypatch):
    """A complete build that publishes nothing removed."""
    session = tmp_path / "session"
    session.mkdir()
    (session / "chambers_of_chaos.json").write_text("{}")
    website = tmp_path / "website"
    for directory in (
        "data",
        "static/images/items/sword",
        ".svelte-kit/output/prerendered/pages",
        ".svelte-kit/output/server",
        ".svelte-kit/output/client/tiles",
    ):
        (website / directory).mkdir(parents=True)
    for name in ("compendium.db", "compendium.db.gz", "search-index.json.gz"):
        (website / "data" / name).touch()
    write_index(website, {"kind": "item", "id": "sword", "href": "/items/sword"})
    (website / ".svelte-kit/output/prerendered/pages/a.html").write_text("<p>Sword</p>")
    (website / ".svelte-kit/output/client/tiles/tiles-manifest.json").write_text(
        json.dumps({"blanked_areas": blanked_areas_digest([WITHHELD_AREA])})
    )
    monkeypatch.setattr(
        redactions, "_scan_identifiers", lambda *_: {"rekindle", "drassari_lance"}
    )
    monkeypatch.setattr(redactions, "resolve_export_session", lambda _: session)
    monkeypatch.setattr(redactions, "load_redactions", RedactionConfig)
    monkeypatch.setattr(redactions, "load_excluded_zones", lambda _: [WITHHELD_AREA])
    return website


def write_index(website, document):
    # "The essence rekindles the power within" puts these words in the dictionary.
    index = {"index": [["rekindles", {}], ["rekindle", {}]]}
    (website / "data/search-index.json").write_text(
        json.dumps({"docs": [document], "index": index})
    )


def result(website):
    config = {"paths": {"website_dir": "website", "export_dir": "exported-data"}}
    return redactions._verify(website.parent, config)


def test_an_ordinary_word_in_the_search_dictionary_passes(site):
    assert result(site) == 0


def test_a_removed_entity_among_the_search_results_fails(site, capsys):
    write_index(site, {"kind": "skill", "id": "x", "href": "/skills/rekindle"})

    assert result(site) == 1
    assert "names rekindle" in capsys.readouterr().out


def test_a_removed_entity_on_a_page_fails(site):
    page = site / ".svelte-kit/output/prerendered/pages/a.html"
    page.write_text('<a href="/items/drassari_lance">Lance</a>')

    assert result(site) == 1


@pytest.mark.parametrize("script", ["client/app.js", "server/chunk.js"])
def test_a_removed_entity_in_a_script_bundle_fails(site, script):
    (site / ".svelte-kit/output" / script).write_text('const id="drassari_lance"')

    assert result(site) == 1


def test_a_removed_entity_in_the_compressed_browser_database_fails(site):
    conn = sqlite3.connect(":memory:")
    conn.execute("CREATE TABLE items (id TEXT)")
    conn.execute("INSERT INTO items VALUES ('drassari_lance')")
    conn.commit()
    copy = site / ".svelte-kit/output/client/compendium.db.gz"
    copy.write_bytes(gzip.compress(conn.serialize()))

    assert result(site) == 1


def test_a_compressed_search_index_is_read_through_its_documents(site):
    copy = site / ".svelte-kit/output/client/search-index.json.gz"
    copy.write_bytes(gzip.compress((site / "data/search-index.json").read_bytes()))
    assert result(site) == 0

    write_index(site, {"kind": "skill", "id": "rekindle", "href": "/"})
    copy.write_bytes(gzip.compress((site / "data/search-index.json").read_bytes()))
    write_index(site, {"kind": "item", "id": "sword", "href": "/items/sword"})
    assert result(site) == 1


def test_tiles_made_before_a_zone_was_withheld_fail(site, monkeypatch, capsys):
    newly_withheld = {**WITHHELD_AREA, "bounds_max_x": 50}
    monkeypatch.setattr(
        redactions, "load_excluded_zones", lambda _: [WITHHELD_AREA, newly_withheld]
    )

    assert result(site) == 1
    assert "Run `compendium tiles`" in " ".join(capsys.readouterr().out.split())


@pytest.mark.parametrize(
    "surface",
    [
        "data/search-index.json",
        "static/images",
        ".svelte-kit/output/prerendered",
        ".svelte-kit/output/client",
        ".svelte-kit/output/server",
        ".svelte-kit/output/client/tiles/tiles-manifest.json",
    ],
)
def test_a_surface_that_is_not_built_fails(site, surface, capsys):
    (site / surface).rename(site / "elsewhere")

    assert result(site) == 1
    assert "is not built" in capsys.readouterr().out
