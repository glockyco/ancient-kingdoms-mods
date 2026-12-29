"""Resolution and hashing for a local decompiled server-script snapshot."""

from __future__ import annotations

import hashlib
import re
import tomllib
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

SNAPSHOT_METADATA = "SNAPSHOT.toml"

_TYPE_RE = re.compile(r"\b(?:class|struct|interface|enum|record)\s+\w")


def _indent_width(line: str) -> int:
    """Indentation depth of a line, counting a tab as one level."""
    return len(line) - len(line.lstrip("\t "))


@dataclass(frozen=True)
class SnapshotIdentity:
    """Metadata recorded by the snapshot generator."""

    game_version: str | None
    ilspycmd_version: str | None
    steam_build_id: str | None


class UnresolvedCitationError(LookupError):
    """Raised when a cited server-script cannot be found."""


class AmbiguousCitationError(LookupError):
    """Raised when a bare filename maps to multiple snapshot files."""

    def __init__(self, cited: str, candidates: Sequence[str]) -> None:
        self.cited = cited
        self.candidates = tuple(candidates)
        super().__init__(
            f"Citation {cited!r} is ambiguous. Candidates: "
            + ", ".join(self.candidates)
        )


def digest(lines: Sequence[str]) -> str:
    """Hash lines after removing trailing whitespace only."""
    normalized = "\n".join(line.rstrip() for line in lines)
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class _Declaration:
    """One type or member declaration, as a half-open range of line indexes."""

    header: str
    is_type: bool
    start: int
    end: int

    def names(self, symbol: str) -> bool:
        """Whether this declares `symbol`, rather than using it in its header."""
        name = re.escape(symbol)
        if self.is_type:
            return (
                re.search(
                    rf"\b(?:class|struct|interface|enum|record)\s+{name}\b", self.header
                )
                is not None
            )
        match = re.search(
            rf"(?<![\w.]){name}\b(?:<[^>]*>)?\s*(?:[(={{;,]|$)", self.header
        )
        if match is None:
            return False
        before = self.header[: match.start()]
        # A name after the parameter list or the initializer belongs to another member.
        return "(" not in before and "=" not in before


def _declaration_end(lines: Sequence[str], start: int) -> int:
    """Return the index after a declaration that starts on `lines[start]`.

    ILSpy puts each brace on its own line at the indentation of the declaration.
    """
    indent = _indent_width(lines[start])
    index = start + 1
    while index < len(lines) and lines[index].strip():
        width = _indent_width(lines[index])
        if width == indent and lines[index].strip() == "{":
            index += 1
            while index < len(lines) and not (
                _indent_width(lines[index]) == indent
                and lines[index].lstrip().startswith("}")
            ):
                index += 1
            return min(index + 1, len(lines))
        if width <= indent:
            break
        index += 1
    return index


def _declarations(lines: Sequence[str]) -> list[_Declaration]:
    """List every type and member declaration, leaving out locals and statements."""
    found: list[_Declaration] = []
    # Indentation of each enclosing header, and whether it opens a type.
    enclosing: list[tuple[int, bool]] = []
    for index, line in enumerate(lines):
        header = line.strip()
        if not header or header.startswith(("{", "}", "[", "//")):
            continue
        indent = _indent_width(line)
        while enclosing and enclosing[-1][0] >= indent:
            enclosing.pop()
        in_type = not enclosing or enclosing[-1][1]
        is_type = in_type and not header.endswith(";") and bool(_TYPE_RE.search(header))
        enclosing.append((indent, is_type))
        if not in_type:
            continue
        start = index
        # Attributes such as [Command] change what a member does.
        while (
            start
            and lines[start - 1].lstrip().startswith("[")
            and _indent_width(lines[start - 1]) == indent
        ):
            start -= 1
        found.append(
            _Declaration(header, is_type, start, _declaration_end(lines, index))
        )
    return found


class Snapshot:
    """A local server-scripts directory."""

    def __init__(self, root: Path) -> None:
        self.root = root
        self._basename_index: dict[str, list[str]] | None = None
        self._declaration_index: dict[str, tuple[list[str], list[_Declaration]]] = {}

    @property
    def identity(self) -> SnapshotIdentity:
        """Read snapshot metadata, or return unknown identity when absent."""
        metadata_path = self.root / SNAPSHOT_METADATA
        if not metadata_path.exists():
            return SnapshotIdentity(None, None, None)
        with metadata_path.open("rb") as handle:
            metadata = tomllib.load(handle)
        return SnapshotIdentity(
            metadata.get("game_version"),
            metadata.get("ilspycmd_version"),
            metadata.get("steam_build_id"),
        )

    def _build_basename_index(self) -> dict[str, list[str]]:
        if self._basename_index is None:
            index: dict[str, list[str]] = {}
            for path in self.root.rglob("*.cs"):
                relative = path.relative_to(self.root).as_posix()
                index.setdefault(path.name, []).append(relative)
            self._basename_index = index
        return self._basename_index

    def has(self, cited: str) -> bool:
        """Whether the game has a script of this name."""
        return Path(cited).name in self._build_basename_index()

    def resolve(self, cited: str) -> str:
        """Resolve a cited path, preferring a literal snapshot-relative path."""
        candidate = self.root / cited
        if candidate.is_file() and candidate.suffix == ".cs":
            return candidate.relative_to(self.root).as_posix()

        basename = Path(cited).name
        candidates = self._build_basename_index().get(basename, [])
        if not candidates:
            raise UnresolvedCitationError(f"Citation {cited!r} was not found")
        if len(candidates) > 1:
            raise AmbiguousCitationError(cited, sorted(candidates))
        return candidates[0]

    def member(self, rel: str, symbol: str) -> list[str]:
        """Return the code of every declaration of a type or member.

        Overloads and accessor pairs share a name, so all of them are returned.
        A name that is only a quoted key, such as an entry of a text table, returns
        the entry it opens. An unknown name returns nothing.
        """
        if rel not in self._declaration_index:
            lines = (self.root / rel).read_text(encoding="utf-8").splitlines()
            self._declaration_index[rel] = (lines, _declarations(lines))
        lines, declarations = self._declaration_index[rel]
        region = [
            line
            for declaration in declarations
            if declaration.names(symbol)
            for line in lines[declaration.start : declaration.end]
        ]
        if region:
            return region
        for index, line in enumerate(lines):
            if not line.lstrip().startswith(f'"{symbol}"'):
                continue
            indent = _indent_width(line)
            end = index + 1
            while end < len(lines) and _indent_width(lines[end]) >= indent:
                end += 1
            region.extend(lines[index:end])
        return region
