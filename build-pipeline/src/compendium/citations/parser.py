"""Parser for Source: server-scripts provenance comments."""

from __future__ import annotations

import re
import subprocess
from dataclasses import dataclass
from itertools import pairwise
from pathlib import Path

CITATION_EXTENSIONS = frozenset({".ts", ".js", ".svelte", ".py", ".sql", ".cs"})

_SOURCE_RE = re.compile(r"[Ss]ources?:\s*server-scripts")
# Line numbers are read so that the check can reject them instead of missing them.
_LOCATOR = r"(?:[0-9]+(?:-[0-9]+)?|[A-Za-z_][A-Za-z0-9_]*)"
_FILE_RE = re.compile(
    r"(?:server-scripts/)?"
    r"((?:[A-Za-z0-9_.]+/)*[A-Z][A-Za-z0-9_]*\.cs)"
    rf"(?::({_LOCATOR}(?:,{_LOCATOR})*))?"
)
# A line number beside a citation, as in "Player.cs:Update, 120-130".
_BARE_LINES_RE = re.compile(r"(?<![\w:.\-])(\d{2,5}(?:-\d{2,5})?)(?![\w.\-])")
_PAREN_RE = re.compile(r"\([^()]*\)")
_DASH_RE = re.compile(r" [—–] ")
_COMMENT_RE = re.compile(r"^\s*(?://|\*|#|--|<!--)\s*")


@dataclass(frozen=True)
class Reference:
    """One place that cites a script, and the member it names there."""

    file: str
    locator: str | None
    source_path: str
    line: int
    claim: str = ""

    @property
    def is_line_number(self) -> bool:
        """Whether it names lines, which move with every game update."""
        return self.locator is not None and self.locator[0].isdigit()


def _blank_parentheses(text: str) -> str:
    """Replace every parenthesized span with equal-length spaces."""
    while True:
        blanked = _PAREN_RE.sub(lambda match: " " * len(match.group()), text)
        if blanked == text:
            return text
        text = blanked


def _before_prose(text: str) -> str:
    """Return only the citation side of a prose dash."""
    match = _DASH_RE.search(text)
    return text[: match.start()] if match else text


def _claim_prose(blob: str) -> str:
    """Return what a citation block says after its first prose dash or its citations."""
    match = _DASH_RE.search(blob)
    if match is None:
        cited = list(_FILE_RE.finditer(_blank_parentheses(blob)))
        tail = blob[cited[-1].end() :] if cited else ""
    else:
        tail = blob[match.end() :]
    lines = [
        _COMMENT_RE.sub("", line).strip()
        for line in tail.split("-->", 1)[0].splitlines()
    ]
    return " ".join(line for line in lines if line).lstrip(" .,;:")


def _parse_blob(blob: str) -> list[tuple[str, str | None, int]]:
    """Parse a citation block, returning file, locator and offset in the block."""
    visible = _before_prose(_blank_parentheses(blob))
    references: list[tuple[str, str | None, int]] = []
    cited = list(_FILE_RE.finditer(visible))
    ends = [match.start() for match in cited[1:]] + [len(visible)]
    for match, gap_end in zip(cited, ends):
        file_name, locators = match.groups()
        parts = locators.split(",") if locators else [None]
        references += [(file_name, part, match.start()) for part in parts]
        references += [
            (file_name, bare.group(1), bare.start())
            for bare in _BARE_LINES_RE.finditer(visible, match.end(), gap_end)
        ]
    return references


def parse_block(blob: str) -> list[tuple[str, str | None]]:
    """Parse one citation blob without source-file metadata."""
    return [(file_name, locator) for file_name, locator, _ in _parse_blob(blob)]


def _is_continuation(line: str) -> bool:
    """Whether a comment line continues a citation block with another script."""
    match = _COMMENT_RE.match(line)
    return match is not None and ".cs" in line[match.end() :]


def _ends_in_html(line: str, inside: bool) -> bool:
    """Whether an HTML comment is still open after a line."""
    opened, closed = line.rfind("<!--"), line.rfind("-->")
    return inside if opened == closed else opened > closed


def _comment_rest(lines: list[str], index: int, in_html: bool) -> list[str]:
    """Return the comment text from `lines[index]` to the next citation or its end.

    A claim often runs past the lines that hold its citations. The lines of an HTML
    comment carry no marker of their own.
    """
    rest: list[str] = []
    previous = lines[index - 1]
    while index < len(lines) and "-->" not in previous and "*/" not in previous:
        line = lines[index]
        if _SOURCE_RE.search(line) or not (in_html or _COMMENT_RE.match(line)):
            break
        body = _COMMENT_RE.sub("", line).split("-->", 1)[0].strip()
        if body in {"", "/"}:
            break
        rest.append(body)
        previous = line
        index += 1
    return rest


def parse_file(path: Path, text: str) -> list[Reference]:
    """Parse all citations in a file's text."""
    lines = text.splitlines()
    references: list[Reference] = []
    in_html = False
    index = 0
    while index < len(lines):
        # Keep only the citation side of the introducer, so a plural "Sources:"
        # reads the same.
        starts = [
            lines[index].index(":", match.start()) + 1
            for match in _SOURCE_RE.finditer(lines[index])
        ]
        in_html = _ends_in_html(lines[index], in_html)
        end = index + 1
        # Only the last citation of a line can run on to the next line.
        for start, stop in pairwise([*starts, None]):
            block_lines = [lines[index][start:stop]]
            rest: list[str] = []
            if stop is None:
                while (
                    end < len(lines)
                    and not _SOURCE_RE.search(lines[end])
                    and _is_continuation(lines[end])
                ):
                    block_lines.append(lines[end])
                    in_html = _ends_in_html(lines[end], in_html)
                    end += 1
                rest = _comment_rest(lines, end, in_html)
            block = "\n".join(block_lines)
            claim = " ".join(filter(None, [_claim_prose(block), *rest]))
            references += [
                Reference(
                    file=file_name,
                    locator=locator,
                    source_path=path.as_posix(),
                    line=index + 1 + block.count("\n", 0, offset),
                    claim=claim,
                )
                for file_name, locator, offset in _parse_blob(block)
            ]
        index = end
    return references


def iter_citation_files(repo_root: Path) -> list[Path]:
    """Return the files whose extensions can contain citations.

    These are the tracked files and the untracked files that .gitignore does not
    exclude, so a new file is checked and anchored before it is staged.

    Test files are excluded. A citation inside a test is a fixture exercising
    this parser, not a claim about game mechanics, so gating commits on it would
    make the checker's own test data drift-sensitive.
    """
    result = subprocess.run(
        ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        cwd=repo_root,
        check=True,
        capture_output=True,
    )
    paths = [Path(raw) for raw in result.stdout.decode().split("\0") if raw]
    return [
        path
        for path in paths
        if path.suffix in CITATION_EXTENSIONS and "tests" not in path.parts
    ]
