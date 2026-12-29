// Opens the windows the mod adds something to, one after the other, so that its code for each runs.
System.Collections.IEnumerator Open()
{
    var pause = new UnityEngine.WaitForSeconds(1f);
    Il2Cpp.UIJournal.singleton.OpenBestiary();
    yield return pause;
    foreach (var monster in Il2Cpp.GameManager.singleton.elitesBosses)
    {
        if (!monster.isBoss) continue;
        Il2Cpp.UIBestiaryDetail.singleton.Show(monster);
        break;
    }
    yield return pause;
    Il2Cpp.UIJournal.singleton.panel.SetActive(false);
    foreach (var panel in new[] { Il2Cpp.UIInventory.singleton.panel, Il2Cpp.UIQuests.singleton.panel, Il2Cpp.UISkills.singleton.panel, Il2Cpp.UIMap.singleton.panel })
    {
        bool open = panel.activeSelf;
        panel.SetActive(true);
        yield return pause;
        panel.SetActive(open);
    }
    System.AppDomain.CurrentDomain.SetData("smoke-mod.windows", "opened");
}
System.AppDomain.CurrentDomain.SetData("smoke-mod.windows", null);
MelonLoader.MelonCoroutines.Start(Open());
return "started";
