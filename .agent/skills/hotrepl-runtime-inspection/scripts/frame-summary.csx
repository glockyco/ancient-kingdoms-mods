// Summarises the frame profiler's rows per condition and writes every row to frame-profile.csv in
// the game's UserData folder. Requires frame-profiler.csx in the same game session.
using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;

static double Pct(List<float> sorted, double p) => sorted.Count == 0 ? 0 : sorted[Math.Min(sorted.Count - 1, (int)(p * sorted.Count))];

var sb = new StringBuilder($"rows={Prof.Rows.Count}\n");
foreach (var group in Prof.Rows.GroupBy(r => r.Condition))
{
    var rows = group.ToList();
    if (rows.Count < 2) continue;
    double seconds = rows[^1].T - rows[0].T;
    var frame = rows.Select(r => r.FrameUs).OrderBy(x => x).ToList();
    var work = rows.Select(r => r.FrameUs - r.Phases[Prof.WaitLabel]).OrderBy(x => x).ToList();
    double median = Pct(frame, 0.5);
    int hitches = rows.Count(r => r.FrameUs > 2 * median && r.FrameUs > 25000);
    int moving = rows.Count(r => r.Moving);
    sb.Append($"\n== {group.Key}: {rows.Count} frames in {seconds:F1}s = {rows.Count / seconds:F1} fps, moving {100.0 * moving / rows.Count:F0}%\n");
    sb.Append($"   frame ms p50={Pct(frame, .5) / 1000:F1} p95={Pct(frame, .95) / 1000:F1} p99={Pct(frame, .99) / 1000:F1} max={frame[^1] / 1000:F1}; hitches (over twice the median and 25 ms)={hitches} ({hitches / seconds:F2}/s)\n");
    sb.Append($"   work ms (frame minus the wait for presentation) mean={work.Average() / 1000:F2} p99={Pct(work, .99) / 1000:F1}\n");
    for (int i = 0; i < Prof.Methods.Count; i++)
    {
        var m = rows.Select(r => r.Methods[i]).OrderBy(x => x).ToList();
        sb.Append($"   {Prof.Methods[i]} us per frame mean={m.Average():F0} p99={Pct(m, .99):F0} max={m[^1]:F0}\n");
    }
    sb.Append($"   managed GCs={rows[^1].Gc0 - rows[0].Gc0} il2cpp GCs={rows[^1].Il2CppGc - rows[0].Il2CppGc}\n");
}

string path = Path.Combine(MelonLoader.Utils.MelonEnvironment.UserDataDirectory, "frame-profile.csv");
using (var writer = new StreamWriter(path))
{
    writer.WriteLine("condition,t,frameUs,moving,gc0,il2cppGc,monoUsed," + string.Join(",", Prof.Labels) + "," + string.Join(",", Prof.Methods));
    foreach (var r in Prof.Rows)
        writer.WriteLine($"{r.Condition},{r.T:F4},{r.FrameUs:F0},{(r.Moving ? 1 : 0)},{r.Gc0},{r.Il2CppGc},{r.MonoUsed}," + string.Join(",", r.Phases.Select(x => x.ToString("F0"))) + "," + string.Join(",", r.Methods.Select(x => x.ToString("F0"))));
}
sb.Append($"\nrows written to {path}");
return sb.ToString();
