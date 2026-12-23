import json
from functools import partial
from pathlib import Path
from unittest.mock import Mock

import pytest
from typer.testing import CliRunner

from compendium.cli import app
from compendium.commands import game_build

_PUBLIC = "27311325"
_RECORDED = "27000000"

_APP_INFO = r"""
Redirecting stderr to '/home/steam/Steam/logs/stderr.txt'
Steam Console Client (c) Valve Corporation - version 1738027521
Connecting anonymously to Steam Public...OK
Waiting for client config...OK
Waiting for user info...OK
AppID : 2241380, change number : 27219352/1, last change : Thu Jan 23 10:01:56 2025
"2241380"
{
    "common"
    {
        "name"        "Ancient Kingdoms"
        "type"        "Game"
        "description" "Explore \"dungeons\" {solo or with friends}"
    }
    "depots"
    {
        "2241381"
        {
            "manifests"
            {
                "public" { "gid" "4829383274130516678" "size" "348716290" }
            }
        }
        "branches"
        {
            "beta"   { "buildid" "27311999" "pwdrequired" "1" }
            "public" { "buildid" "27311325" "timeupdated" "1737622805" }
        }
    }
}
Unloading Steam API...OK
"""


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    monkeypatch.setattr(game_build, "get_repo_root", lambda: tmp_path)
    (tmp_path / "citations.lock.json").write_text(
        json.dumps({"snapshot": {"steam_build_id": _RECORDED}}), encoding="utf-8"
    )
    return tmp_path


def test_steamcmd_extracts_only_the_public_branch(repo: Path) -> None:
    execute = Mock(return_value=_APP_INFO)
    assert (
        game_build.run(
            public=None,
            recorded=_PUBLIC,
            steamcmd="/opt/steam/steamcmd.sh",
            dry_run=False,
            execute=execute,
        )
        == 0
    )
    execute.assert_called_once_with(
        [
            "/opt/steam/steamcmd.sh",
            "+login",
            "anonymous",
            "+app_info_update",
            "1",
            "+app_info_print",
            "2241380",
            "+quit",
        ],
        Path.cwd(),
    )


def test_equal_builds_do_not_call_github(repo: Path) -> None:
    execute = Mock()
    assert _check(execute, public=_RECORDED) == 0
    execute.assert_not_called()


def test_creates_a_label_and_issue_when_none_is_open(repo: Path) -> None:
    pull_request = {"number": 7, "pull_request": {}, "title": f"Build {_PUBLIC}"}
    execute = Mock(
        side_effect=[
            json.dumps([[pull_request]]),
            "[]",
            "",
            "https://github.com/o/r/issues/8\n",
        ]
    )
    assert _check(execute) == 0

    issue_list, label_list, label_create, issue_create = _commands(execute)
    assert issue_list[:3] == [
        "gh",
        "api",
        "repos/{owner}/{repo}/issues?state=open&labels=game-update",
    ]
    assert label_list[:3] == ["gh", "label", "list"]
    assert label_create[:4] == ["gh", "label", "create", "game-update"]
    assert issue_create[:3] == ["gh", "issue", "create"]
    assert issue_create[issue_create.index("--label") + 1] == "game-update"
    assert issue_create[issue_create.index("--title") + 1] == (
        "Ancient Kingdoms build 27311325 is out"
    )
    body = issue_create[issue_create.index("--body") + 1]
    assert "last reconciled Steam build 27000000" in body
    assert "https://steamdb.info/app/2241380/patchnotes/" in body
    assert ".agents/skills/update-game-version/SKILL.md" in body


def test_open_issue_with_public_build_is_left_alone(repo: Path) -> None:
    execute = Mock(return_value=_issue("Ancient Kingdoms build 27311325 is out"))
    assert _check(execute) == 0
    assert execute.call_count == 1


def test_open_issue_for_an_older_build_gets_a_comment(repo: Path) -> None:
    execute = Mock(side_effect=[_issue("Build 27001111 is out"), "", ""])
    assert _check(execute) == 0

    _, comments, comment = _commands(execute)
    assert comments[:3] == ["gh", "api", "repos/{owner}/{repo}/issues/7/comments"]
    assert "--paginate" in comments
    assert comment[:5] == ["gh", "issue", "comment", "7", "--body"]
    assert "Ancient Kingdoms build 27311325 is out" in comment[5]


def test_does_not_repeat_a_build_already_reported_in_a_comment(repo: Path) -> None:
    execute = Mock(
        side_effect=[_issue("Build 27001111 is out"), "New public build: 27311325."]
    )
    assert _check(execute) == 0
    assert execute.call_count == 2


def test_dry_run_works_without_a_github_call(
    repo: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    execute = Mock(side_effect=AssertionError("dry run cannot call external commands"))
    monkeypatch.setattr(game_build, "run", partial(game_build.run, execute=execute))
    result = CliRunner().invoke(
        app, ["game-build", "check", "--public", _PUBLIC, "--dry-run"]
    )
    assert result.exit_code == 0, result.output
    assert "Would open a game-update issue" in result.output
    assert "last reconciled Steam build 27000000" in result.output
    execute.assert_not_called()


def _check(execute: Mock, public: str = _PUBLIC) -> int:
    return game_build.run(
        public=public,
        recorded=None,
        steamcmd="steamcmd",
        dry_run=False,
        execute=execute,
    )


def _commands(execute: Mock) -> list[list[str]]:
    return [call.args[0] for call in execute.call_args_list]


def _issue(title: str) -> str:
    return json.dumps([[{"number": 7, "title": title, "body": "Review the changes."}]])
