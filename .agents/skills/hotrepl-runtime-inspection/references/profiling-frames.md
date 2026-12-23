# Profiling frames

The frame profiler shows where each frame's time goes: every player-loop phase, and each method
you choose to time. Use it when a player reports stutter, or before you claim that a change makes
a mod cheaper.

## Procedure

1. Launch, redirect to the scratch database and enter the world, as the skill's workflow
   describes.
2. Install the profiler once per game session. It wraps the player loop, so a second install in
   the same session would time the first one's markers.

   ```sh
   pnpm exec hotrepl eval "$(cat .agents/skills/hotrepl-runtime-inspection/scripts/frame-profiler.csx)"
   ```

3. Choose the methods to time, and the ones a condition may switch off:

   ```csharp
   var mods = MelonLoader.MelonMod.RegisteredMelons.ToDictionary(m => m.Info.Name, m => m.GetType());
   Prof.Time((mods["Respawner"], "OnUpdate"), (mods["MapEnhancer"], "OnUpdate"));
   Prof.Skippable(mods["Respawner"], "OnUpdate");
   Prof.Skippable(mods["MapEnhancer"], "OnUpdate");
   ```

   `Prof.Skippable` skips a method while the name of its type is in `Prof.Skipped`.

4. Define the walk with `.agents/skills/hotrepl-runtime-inspection/scripts/frame-walk.csx`, then
   start it with a route and a plan. Each step names its condition, the types it switches off,
   whether the player walks, and how many seconds it records:

   ```csharp
   var off = new[] { "Respawner", "MapEnhancer" };
   var on = new string[0];
   Walk.Start(new[] { new UnityEngine.Vector2(206.71f, 328.28f), new UnityEngine.Vector2(140f, 327f) }, new() {
       ("off-walk-1", off, true, 30f), ("on-walk-1", on, true, 30f),
       ("off-walk-2", off, true, 30f), ("on-walk-2", on, true, 30f),
   });
   ```

   This route walks 67 yd back and forth through the Lone-lands, with about 40 monsters in view.

5. Wait for the plan to finish without evaluating anything, because each `eval` compiles C# on
   the game's main thread and costs the game frames. Then run
   `.agents/skills/hotrepl-runtime-inspection/scripts/frame-summary.csx`. It prints each condition
   and writes every frame to `UserData/frame-profile.csv` in the game folder.

## Reading the summary

- A hitch is a frame over twice the median and over 25 ms. Compare conditions from the same
  session only, because frame pacing differs between sessions: some sessions hold 60 fps, others
  run uncapped.
- Interleave the conditions. Monsters that engage the player cause bursts of slow frames in the
  game's own AI and scripts, and one window per condition cannot tell such a burst from a mod.
  Before you blame a mod for slow frames, sum its methods' time within those frames from the CSV.
- Work is the frame minus the wait for presentation, the time the CPU spent on the frame.
- A timed method's time includes everything it calls, so a garbage collection that starts inside
  it lands on it. The summary counts managed and IL2CPP collections per condition.
- Harmony's timing adds 2 to 15 µs per timed call, which a skipped method still shows. Compare a
  method's time with its skipped time, not with zero.
- One-time costs appear once per game session. Measure a first use, such as the first press of a
  key, in a freshly launched game, and measure it again to separate it from the steady cost.

## When it records nothing

A walk that dies stops recording. Read `MelonLoader/Latest.log` for the coroutine's exception, as
[observing-behaviour.md](observing-behaviour.md#guard-the-setup-of-a-job-because-a-dead-coroutine-answers-nothing)
describes.
