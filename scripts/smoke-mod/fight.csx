// Takes the player to a boss, revives it when it is dead, and attacks it for SECONDS with the first
// skill of the bar. Everyone stays alive, so that the fight lasts. Then it compares what the Fights
// window counted with the game's own meter.
bool fighting = true;
System.Collections.IEnumerator Heal(Il2Cpp.Entity[] group)
{
    while (fighting)
    {
        foreach (var member in group)
            if (member != null && member.health.current > 0) member.health.current = member.health.max;
        yield return null;
    }
}
System.Collections.IEnumerator Fight()
{
    void Done(string result)
    {
        fighting = false;
        System.AppDomain.CurrentDomain.SetData("smoke-mod.fight", result);
    }
    var player = Il2Cpp.Player.localPlayer;
    if (player.health.current <= 0)
    {
        player.CmdRespawn();
        yield return new UnityEngine.WaitForSeconds(2f);
    }
    var group = new Il2Cpp.Entity[] { player, player.activeMercenary, player.activeMercenary2, player.activeMercenary3, player.activeMercenary4 };
    MelonLoader.MelonCoroutines.Start(Heal(group));
    Il2Cpp.Monster boss = null;
    foreach (var found in UnityEngine.Resources.FindObjectsOfTypeAll(Il2CppInterop.Runtime.Il2CppType.Of<Il2Cpp.Monster>()))
    {
        var monster = found.TryCast<Il2Cpp.Monster>();
        if (monster != null && monster.nameEntity == "BOSS" && monster.gameObject.scene.name == "World") boss = monster;
    }
    if (boss == null) { Done("there is no BOSS in the world"); yield break; }

    player.movement.Reset();
    player.movement.Warp(new UnityEngine.Vector3(boss.startPosition.x + 1.5f, boss.startPosition.y, 0f));
    yield return new UnityEngine.WaitForSeconds(4f);
    if (boss.health.current <= 0)
        boss.respawnTimeEnd = Il2CppMirror.NetworkManager.singleton.Cast<Il2Cpp.NetworkManagerMMO>().getServerTimeCorrected() - 1.0;
    for (int i = 0; i < 60 && boss.health.current <= 0; i++) yield return new UnityEngine.WaitForSeconds(0.5f);
    if (boss.health.current <= 0) { Done("BOSS did not come back to life"); yield break; }

    var assembly = System.Linq.Enumerable.First(System.AppDomain.CurrentDomain.GetAssemblies(), a => a.GetName().Name == "PocketCompendium");
    var members = (System.Reflection.BindingFlags)60;
    var feedType = assembly.GetType("PocketCompendium.Features.Fights.Game.HostFeed");
    var feed = feedType.GetField("_current", members).GetValue(null);
    var recorder = (PocketCompendium.Features.Fights.Model.FightRecorder)feedType.GetField("_recorder", members).GetValue(feed);
    recorder.Clear();
    player.CmdResetPartyCombatMeter();
    yield return new UnityEngine.WaitForSeconds(0.5f);

    double end = UnityEngine.Time.timeAsDouble + SECONDS, next = 0;
    while (UnityEngine.Time.timeAsDouble < end)
    {
        boss.health.current = boss.health.max;
        player.mana.current = player.mana.max;
        if (UnityEngine.Time.timeAsDouble > next)
        {
            next = UnityEngine.Time.timeAsDouble + 1.6;
            if (UnityEngine.Vector2.Distance(boss.transform.position, player.transform.position) > 1.8f)
                player.movement.Warp(boss.transform.position + new UnityEngine.Vector3(1.2f, 0f, 0f));
            player.CmdSetTarget(boss.netIdentity);
            yield return null;
            yield return null;
            player.skills.Cast<Il2Cpp.PlayerSkills>().CmdUse(0, new UnityEngine.Vector2(-1f, 0f));
        }
        yield return null;
    }

    // Go home, so that no later hit falls between the two readings and the combat ends.
    player.CmdSetTarget(null);
    player.movement.Warp(new UnityEngine.Vector3(player.bindPosition.x, player.bindPosition.y, 0f));
    yield return new UnityEngine.WaitForSeconds(4f);
    var total = new PocketCompendium.Features.Fights.Model.Ledger();
    total.Add(recorder.All);
    if (recorder.Current != null) total.Add(recorder.Current.Ledger);
    var counted = new System.Collections.Generic.Dictionary<string, long>();
    foreach (var row in PocketCompendium.Features.Fights.Model.FightTable.Rows(total, PocketCompendium.Features.Fights.Model.Tally.Damage, false))
        counted[row.Person.Name] = row.Amount;
    var wrong = new System.Collections.Generic.List<string>();
    foreach (var member in group)
    {
        if (member == null) continue;
        counted.TryGetValue(member.nameEntity, out long mine);
        if (mine != member.combatMeter.meterDamageDone) wrong.Add($"{member.nameEntity}: {mine} in Fights, {member.combatMeter.meterDamageDone} in the game");
    }
    if (!counted.ContainsKey(player.nameEntity)) wrong.Add("the player did no damage");
    Done(wrong.Count == 0 ? "same" : string.Join("; ", wrong));
}
System.AppDomain.CurrentDomain.SetData("smoke-mod.fight", null);
MelonLoader.MelonCoroutines.Start(Fight());
return "started";
