Components and sources
======================

Licence texts for MelonLoader are in MelonLoader/Documentation/. The others
are in Licenses/, or where the component's entry says. Il2CppInterop's
LGPL-3.0 builds on the GPL-3.0, so both are included.

MelonLoader 0.7.5 (Apache-2.0)
  https://github.com/LavaGang/MelonLoader/releases/tag/v0.7.5
  Unmodified, apart from the files listed below.

Cpp2IL (MIT)
  MelonLoader/Dependencies/Il2CppAssemblyGenerator/Cpp2IL/Cpp2IL.exe and
  Plugins/Cpp2IL.Plugin.StrippedCodeRegSupport.dll are built from the
  development branch at commit b5ad444 with the patches in Cpp2IL-patches/
  applied in order:
  https://github.com/SamboyCoding/Cpp2IL/commit/b5ad444
  Patch 0001 reads IL2CPP metadata version 112, which Unity 6000.7 writes.
  Cpp2IL pull request #636 proposes the same support upstream:
  https://github.com/SamboyCoding/Cpp2IL/pull/636
  Patch 0002 makes Cpp2IL exit with an error instead of waiting for Enter.
  MelonLoader runs Cpp2IL with a hidden console of its own, so on Windows
  nobody can press that Enter, and without the patch a failed run holds the
  game's start until Cpp2IL is ended.
  Cpp2IL.exe is published as a win-x64 self-contained single file.
  MelonLoader's log shows the version named in Config.cfg,
  2022.1.0-pre-release.22, so that it does not download a different Cpp2IL.
  Cpp2IL itself reports 2022.1.0+2440b12, the commit with both patches.

Il2CppInterop 1.6.0-ci.1191 (LGPL-3.0)
  MelonLoader/net6/Il2CppInterop.*.dll, as MelonLoader 0.7.5 ships them.
  https://github.com/BepInEx/Il2CppInterop

TerraFX.Interop.Windows (MIT)
  MelonLoader/net6/TerraFX.Interop.Windows.dll, as MelonLoader 0.7.5 ships it.
  https://github.com/terrafx/terrafx.interop.windows

.NET Runtime 6.0.36 (MIT)
  MelonLoader/Dependencies/dotnet/ is Microsoft's portable runtime for
  Windows x64, unmodified. MelonLoader needs .NET 6 and no longer installs it.
  The licence and third-party notices are in the same folder.
  https://builds.dotnet.microsoft.com/dotnet/Runtime/6.0.36/dotnet-runtime-6.0.36-win-x64.zip

Pocket Compendium Updater (MIT)
  Plugins/PocketCompendiumUpdater.dll and
  MelonLoader/PocketCompendium/PocketCompendium.UpdateCore.dll check before
  each start whether this MelonLoader can load mods for the installed game,
  and start the game without mods when it can't. MelonLoader/PocketCompendium/
  loader.json names this build and the game versions it supports.
  https://github.com/glockyco/ancient-kingdoms-mods/tree/main/mods/PocketCompendiumUpdater
  https://github.com/glockyco/ancient-kingdoms-mods/tree/main/mods/PocketCompendiumUpdateCore

FieldDefaultValueHookFix (MIT)
  https://github.com/glockyco/ancient-kingdoms-mods/tree/main/mods/FieldDefaultValueHookFix
