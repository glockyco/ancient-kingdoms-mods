import pytest
from pydantic import ValidationError

from compendium.models import ItemData

ITEM = {
    "id": "soul_ember",
    "name": "Soul Ember",
    "item_type": "general",
    "quality": 2,
    "item_level": 0,
    "primal_essence_value": None,
}


def test_a_field_no_model_declares_stops_the_build():
    with pytest.raises(ValidationError, match="glow_color"):
        ItemData.model_validate({**ITEM, "glow_color": "red"})


def test_a_field_left_out_on_purpose_is_dropped():
    item = ItemData.model_validate({**ITEM, "comments": "Sold by a vendor"})
    assert "comments" not in item.model_dump()
