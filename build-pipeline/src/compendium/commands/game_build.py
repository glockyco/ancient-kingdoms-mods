"""Report new Ancient Kingdoms public builds to GitHub."""

import json
import re
import subprocess
from collections.abc import Callable
from pathlib import Path

from compendium.citations.lockfile import LOCKFILE_NAME, Lockfile
from compendium.utils.paths import get_repo_root

_APP_ID = "2241380"
_LABEL = "game-update"
_PUBLIC_BRANCH = ["depots", "branches", "public"]
_APP_ROOT = re.compile(rf'^[ \t]*"{_APP_ID}"\s*\{{', re.MULTILINE)
_VDF_TOKEN = re.compile(r'"((?:\\.|[^"\\])*)"|[{}]')
_RunCommand = Callable[[list[str], Path], str]


def _build_id(value: str | None, source: str) -> str:
    if not isinstance(value, str) or re.fullmatch(r"[0-9]+", value) is None:
        raise ValueError(f"Expected a numeric Steam build ID from {source}.")
    return value


def _public_build_id(output: str) -> str:
    root = _APP_ROOT.search(output)
    if root is not None:
        path: list[str] = []
        key: str | None = None
        for token in _VDF_TOKEN.finditer(output, root.end()):
            value = token[1]
            if value is not None:
                if key is None:
                    key = value
                else:
                    if key == "buildid" and path == _PUBLIC_BRANCH:
                        return _build_id(value, "Steam's public branch")
                    key = None
            elif token[0] == "{" and key is not None:
                path.append(key)
                key = None
            elif token[0] == "}" and path:
                path.pop()
            else:
                break
    raise ValueError(
        f"SteamCMD did not report depots/branches/public/buildid for app {_APP_ID}."
    )


def _execute(args: list[str], cwd: Path) -> str:
    return subprocess.run(
        args, cwd=cwd, check=True, capture_output=True, text=True
    ).stdout


def _notify(gh: Callable[..., str], public: str, title: str, body: str) -> str:
    # Read the issue list directly so a new issue need not reach the search index.
    pages = json.loads(
        gh(
            "api",
            f"repos/{{owner}}/{{repo}}/issues?state=open&labels={_LABEL}",
            "--paginate",
            "--slurp",
        )
    )
    issue = next(
        (issue for page in pages for issue in page if "pull_request" not in issue),
        None,
    )
    if issue is None:
        labels = json.loads(gh("label", "list", "--search", _LABEL, "--json", "name"))
        if not any(label["name"].casefold() == _LABEL for label in labels):
            gh(
                "label",
                "create",
                _LABEL,
                "--description",
                "New Ancient Kingdoms builds",
            )
        url = gh("issue", "create", "--label", _LABEL, "--title", title, "--body", body)
        return f"Opened {url.strip()}"

    number = str(issue["number"])
    mention = re.compile(rf"\b{public}\b")
    if not (mention.search(issue["title"]) or mention.search(issue["body"] or "")):
        comments = gh(
            "api",
            f"repos/{{owner}}/{{repo}}/issues/{number}/comments",
            "--paginate",
            "--jq",
            ".[].body",
        )
        if not mention.search(comments):
            gh("issue", "comment", number, "--body", f"{title}.\n\n{body}")
            return f"Reported build {public} on issue #{number}."
    return f"Issue #{number} already mentions build {public}."


def run(
    *,
    public: str | None,
    recorded: str | None,
    steamcmd: str,
    dry_run: bool,
    execute: _RunCommand = _execute,
) -> int:
    """Compare builds and report a difference unless running without GitHub."""
    root = get_repo_root()
    try:
        if recorded is None:
            recorded = Lockfile.load(root / LOCKFILE_NAME).steam_build_id
            recorded = _build_id(recorded, f"{LOCKFILE_NAME} snapshot.steam_build_id")
        else:
            recorded = _build_id(recorded, "--recorded")
        if public is None:
            # Keep relative executable paths relative to the invocation directory.
            output = execute(
                [
                    steamcmd,
                    "+login",
                    "anonymous",
                    "+app_info_update",
                    "1",
                    "+app_info_print",
                    _APP_ID,
                    "+quit",
                ],
                Path.cwd(),
            )
            public = _public_build_id(output)
        else:
            public = _build_id(public, "--public")
        if public == recorded:
            print(f"Steam's public build {public} matches the recorded build.")
            return 0

        title = f"Ancient Kingdoms build {public} is out"
        body = (
            f"The repository last reconciled Steam build {recorded}.\n\n"
            f"[SteamDB patch notes](https://steamdb.info/app/{_APP_ID}/patchnotes/)\n\n"
            "Follow `.agents/skills/update-game-version/SKILL.md` to reconcile the new build."
        )
        if dry_run:
            print(
                f"Would open a {_LABEL} issue or update the existing one: {title}\n\n{body}"
            )
            return 0

        def gh(*args: str) -> str:
            return execute(["gh", *args], root)

        print(_notify(gh, public, title, body))
    except subprocess.CalledProcessError as error:
        detail = (error.stderr or "").strip() or f"exit status {error.returncode}"
        print(f"Error running {error.cmd[0]}: {detail}")
        return 1
    except (OSError, ValueError) as error:
        print(f"Error: {error}")
        return 1
    return 0
