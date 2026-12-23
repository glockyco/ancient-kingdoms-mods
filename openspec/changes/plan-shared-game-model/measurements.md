# Character planning measurements

## Inputs

Run from the repository root with the pre-update database, the 0.10.8.0 database and the geared dummy experiment from ancient-kingdoms-sim at 95e58f9.

```sh
python3 openspec/changes/plan-shared-game-model/measure.py .local/update108/prior.db website/data/compendium.db ../ancient-kingdoms-sim/experiments/mercenary-geared-dummy.json
```

| Input | SHA-256 |
| --- | --- |
| Previous | 7ee61c000e22ca516ab1363965544770c2fbf4a117dadfb0c08dda1d235b97ea |
| Current | bd29874430cf4217c167e7029e5663afec52d98502a69624716813b0efffbefa |
| Experiment | 9585d9d6b729cd100a93d5b96e501037c123289551e5a1361b1e81f3d08ee582 |

## Identity

The previous database contains 8 classes, 1,972 items, 842 skills, 275 quests, 27 zones, 387 monsters, 239 NPCs and 49 gathering resources. All retained the same ID and name. The new database adds one skill and one monster. This covers one transition. Keep unresolved records recoverable. Names can change and this comparison cannot detect changes in behavior or reused names.

## Link size

The sample uses a level 50 Wizard, ordered skill ranks, one populated specialization, 16 equipment slots per actor, augment IDs and empty supply slots. Each gear instance carries a unit count and unknown durability. The ten-hire case repeats two of the eight geared variants. These measurements cover the build alone. They exclude player progress, the URL prefix, future schema metadata and any short-link service.

| Hires | Compact JSON bytes | Base64url characters | Gzip then base64url characters |
| --- | ---: | ---: | ---: |
| 0 | 1,852 | 2,470 | 902 |
| 4 | 5,548 | 7,398 | 1,351 |
| 10 | 11,113 | 14,818 | 1,642 |

Repeated gear compresses well. Measure again with distinct gear, filled supplies, two specializations and purchase order before choosing a cutoff. Test sharing through actual clients. The sample format has no compatibility guarantee.

## Gear and combat acceptance

D6, D13 and the planner still need an active character, version recovery, slot validation, stat parity and exact undo. The local simulator checkout lacks its required .sandbox/bepinex installation. Its geared dummy is useful for sizes but supplies no Rogue comparison against a specific target. Keep the trial and personalized combat open. Compare Shadowstrike ranks 5 and 6 against one identified spawn with the same main hand, off hand, buffs and target defenses. Record the observed inputs and outputs, then repeat after a supported equipment swap and undo.
