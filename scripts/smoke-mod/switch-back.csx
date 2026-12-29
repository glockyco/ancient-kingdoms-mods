// Puts every switch back.
var before = (System.Collections.Generic.Dictionary<string, bool>)System.AppDomain.CurrentDomain.GetData("smoke-mod.switches");
foreach (var category in MelonLoader.MelonPreferences.Categories)
    if (before != null && before.TryGetValue(category.Identifier, out bool value))
        category.GetEntry<bool>("Enabled").Value = value;
MelonLoader.MelonPreferences.Save();
return "done";
