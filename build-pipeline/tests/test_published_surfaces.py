"""The scan of what the website build published, which gates a release."""

import json

import pytest

from compendium.commands import redactions
from compendium.redactions.config import RedactionConfig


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
    ):
        (website / directory).mkdir(parents=True)
    for name in ("compendium.db", "compendium.db.gz", "search-index.json.gz"):
        (website / "data" / name).touch()
    write_index(website, {"kind": "item", "id": "sword", "href": "/items/sword"})
    (website / ".svelte-kit/output/prerendered/pages/a.html").write_text("<p>Sword</p>")
    monkeypatch.setattr(
        redactions, "_scan_identifiers", lambda *_: {"rekindle", "drassari_lance"}
    )
    monkeypatch.setattr(redactions, "resolve_export_session", lambda _: session)
    monkeypatch.setattr(redactions, "load_redactions", RedactionConfig)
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


@pytest.mark.parametrize(
    "surface",
    ["data/search-index.json", "static/images", ".svelte-kit/output/prerendered"],
)
def test_a_surface_that_is_not_built_fails(site, surface, capsys):
    (site / surface).rename(site / "elsewhere")

    assert result(site) == 1
    assert "is not built" in capsys.readouterr().out
