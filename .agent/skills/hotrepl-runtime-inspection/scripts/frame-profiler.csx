// Frame profiler for the running game. Run it once per game session with
// `pnpm exec hotrepl eval "$(cat <this file>)"`. references/profiling-frames.md gives the procedure.
//
// A timestamp marker before every player-loop subsystem charges the time since the previous marker
// to the subsystem in between. Prof.Time times chosen methods with Harmony, and Prof.Skippable lets a
// walk switch a method off by its type's name through Prof.Skipped. While Prof.Recording is set, every
// frame becomes one row of Prof.Rows under Prof.Condition.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Reflection;
using HarmonyLib;
using Il2CppInterop.Runtime;
using UnityEngine.LowLevel;

public static class Prof
{
    public static readonly List<string> Labels = new();
    public static int WaitLabel = -1;
    public static readonly List<string> Methods = new();
    public static readonly HashSet<string> Skipped = new();
    public static bool Recording;
    public static string Condition = "";
    public static readonly List<(string Condition, double T, float FrameUs, float[] Phases, float[] Methods, int Gc0, int Il2CppGc, long MonoUsed, bool Moving)> Rows = new();
    public static Func<bool> Moving = () => false;

    // The longest single call of each timed method since it was timed, and how many calls it had.
    public static float[] MaxCall = new float[0];
    public static int[] Calls = new int[0];

    static readonly double TickUs = 1_000_000.0 / Stopwatch.Frequency;
    static readonly List<object> keep = new();
    static readonly Dictionary<MethodBase, int> methodIndex = new();
    static PlayerLoopSystem original;
    static bool installed;
    static long last;
    static int lastLabel = -1;
    static long frameStart;
    static float[] phases = new float[0];
    static float[] methods = new float[0];
    static HarmonyLib.Harmony harmony;

    public static void Install()
    {
        if (installed) return;
        var root = PlayerLoop.GetCurrentPlayerLoop();
        original = root;
        var rootPhases = root.subSystemList;
        var newPhases = new Il2CppInterop.Runtime.InteropTypes.Arrays.Il2CppReferenceArray<PlayerLoopSystem>(rootPhases.Length);
        for (int p = 0; p < rootPhases.Length; p++)
        {
            var phase = rootPhases[p];
            string phaseName = phase.type?.Name ?? "?";
            var subs = phase.subSystemList;
            int n = subs == null ? 0 : subs.Length;
            var timed = new Il2CppInterop.Runtime.InteropTypes.Arrays.Il2CppReferenceArray<PlayerLoopSystem>(n * 2 + 1);
            for (int s = 0; s < n; s++)
            {
                timed[s * 2] = Marker(Labels.Count);
                string name = phaseName + "." + (subs[s].type?.Name ?? "?");
                if (name == "TimeUpdate.WaitForLastPresentationAndUpdateTime") WaitLabel = Labels.Count;
                Labels.Add(name);
                timed[s * 2 + 1] = subs[s];
            }
            timed[n * 2] = Marker(Labels.Count);
            Labels.Add(phaseName + ".<after>");

            var copy = new PlayerLoopSystem();
            copy.type = phase.type;
            copy.updateDelegate = phase.updateDelegate;
            copy.updateFunction = phase.updateFunction;
            copy.loopConditionFunction = phase.loopConditionFunction;
            copy.subSystemList = timed;
            newPhases[p] = copy;
        }

        var newRoot = new PlayerLoopSystem();
        newRoot.type = root.type;
        newRoot.updateDelegate = root.updateDelegate;
        newRoot.updateFunction = root.updateFunction;
        newRoot.loopConditionFunction = root.loopConditionFunction;
        newRoot.subSystemList = newPhases;
        phases = new float[Labels.Count];
        PlayerLoop.SetPlayerLoop(newRoot);
        installed = true;
    }

    public static void Uninstall()
    {
        if (!installed) return;
        PlayerLoop.SetPlayerLoop(original);
        installed = false;
    }

    /// <summary>Times each method, inclusive of what it calls. Returns the methods it could not patch.</summary>
    public static string Time(params (Type Type, string Name)[] targets)
    {
        harmony ??= new HarmonyLib.Harmony("hotrepl.frame-profiler");
        var pre = new HarmonyMethod(typeof(Prof).GetMethod(nameof(Pre), BindingFlags.NonPublic | BindingFlags.Static));
        var post = new HarmonyMethod(typeof(Prof).GetMethod(nameof(Post), BindingFlags.NonPublic | BindingFlags.Static));
        var failed = new List<string>();
        foreach (var (type, name) in targets)
        {
            var method = AccessTools.Method(type, name);
            if (method == null) { failed.Add(type.Name + "." + name + " (absent)"); continue; }
            methodIndex[method] = Methods.Count;
            Methods.Add(type.Name + "." + name);
            try { harmony.Patch(method, prefix: pre, postfix: post); }
            catch (Exception e) { failed.Add(type.Name + "." + name + ": " + e.Message); }
        }
        methods = new float[Methods.Count];
        Array.Resize(ref MaxCall, Methods.Count);
        Array.Resize(ref Calls, Methods.Count);
        return failed.Count == 0 ? "all timed" : "failed: " + string.Join("; ", failed);
    }

    /// <summary>Lets a walk skip the method while its type's name is in <see cref="Skipped"/>.</summary>
    public static void Skippable(Type type, string name)
    {
        harmony ??= new HarmonyLib.Harmony("hotrepl.frame-profiler");
        harmony.Patch(AccessTools.Method(type, name),
            prefix: new HarmonyMethod(typeof(Prof).GetMethod(nameof(Skip), BindingFlags.NonPublic | BindingFlags.Static)));
    }

    static bool Skip(MethodBase __originalMethod) => !Skipped.Contains(__originalMethod.DeclaringType.Name);

    // A player-loop system needs a type, which only names it. The markers borrow Camera's.
    static PlayerLoopSystem Marker(int label)
    {
        var action = new Action(() => Mark(label));
        keep.Add(action);
        var system = new PlayerLoopSystem();
        system.type = Il2CppType.Of<UnityEngine.Camera>();
        system.updateDelegate = DelegateSupport.ConvertDelegate<PlayerLoopSystem.UpdateFunction>(action);
        keep.Add(system.updateDelegate);
        return system;
    }

    static void Mark(int label)
    {
        long now = Stopwatch.GetTimestamp();
        if (lastLabel >= 0) phases[lastLabel] += (float)((now - last) * TickUs);
        last = now;
        lastLabel = label;
        if (label != 0) return;

        // The first marker of the loop closes the previous frame.
        if (frameStart != 0 && Recording)
        {
            Rows.Add((Condition, UnityEngine.Time.realtimeSinceStartupAsDouble, (float)((now - frameStart) * TickUs),
                (float[])phases.Clone(), (float[])methods.Clone(), GC.CollectionCount(0), Il2CppSystem.GC.CollectionCount(0),
                UnityEngine.Profiling.Profiler.GetMonoUsedSizeLong(), Moving()));
        }
        Array.Clear(phases, 0, phases.Length);
        Array.Clear(methods, 0, methods.Length);
        frameStart = now;
    }

    static void Pre(out long __state) => __state = Stopwatch.GetTimestamp();

    static void Post(long __state, MethodBase __originalMethod)
    {
        if (!methodIndex.TryGetValue(__originalMethod, out int index)) return;
        float us = (float)((Stopwatch.GetTimestamp() - __state) * TickUs);
        methods[index] += us;
        if (us > MaxCall[index]) MaxCall[index] = us;
        Calls[index]++;
    }
}

Prof.Install();
return $"profiler installed with {Prof.Labels.Count} player-loop labels";
