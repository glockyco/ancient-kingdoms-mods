## Get the Files

Download the fixed MelonLoader zip and Pocket Compendium (PocketCompendium.dll). The official MelonLoader doesn't work with the current game.

## Open the Game Folder

- Windows, Steam Deck or Linux: close the game. In Steam, right-click Ancient Kingdoms, then choose Manage, then Browse local files.
- Mac with CrossOver: close the game. In CrossOver, click Open C: Drive on the game's bottle, then open Program Files (x86), Steam, steamapps, common, Ancient Kingdoms.

## Install MelonLoader

Extract the zip. If the game folder already has a MelonLoader folder or version.dll, delete them, but keep the other folders.

Copy these from the zip into the game folder, and replace any old copies:

- The MelonLoader folder and version.dll, next to ancientkingdoms.exe
- PocketCompendiumUpdater.dll from the zip's Plugins folder, into the game's Plugins folder
- FieldDefaultValueHookFix.dll from the zip's Mods folder, into the game's Mods folder

If the game folder has no Plugins or Mods folder yet, copy the zip's whole Plugins or Mods folder instead.

- Mac with CrossOver: the first time you install MelonLoader, select the game's bottle in CrossOver and click Wine Configuration under Control Panels. On the Libraries tab, type version, click Add, check that the list shows "version (native, builtin)", and click OK.
- Steam Deck or Linux: the first time you install MelonLoader, right-click Ancient Kingdoms in Steam, choose Properties, and set the Launch Options to `WINEDLLOVERRIDES="version=n,b" %command%`

## Add Pocket Compendium

Copy PocketCompendium.dll into the Mods folder, and replace any old copy. Keep the FieldDefaultValueHookFix.dll from step 3, which stops a crash when you enter the world. If the Mods folder has BossTracker.dll, BossSkillTracker.dll or BetterBestiary.dll, delete them.

## Start the Game

The first start takes about a minute longer, and so does the first start after a game update. A MelonLoader window opens next to the game. The first time the game's main menu appears, Pocket Compendium asks whether to install its updates for you. Once you play a character, the boss list appears on its own, and F8 opens Pocket Compendium's settings.

---

After a game update, MelonLoader can show an error when the game starts, such as "Failed to Download UnityDependencies", or the game may not load. Then download the MelonLoader zip again and repeat steps 2 and 3. Pocket Compendium and its settings stay.

Don't run the official MelonLoader installer afterwards. It replaces the fixed files, and MelonLoader stops working.

To start the game once without mods, hold Shift when you click Play until the game window opens.
