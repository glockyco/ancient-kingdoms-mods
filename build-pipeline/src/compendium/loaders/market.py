"""Load Milldenn Market stock, stall positions and game rule values."""

import json
import sqlite3
from collections import Counter
from pathlib import Path

from rich.console import Console

from compendium.models import MilldennMarketData

console = Console()

EXPORT_NAME = "milldenn_market.json"
MARKET_ID = "milldenn_market"


def _validate_references(conn: sqlite3.Connection, export: MilldennMarketData) -> None:
    zone = conn.execute(
        "SELECT zone_id FROM zones WHERE id=?", (export.zone_id,)
    ).fetchone()
    if zone is None:
        raise ValueError(f"{EXPORT_NAME}: zone {export.zone_id!r} is not in zones")
    if not conn.execute(
        "SELECT 1 FROM zone_triggers WHERE id=? AND zone_id=?",
        (export.sub_zone_id, zone[0]),
    ).fetchone():
        raise ValueError(
            f"{EXPORT_NAME}: sub-zone {export.sub_zone_id!r} is not in {export.zone_id!r}"
        )
    item_ids = dict.fromkeys(item for row in export.lists for item in row.item_ids)
    for item in item_ids:
        if not conn.execute("SELECT 1 FROM items WHERE id=?", (item,)).fetchone():
            raise ValueError(f"{EXPORT_NAME}: item {item!r} is not in items")


def load_market(conn: sqlite3.Connection, export_dir: Path) -> None:
    console.print("Loading Milldenn Market...")
    path = export_dir / EXPORT_NAME
    if not path.is_file():
        raise FileNotFoundError(
            f"Required input is missing: {path}. Run the DataExporter mod in the game."
        )
    export = MilldennMarketData.model_validate_json(path.read_bytes())
    _validate_references(conn, export)

    definition = export.model_dump(exclude={"fountain", "stalls", "lists", "materials"})
    definition.update(
        id=MARKET_ID, fountain_x=export.fountain.x, fountain_y=export.fountain.y
    )
    conn.execute(
        f"INSERT INTO market_definitions ({','.join(definition)}) "
        f"VALUES ({','.join('?' for _ in definition)})",
        tuple(definition.values()),
    )
    conn.executemany(
        "INSERT INTO market_stalls (id,market_id,stall_index,position_x,position_y,"
        "zone_id,sub_zone_id,staffed_probability) VALUES (?,?,?,?,?,?,?,?)",
        (
            (
                f"market_stall_{stall.index}",
                MARKET_ID,
                stall.index,
                stall.x,
                stall.y,
                export.zone_id,
                export.sub_zone_id,
                stall.staffed_probability,
            )
            for stall in export.stalls
        ),
    )
    conn.executemany(
        "INSERT INTO market_lists (id,market_id,kind,list_order,shelf_index,category,"
        "weight,quantity_min,quantity_max,first_lot_only,price_multiplier,item_count,total_weight) "
        "VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (
            (
                row.id,
                MARKET_ID,
                row.kind,
                ordinal,
                row.shelf_index,
                row.category,
                row.weight,
                row.quantity_min,
                row.quantity_max,
                row.first_lot_only,
                row.price_multiplier,
                len(row.item_ids),
                sum(
                    export.materials[item].weight if item in export.materials else 1
                    for item in row.item_ids
                ),
            )
            for ordinal, row in enumerate(export.lists)
        ),
    )
    conn.executemany(
        "INSERT INTO market_list_items (list_id,ordinal,item_id) VALUES (?,?,?)",
        (
            (row.id, ordinal, item)
            for row in export.lists
            for ordinal, item in enumerate(row.item_ids)
        ),
    )
    # Source: server-scripts/MilldennMarketGoods.cs:MakeLot,Pick
    price_bands = {
        "finds": (800, 1500),
        "market_finds": (500, 1000),
        "equipment_quality_3": (300, 600),
    }
    for row in export.lists:
        if not row.item_ids:
            continue
        prices = price_bands.get(
            row.id, (export.price_percent_min, export.price_percent_max)
        )
        if row.price_multiplier is not None:
            prices = (row.price_multiplier * 100,) * 2
        offers = {}
        for item, multiplicity in Counter(row.item_ids).items():
            material = export.materials.get(item)
            offers[item] = {
                "multiplicity": multiplicity,
                "selection_weight": multiplicity * (material.weight if material else 1),
                "min_price_percent": material.min_price * 100
                if material
                else prices[0],
                "max_price_percent": material.max_price * 100
                if material
                else prices[1],
                "quantity_min": material.min_amount if material else row.quantity_min,
                "quantity_max": material.max_amount if material else row.quantity_max,
            }
        payload = {"id": row.id, "market_id": MARKET_ID, "offers": offers}
        conn.execute(
            "INSERT INTO _acquisition_input_market (id,payload) VALUES (?,?)",
            (row.id, json.dumps(payload)),
        )
    conn.commit()
    console.print(
        f"  [green]OK[/green] Loaded {len(export.stalls)} stalls and {len(export.lists)} stock lists"
    )
