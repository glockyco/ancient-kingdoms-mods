// Times the mod's frame, and each feature and panel in it, while Prof.Recording is set.
var assembly = System.Linq.Enumerable.First(System.AppDomain.CurrentDomain.GetAssemblies(), a => a.GetName().Name == "PocketCompendium");
var feature = assembly.GetType("PocketCompendium.Core.Features.Feature");
var targets = new System.Collections.Generic.List<(System.Type, string)> { (assembly.GetType("PocketCompendium.PocketCompendiumMod"), "OnUpdate") };
foreach (var type in assembly.GetTypes())
    if (feature.IsAssignableFrom(type) && !type.IsAbstract && type.GetMethod("Update", (System.Reflection.BindingFlags)62) != null) targets.Add((type, "Update"));
targets.Add((assembly.GetType("PocketCompendium.Core.Tracking.Tracker"), "Update"));
return Prof.Time(targets.ToArray());
