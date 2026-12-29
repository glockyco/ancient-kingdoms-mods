"""An export file that lost a field or its rows stops the build."""

import json

import pytest
from pydantic import Field

from compendium.loaders.export_files import read_record, read_rows
from compendium.models import ExportModel


class Drop(ExportModel):
    item_id: str
    rate: float = 1.0


class Chest(ExportModel):
    id: str
    key_id: str | None = None
    drops: list[Drop] = Field(default_factory=list)
    by_zone: dict[str, Drop] = Field(default_factory=dict)


def chest(**values) -> dict:
    drop = {"item_id": "gem", "rate": 0.5}
    return {
        "id": "one",
        "key_id": None,
        "drops": [drop],
        "by_zone": {"town": drop},
        **values,
    }


def write(tmp_path, content) -> None:
    (tmp_path / "chests.json").write_text(json.dumps(content))


def test_a_complete_file_loads_with_its_nulls(tmp_path):
    write(tmp_path, [chest(), chest(id="two", key_id="key", drops=[])])

    rows = read_rows(tmp_path, "chests.json", Chest)

    assert [(row.id, row.key_id, len(row.drops)) for row in rows] == [
        ("one", None, 1),
        ("two", "key", 0),
    ]


@pytest.mark.parametrize(
    ("values", "field"),
    [
        ({"drops": [{"item_id": "gem"}]}, "drops.rate"),
        ({"by_zone": {"town": {"item_id": "gem"}}}, "by_zone.rate"),
    ],
)
def test_a_nested_record_without_a_field_is_refused(tmp_path, values, field):
    write(tmp_path, [chest(), chest(**values)])

    with pytest.raises(ValueError, match=rf"chests\.json lacks .*: {field}\."):
        read_rows(tmp_path, "chests.json", Chest)


def test_every_absent_field_is_named_once(tmp_path):
    write(tmp_path, [{"id": "one"}, {"id": "two"}])

    with pytest.raises(ValueError, match=r": by_zone, drops, key_id\."):
        read_rows(tmp_path, "chests.json", Chest)


def test_a_single_record_is_checked_too(tmp_path):
    write(tmp_path, {"id": "one"})

    with pytest.raises(ValueError, match="key_id"):
        read_record(tmp_path, "chests.json", Chest)


def test_a_file_without_rows_is_refused(tmp_path):
    write(tmp_path, [])

    with pytest.raises(ValueError, match="holds no rows"):
        read_rows(tmp_path, "chests.json", Chest)


def test_a_missing_file_is_named(tmp_path):
    with pytest.raises(FileNotFoundError, match=r"chests\.json"):
        read_rows(tmp_path, "chests.json", Chest)
