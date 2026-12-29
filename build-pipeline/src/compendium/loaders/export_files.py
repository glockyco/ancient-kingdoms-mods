"""Read export files into their models and refuse an incomplete one.

A model gives most fields a default, so that code can build a small record. In an export file, a
default would hide that the exporter stopped writing the field: every skill would become usable in
dungeons, for example. The exporter writes every field, with null for "none", so a field that is not
in the file is an error, and so is a file without rows.
"""

from collections.abc import Iterator
from pathlib import Path

from pydantic import BaseModel, TypeAdapter


def _absent_fields(value: object, path: str = "") -> Iterator[str]:
    if isinstance(value, BaseModel):
        for name in type(value).model_fields:
            if name in value.model_fields_set:
                yield from _absent_fields(getattr(value, name), f"{path}{name}.")
            else:
                yield f"{path}{name}"
    elif isinstance(value, (list, tuple)):
        for item in value:
            yield from _absent_fields(item, path)
    elif isinstance(value, dict):
        for item in value.values():
            yield from _absent_fields(item, path)


def require_every_field(name: str, value: object) -> None:
    """Refuse a record that left a field of its model to the default."""
    absent = sorted(set(_absent_fields(value)))
    if absent:
        raise ValueError(
            f"{name} lacks fields that its model declares: {', '.join(absent)}. "
            "Export again with the current DataExporter, or remove the field from the model."
        )


def _read(directory: Path, name: str) -> bytes:
    path = directory / name
    if not path.is_file():
        raise FileNotFoundError(
            f"Required input is missing: {path}. Run the DataExporter mod in the game."
        )
    return path.read_bytes()


def read_record[Model: BaseModel](
    directory: Path, name: str, model: type[Model]
) -> Model:
    """Read an export file that holds one record."""
    record = model.model_validate_json(_read(directory, name))
    require_every_field(name, record)
    return record


def read_rows[Model: BaseModel](
    directory: Path, name: str, model: type[Model]
) -> list[Model]:
    """Read an export file that holds a list of records."""
    rows = TypeAdapter(list[model]).validate_json(_read(directory, name))  # type: ignore[valid-type]
    if not rows:
        raise ValueError(f"{name} holds no rows. The exporter found nothing.")
    require_every_field(name, rows)
    return rows
