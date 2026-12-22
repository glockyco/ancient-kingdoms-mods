import json
from collections.abc import Iterator
from contextlib import closing
from pathlib import Path
from sqlite3 import Connection

import pytest
from acquisition_fixtures import database, inputs, item, stage

from compendium.denormalizers.acquisition import derive, normalize, validate
from compendium.loaders.catalog import DATASETS, LoadContext, load_dataset
from compendium.redactions import closure, geometry, rekey, validate_semantics
from compendium.redactions.config import RedactionConfig

EXPORT_NAME = "milldenn_market.json"


def export():
    shelves = [
        ("potions", 0, 13, 1, 4, ["potion", "filler", "potion"]),
        ("plants", 1, 14, 3, 9, ["plant"]),
        ("ores", 2, 7, 1, 9, ["filler"]),
        ("gems", 3, 11, 1, 3, ["filler"]),
        ("equipment_quality_0", 4, 4, 1, 1, ["filler"]),
        ("equipment_quality_1", 4, 13, 1, 1, ["filler"]),
        ("equipment_quality_2", 4, 11, 1, 1, ["filler"]),
        ("equipment_quality_3", 4, 1, 1, 1, ["filler"]),
        ("provisions", 6, 15, 1, 4, ["filler"]),
        ("sundries", 7, 11, 1, 3, ["rod", "potion"]),
    ]
    return {
        "zone_id": "crescent_coast",
        "sub_zone_id": "zone_trigger_milldenn",
        "fountain": {"x": 618.93, "y": 342.06},
        "stalls": [
            {
                "index": index,
                "x": 619.54 + index,
                "y": 335.09,
                "staffed_probability": probability,
            }
            for index, probability in enumerate((1, 1, 1, 1, 1, 0.75, 0.5, 0.25))
        ],
        "stall_count_min": 5,
        "stall_count_max": 8,
        "trader_level_min": 10,
        "trader_level_max": 50,
        "stock_lots_min": 3,
        "stock_lots_max": 5,
        "stock_seconds_min": 180,
        "stock_seconds_max": 300,
        "corpse_seconds": 30,
        "call_seconds_min": 65,
        "call_seconds_max": 105,
        "price_percent_min": 200,
        "price_percent_max": 500,
        "find_time_constant_seconds": 35100,
        "capacity": 6,
        "materials": {
            "plant": {
                "weight": 10,
                "min_amount": 3,
                "max_amount": 9,
                "min_price": 2,
                "max_price": 5,
            },
            "filler": {
                "weight": 1,
                "min_amount": 1,
                "max_amount": 1,
                "min_price": 5,
                "max_price": 10,
            },
        },
        "find_dt_first_seconds": 240,
        "exclusive_seconds": 4500,
        "dungeon_find_share": 0.05,
        "find_blocks_category": 4,
        "buy_range": 2.4,
        "lists": [
            {
                "id": shelf,
                "kind": "shelf",
                "shelf_index": index,
                "category": category,
                "weight": weight,
                "quantity_min": minimum,
                "quantity_max": maximum,
                "first_lot_only": shelf == "equipment_quality_3",
                "price_multiplier": None,
                "item_ids": stock,
            }
            for index, (shelf, category, weight, minimum, maximum, stock) in enumerate(
                shelves
            )
        ]
        + [
            {
                "id": kind,
                "kind": kind,
                "shelf_index": None,
                "category": 5,
                "weight": None,
                "quantity_min": 1,
                "quantity_max": 1,
                "first_lot_only": False,
                "price_multiplier": multiplier,
                "item_ids": [stock],
            }
            for kind, stock, multiplier in (
                ("finds", "boss_accessory", None),
                ("dungeon_finds", "dungeon_crown", 20),
                ("market_finds", "knot", None),
            )
        ],
    }


@pytest.fixture
def conn(tmp_path: Path) -> Iterator[Connection]:
    items = [
        item("potion", buy_price=10, max_stack=20),
        item("plant", buy_price=4, max_stack=20),
        item("rod", buy_price=30, max_stack=1),
        item("filler", buy_price=7, max_stack=20),
        item("boss_accessory", buy_price=600, max_stack=1),
        item("dungeon_crown", buy_price=900, max_stack=1),
        item("knot", buy_price=3600, max_stack=1),
        item("cap_reward"),
    ]
    with closing(database(tmp_path)) as db:
        db.executescript("""
            INSERT INTO zones (id,zone_id,name,level_median)
            VALUES ('crescent_coast',4,'Crescent Coast',25);
            INSERT INTO zone_triggers (id,name,zone_id) VALUES
                ('zone_trigger_milldenn','Milldenn',4), ('other_trigger','Other',1);
            INSERT INTO progression_rules VALUES (1,50,200,1,1);
        """)
        db.executemany(
            "INSERT INTO items (id,name,buy_price,max_stack) VALUES (?,?,?,?)",
            (
                (row["id"], row["name"], row["buy_price"], row["max_stack"])
                for row in items
            ),
        )
        stage(db, inputs(items=items))
        yield db


def load(conn, tmp_path):
    dataset = next(d for d in DATASETS if d.id == "milldenn_market")
    load_dataset(LoadContext(conn, tmp_path, tmp_path / "curated"), dataset)


def test_market_export_round_trips_positions_rules_and_ordered_stock(conn, tmp_path):
    (tmp_path / EXPORT_NAME).write_text(json.dumps(export()))
    load(conn, tmp_path)

    assert conn.execute("""
        SELECT id,zone_id,sub_zone_id,fountain_x,fountain_y,stock_seconds_min,stock_seconds_max,
               price_percent_min,price_percent_max,find_time_constant_seconds,exclusive_seconds
        FROM market_definitions
    """).fetchall() == [
        (
            "milldenn_market",
            "crescent_coast",
            "zone_trigger_milldenn",
            618.93,
            342.06,
            180,
            300,
            200,
            500,
            35100,
            4500,
        )
    ]
    assert conn.execute("""
        SELECT id,position_x,position_y,staffed_probability FROM market_stalls ORDER BY stall_index
    """).fetchall() == [
        (f"market_stall_{index}", 619.54 + index, 335.09, probability)
        for index, probability in enumerate((1, 1, 1, 1, 1, 0.75, 0.5, 0.25))
    ]
    assert conn.execute("""
        SELECT kind,shelf_index,category,weight,quantity_min,quantity_max,first_lot_only,
               price_multiplier,item_count
        FROM market_lists WHERE list_order IN (0,7,10,11,12) ORDER BY list_order
    """).fetchall() == [
        ("shelf", 0, 0, 13, 1, 4, 0, None, 3),
        ("shelf", 7, 4, 1, 1, 1, 1, None, 1),
        ("finds", None, 5, None, 1, 1, 0, None, 1),
        ("dungeon_finds", None, 5, None, 1, 1, 0, 20, 1),
        ("market_finds", None, 5, None, 1, 1, 0, None, 1),
    ]
    assert conn.execute("""
        SELECT ordinal,item_id FROM market_list_items WHERE list_id='potions' ORDER BY ordinal
    """).fetchall() == [(0, "potion"), (1, "filler"), (2, "potion")]


def test_missing_file_fails_composition(conn, tmp_path):
    with pytest.raises(FileNotFoundError, match=r"milldenn_market\.json"):
        load(conn, tmp_path)
    assert conn.execute("SELECT id FROM market_definitions").fetchall() == []


@pytest.mark.parametrize(
    "change,message",
    [
        (lambda data: data.update(zone_id="unknown_zone"), "zone 'unknown_zone'"),
        (
            lambda data: data.update(sub_zone_id="unknown_trigger"),
            "sub-zone 'unknown_trigger'",
        ),
        (
            lambda data: data.update(sub_zone_id="other_trigger"),
            "sub-zone 'other_trigger'",
        ),
        (lambda data: data["lists"][0]["item_ids"].append("absent"), "item 'absent'"),
        (
            lambda data: data["lists"][0].update(item_ids=[]),
            "shelf needs a weight and stock",
        ),
        (
            lambda data: data["stalls"][1].update(index=0),
            "stalls must cover every index",
        ),
    ],
)
def test_bad_references_or_malformed_stock_fail_before_loading(
    conn, tmp_path, change, message
):
    payload = export()
    change(payload)
    (tmp_path / EXPORT_NAME).write_text(json.dumps(payload))
    with pytest.raises(ValueError, match=message):
        load(conn, tmp_path)
    assert conn.execute("SELECT id FROM market_definitions").fetchall() == []


def test_market_lots_derive_an_offer_per_item_and_stock_list(conn, tmp_path):
    (tmp_path / EXPORT_NAME).write_text(json.dumps(export()))
    load(conn, tmp_path)
    normalize(conn)
    derive(conn)
    rekey(conn)
    validate(conn)
    validate_semantics(conn)

    assert conn.execute("""
        SELECT d.offered_item_id,d.list_id,d.multiplicity,m.rule_id,m.rooted,m.source_level_hint,
               g.phase,g.quantity_rule,c.resource_kind,c.amount,o.yield_rule,o.delivery,
               o.amount_min,o.amount_max,i.max_stack
        FROM acquisition_methods m JOIN acquisition_market_details d ON d.id=m.id
        JOIN acquisition_cost_groups g ON g.method_id=m.id
        JOIN acquisition_inputs c ON c.cost_group_id=g.id
        JOIN acquisition_outputs o ON o.method_id=m.id
        JOIN items i ON i.id=o.item_id
        WHERE m.kind='market' AND d.offered_item_id!='filler'
        ORDER BY d.offered_item_id,d.list_id
    """).fetchall() == [
        (
            identity,
            shelf,
            count,
            "market",
            1,
            10,
            "purchase",
            "market_lot",
            "gold",
            price,
            "market_lot",
            "inventory",
            minimum,
            maximum,
            stack,
        )
        for identity, shelf, count, price, minimum, maximum, stack in (
            ("boss_accessory", "finds", 1, 600, 1, 1, 1),
            ("dungeon_crown", "dungeon_finds", 1, 900, 1, 1, 1),
            ("knot", "market_finds", 1, 3600, 1, 1, 1),
            ("plant", "plants", 1, 4, 3, 9, 20),
            ("potion", "potions", 2, 10, 1, 4, 20),
            ("potion", "sundries", 1, 10, 1, 3, 20),
            # Consumers cap the roll at max_stack, not the persisted roll bounds.
            ("rod", "sundries", 1, 30, 1, 3, 1),
        )
    ]
    assert conn.execute("""
        SELECT p.market_stall_id FROM acquisition_providers_market_stalls p
        JOIN acquisition_market_details d ON d.id=p.method_id
        WHERE d.offered_item_id='knot' ORDER BY p.market_stall_id
    """).fetchall() == [(f"market_stall_{index}",) for index in range(8)]


def test_market_coordinates_are_suppressed_without_losing_offers(conn, tmp_path):
    payload = export()
    payload["lists"][-3]["item_ids"].clear()
    (tmp_path / EXPORT_NAME).write_text(json.dumps(payload))
    load(conn, tmp_path)
    normalize(conn)
    redactions = RedactionConfig(suppress_position_zone_ids={"crescent_coast"})

    geometry.run(conn, redactions)
    derive(conn)
    rekey(conn)
    validate(conn)
    validate_semantics(conn, redactions)

    assert conn.execute(
        "SELECT fountain_x,fountain_y FROM market_definitions"
    ).fetchone() == (None, None)
    assert conn.execute("""
        SELECT s.id,s.position_x,s.position_y,s.staffed_probability
        FROM market_stalls s JOIN acquisition_providers_market_stalls p ON p.market_stall_id=s.id
        JOIN acquisition_market_details d ON d.id=p.method_id WHERE d.offered_item_id='knot'
        ORDER BY s.stall_index
    """).fetchall() == [
        (f"market_stall_{index}", None, None, probability)
        for index, probability in enumerate((1, 1, 1, 1, 1, 0.75, 0.5, 0.25))
    ]


def test_hidden_stock_does_not_change_the_list_size_used_for_odds(conn, tmp_path):
    (tmp_path / EXPORT_NAME).write_text(json.dumps(export()))
    load(conn, tmp_path)
    normalize(conn)
    redactions = RedactionConfig(exclude_entity_ids={"filler"})

    removals, refs = closure.decide(conn, redactions)
    closure.apply(conn, removals, refs)
    derive(conn)
    rekey(conn)
    validate(conn)
    validate_semantics(conn, redactions)

    assert conn.execute("""
        SELECT l.item_count,mi.ordinal,mi.item_id,d.multiplicity
        FROM market_lists l JOIN market_list_items mi ON mi.list_id=l.id
        JOIN acquisition_market_details d ON d.list_id=l.id AND d.offered_item_id=mi.item_id
        WHERE l.id='potions' ORDER BY mi.ordinal
    """).fetchall() == [(3, 0, "potion", 2), (3, 2, "potion", 2)]
