Components and sources
======================

Licence texts for MelonLoader are in MelonLoader/Documentation/. The others
are in Licenses/. Il2CppInterop's LGPL-3.0 builds on the GPL-3.0, so both are
included.

MelonLoader 0.7.3 (Apache-2.0)
  https://github.com/LavaGang/MelonLoader/releases/tag/v0.7.3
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
  2022.1.0-pre-release.21, so that it does not download a different Cpp2IL.
  Cpp2IL itself reports 2022.1.0+2440b12, the commit with both patches.

Il2CppInterop (LGPL-3.0)
  MelonLoader/net6/Il2CppInterop.Common.dll, Il2CppInterop.Generator.dll and
  Il2CppInterop.Runtime.dll are built from commit f03c8f4 (the base of
  MelonLoader 0.7.3) with the patches in Il2CppInterop-patches/ applied in
  order:
  https://github.com/BepInEx/Il2CppInterop/commit/f03c8f4
  Patches 0001 and 0002 are upstream pull requests #266 and #267, which
  Il2CppInterop 1.6.0 contains. Patches 0003 to 0007 are the commits of pull
  request #292, which Il2CppInterop closed as resolved by #298. Patch 0008
  adds the Unity 6000.6 Il2CppClass layout, which Unity 6000.7 keeps. #298
  also adds a Unity 6000.6 layout, but it is only on Il2CppInterop's master
  branch, and no release contains it yet, so these DLLs keep MelonLoader
  0.7.3's base with the patches.
  The DLLs report version 1.5.1+25d8e6e because they were built from the
  working tree before patch 0008 was committed. They contain patch 0008.

TerraFX.Interop.Windows 10.0.22621.2 (MIT)
  MelonLoader/net6/TerraFX.Interop.Windows.dll, required by Il2CppInterop
  patch 0002.
  https://www.nuget.org/packages/TerraFX.Interop.Windows/10.0.22621.2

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
