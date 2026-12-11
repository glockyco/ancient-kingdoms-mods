"""Publishing and reconciliation for entity artwork.

Every image the website serves for a game entity goes through this module, whatever
its origin: sprites extracted from the game by DataExporter, and achievement art
downloaded from Steam. That gives the compendium one path rule, one delivery format,
and one place where artwork is reconciled against redaction.

The published path is a pure function of ``(domain, entity_id, kind)``. Entity ids are
used verbatim rather than rewritten, so a consumer that knows the id can construct the
URL without a lookup, and an id that cannot appear in a path fails the build instead of
being silently mangled into a different one.
"""

import re
import sqlite3
from dataclasses import dataclass
from enum import Enum
from pathlib import Path

from PIL import Image
from rich.console import Console

console = Console()

# Published directory per manifest domain. Adding a domain is deliberate: an unknown
# one raises rather than guessing a plural.
DOMAIN_DIRECTORIES = {
    "achievement": "achievements",
    "item": "items",
    "monster": "monsters",
    "npc": "npcs",
    "pet": "pets",
    "skill": "skills",
    "class": "classes",
    "profession": "professions",
    "gathering_resource": "gathering_resources",
    "chest": "chests",
    "zone": "zones",
    "virtue_shrine": "virtue_shrines",
    "market": "markets",
    "world": "world",
}

# The table that owns each domain's entities, used to reconcile artwork against
# redaction. None explicitly registers a domain without an owning entity table.
DOMAIN_TABLES: dict[str, str | None] = {
    "achievement": "achievements",
    "item": "items",
    "monster": "monsters",
    "npc": "npcs",
    "pet": "pets",
    "skill": "skills",
    "class": "classes",
    "profession": "professions",
    "gathering_resource": "gathering_resources",
    "chest": "chests",
    "zone": "zones",
    "virtue_shrine": "virtue_shrines",
    "market": "market_definitions",
    "world": None,
}

# Path segments must survive a URL and a filesystem untouched. Uppercase is allowed
# because achievement ids are uppercase in the game data.
SEGMENT_PATTERN = re.compile(r"^[A-Za-z0-9._-]+$")

PUBLISHED_SUFFIX = ".webp"

# WebP effort, per encoding. Higher settings search harder for a smaller file.
#
# Lossless sprites use 4. Measured over 400 random icons, setting 6 took 16.91
# seconds against 0.64 for setting 4, and produced 7.5 KiB less across the
# sample. Extrapolated over the whole set that is 27 times the encoding time of
# a build for 1.3 percent of 4.74 MiB.
#
# Photographs use 6. About 70 images take that path at roughly 1 ms each, so the
# effort costs nothing there.
SPRITE_ENCODE_METHOD = 4
PHOTO_ENCODE_METHOD = 6

# Quality for photographic sources. Measured at -59% against the JPEG originals with
# no visible change at the sizes the site renders them.
PHOTO_QUALITY = 80


class Encoding(Enum):
    """How a source image should be published.

    SPRITE art is pixel art shown deliberately larger than its source, so it is encoded
    losslessly and its fully transparent padding is trimmed. SPRITE_NATIVE preserves
    the complete source canvas. PHOTO art is encoded lossily.
    """

    SPRITE = "sprite"
    SPRITE_NATIVE = "sprite_native"
    PHOTO = "photo"


@dataclass(frozen=True)
class PublishedAsset:
    """An image written to the website's static directory."""

    public_path: str
    width: int
    height: int


def validate_segment(value: str, *, label: str) -> str:
    """Return ``value`` unchanged, or raise if it cannot be a path segment."""
    if not SEGMENT_PATTERN.match(value):
        raise ValueError(
            f"{label} '{value}' cannot be published verbatim: "
            f"expected only letters, digits, '.', '_' or '-'"
        )
    return value


def derive_public_path(domain: str, entity_id: str, kind: str) -> str:
    """Return the static-relative path for one asset.

    This is the single definition of where artwork lives. `entityImageUrl` in the
    website mirrors it, and `test_public_paths_are_derivable` pins the two together.
    """
    try:
        directory = DOMAIN_DIRECTORIES[domain]
    except KeyError:
        raise ValueError(
            f"Unknown visual asset domain '{domain}'. "
            f"Add it to DOMAIN_DIRECTORIES to publish its artwork."
        ) from None

    validate_segment(entity_id, label="Entity id")
    validate_segment(kind, label="Asset kind")
    return f"images/{directory}/{entity_id}/{kind}{PUBLISHED_SUFFIX}"


def runtime_encoding(domain: str, kind: str) -> Encoding:
    """Select the delivery contract for a runtime manifest asset."""
    if (domain, kind) == ("world", "map"):
        return Encoding.PHOTO
    if domain == "monster" and kind in {"portrait", "bestiary"}:
        return Encoding.SPRITE_NATIVE
    return Encoding.SPRITE


def _asset_form(
    image: Image.Image, encoding: Encoding, domain: str, kind: str
) -> Image.Image:
    published = _published_form(image, encoding)
    if (domain, kind) == ("world", "map") and published.width > 2400:
        return published.resize(
            (2400, max(1, round(published.height * 2400 / published.width))),
            Image.Resampling.LANCZOS,
        )
    return published


def _published_form(image: Image.Image, encoding: Encoding) -> Image.Image:
    """The image as it will be published.

    A sprite loses its fully transparent padding, so its published size differs
    from its source size. Anything that reports the size of a published asset
    must read it from here.
    """
    image.load()
    if encoding is not Encoding.SPRITE:
        return image

    rgba = image if image.mode == "RGBA" else image.convert("RGBA")
    alpha_bbox = rgba.getchannel("A").getbbox()
    return rgba if alpha_bbox is None else rgba.crop(alpha_bbox)


def _encode(published: Image.Image, destination: Path, encoding: Encoding) -> None:
    """Write one published image as WebP."""
    if encoding in {Encoding.SPRITE, Encoding.SPRITE_NATIVE}:
        published.save(
            destination,
            "WEBP",
            lossless=True,
            quality=100,
            method=SPRITE_ENCODE_METHOD,
            exact=encoding is Encoding.SPRITE_NATIVE,
        )
    else:
        published.save(
            destination, "WEBP", quality=PHOTO_QUALITY, method=PHOTO_ENCODE_METHOD
        )


def measure(
    source_path: Path,
    *,
    domain: str,
    entity_id: str,
    kind: str,
    encoding: Encoding,
) -> PublishedAsset:
    """The record a source produces, without writing its file.

    A caller that needs the manifest rather than the artwork pays for a decode
    and not for an encode, and it publishes nothing.
    """
    with Image.open(source_path) as image:
        published = _asset_form(image, encoding, domain, kind)
        return PublishedAsset(
            public_path=derive_public_path(domain, entity_id, kind),
            width=published.width,
            height=published.height,
        )


def publish_image(
    image: Image.Image,
    static_dir: Path,
    *,
    domain: str,
    entity_id: str,
    kind: str,
    encoding: Encoding,
) -> PublishedAsset:
    """Encode a loaded PIL image into the website's static directory as WebP."""
    public_path = derive_public_path(domain, entity_id, kind)
    destination = static_dir / public_path
    destination.parent.mkdir(parents=True, exist_ok=True)

    published = _asset_form(image, encoding, domain, kind)
    _encode(published, destination, encoding)

    return PublishedAsset(
        public_path=public_path, width=published.width, height=published.height
    )


def publish(
    source_path: Path,
    static_dir: Path,
    *,
    domain: str,
    entity_id: str,
    kind: str,
    encoding: Encoding,
) -> PublishedAsset:
    """Encode one source image file into the website's static directory as WebP."""
    with Image.open(source_path) as image:
        return publish_image(
            image,
            static_dir,
            domain=domain,
            entity_id=entity_id,
            kind=kind,
            encoding=encoding,
        )


def insert_asset(
    cursor: sqlite3.Cursor,
    *,
    domain: str,
    entity_id: str,
    kind: str,
    export_path: str,
    asset: PublishedAsset,
    source_field: str | None = None,
    source_type: str | None = None,
    source_name: str | None = None,
    sprite_name: str | None = None,
    texture_name: str | None = None,
) -> None:
    """Record one published asset."""
    cursor.execute(
        """
        INSERT INTO visual_assets (
            domain, entity_id, kind, export_path, public_path,
            source_field, source_type, source_name, sprite_name, texture_name,
            width, height
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            domain,
            entity_id,
            kind,
            export_path,
            asset.public_path,
            source_field,
            source_type,
            source_name,
            sprite_name,
            texture_name,
            asset.width,
            asset.height,
        ),
    )


def reconcile(conn: sqlite3.Connection, static_dir: Path) -> int:
    """Drop artwork whose entity no longer exists, then assert what remains.

    Assets are published before redaction runs, because the loaders that publish them
    run before the denormalizers that delete redacted rows. Reconciling afterwards
    means artwork inherits every redaction rule automatically instead of duplicating
    `redactions.toml` here. Returns the number of assets removed.
    """
    cursor = conn.cursor()
    removed = 0

    for domain, table in sorted(DOMAIN_TABLES.items()):
        if table is None:
            continue
        orphans = cursor.execute(
            f"""
            SELECT v.entity_id, v.kind, v.public_path
            FROM visual_assets v
            LEFT JOIN {table} e ON e.id = v.entity_id
            WHERE v.domain = ? AND e.id IS NULL
            """,
            (domain,),
        ).fetchall()

        for entity_id, kind, public_path in orphans:
            published = static_dir / public_path
            published.unlink(missing_ok=True)
            entity_dir = published.parent
            if entity_dir.is_dir() and not any(entity_dir.iterdir()):
                entity_dir.rmdir()
            cursor.execute(
                "DELETE FROM visual_assets WHERE domain = ? AND entity_id = ? AND kind = ?",
                (domain, entity_id, kind),
            )
            removed += 1

    conn.commit()
    _assert_invariants(conn, static_dir)

    if removed:
        console.print(
            f"  Removed {removed} assets for entities excluded from the build"
        )
    return removed


def _assert_invariants(conn: sqlite3.Connection, static_dir: Path) -> None:
    """Fail the build when published artwork disagrees with the database."""
    cursor = conn.cursor()

    for domain, entity_id, kind, public_path in cursor.execute(
        "SELECT domain, entity_id, kind, public_path FROM visual_assets"
    ):
        expected = derive_public_path(domain, entity_id, kind)
        if public_path != expected:
            raise ValueError(
                f"Visual asset {domain}/{entity_id}/{kind} is published at "
                f"'{public_path}' but derives to '{expected}'"
            )
        if not (static_dir / public_path).is_file():
            raise FileNotFoundError(f"Visual asset row has no file: {public_path}")

    collisions = cursor.execute(
        """
        SELECT domain, lower(entity_id), count(DISTINCT entity_id) AS variants
        FROM visual_assets
        GROUP BY domain, lower(entity_id)
        HAVING variants > 1
        """
    ).fetchall()
    if collisions:
        raise ValueError(
            "Entity ids differing only by case collide on case-insensitive "
            f"filesystems: {collisions}"
        )
