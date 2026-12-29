// Switches every feature on and remembers how each switch stood.
var before = new System.Collections.Generic.Dictionary<string, bool>();
foreach (var category in MelonLoader.MelonPreferences.Categories)
{
    if (!category.Identifier.StartsWith("PocketCompendium_")) continue;
    var entry = category.GetEntry<bool>("Enabled");
    if (entry == null) continue;
    before[category.Identifier] = entry.Value;
    entry.Value = true;
}
System.AppDomain.CurrentDomain.SetData("smoke-mod.switches", before);
return before.Count.ToString();
