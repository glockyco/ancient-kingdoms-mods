"""Provenance checking for `Source: server-scripts/...` citations.

The repository hand-writes game mechanics that the game's JSON exports cannot carry.
A comment beside each one names the member of the decompiled server code that it comes
from, in `server-scripts/`, a local ILSpy decompile that Git ignores.

This package parses the citations, finds the members in the local snapshot and compares
their code with the hashes in the tracked `citations.lock.json`. Only hashes are stored,
never decompiled text.
"""

from compendium.citations.lockfile import Lockfile
from compendium.citations.parser import (
    CITATION_EXTENSIONS,
    Reference,
    iter_citation_files,
    parse_block,
    parse_file,
)
from compendium.citations.snapshot import (
    AmbiguousCitationError,
    Snapshot,
    SnapshotIdentity,
    UnresolvedCitationError,
    digest,
)

__all__ = [
    "CITATION_EXTENSIONS",
    "AmbiguousCitationError",
    "Lockfile",
    "Reference",
    "Snapshot",
    "SnapshotIdentity",
    "UnresolvedCitationError",
    "digest",
    "iter_citation_files",
    "parse_block",
    "parse_file",
]
