// One line per timed method, the slowest first: mean and 99th percentile in microseconds per frame.
Prof.Recording = false;
var lines = new System.Collections.Generic.List<(double Mean, string Text)>();
for (int i = 0; i < Prof.Methods.Count; i++)
{
    var values = System.Linq.Enumerable.ToList(System.Linq.Enumerable.OrderBy(System.Linq.Enumerable.Select(Prof.Rows, row => row.Methods[i]), value => value));
    if (values.Count == 0) continue;
    double mean = System.Linq.Enumerable.Average(values);
    lines.Add((mean, $"{Prof.Methods[i]} {mean:0} {values[(int)(values.Count * 0.99)]:0}"));
}
Prof.Uninstall();
return string.Join("\n", System.Linq.Enumerable.Select(System.Linq.Enumerable.OrderByDescending(lines, line => line.Mean), line => line.Text));
