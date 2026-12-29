"""Export files with every field, as DataExporter writes them."""

import json
from collections.abc import Iterable
from typing import Any

from pydantic import BaseModel


def export_json(model: type[BaseModel], rows: Iterable[dict[str, Any]]) -> str:
    """Fill the fields a test doesn't care about with their defaults."""
    return json.dumps([model.model_validate(row).model_dump() for row in rows])
