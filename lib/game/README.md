# Game references

The mods compile against these files. Each holds the names of the public types and members of one assembly from Ancient Kingdoms, Unity or MelonLoader, without any code. They let a mod build on a computer without the game, such as GitHub's.

`game.json` names the game version they come from. After a game update, start the game once with MelonLoader and run `dotnet run --project build-tool update-references`, which makes them again from the installed game.

The names belong to the authors of those assemblies. The licence of this repository does not cover the files in this folder.
