using System;
using System.Collections.Generic;
using Il2Cpp;
using Il2CppInterop.Runtime.InteropTypes.Arrays;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Game;
using PocketCompendium.Features.SkillbarBuffs.Game;
using PocketCompendium.Features.SkillbarBuffs.Model;
using PocketCompendium.Features.SkillbarBuffs.Ui;
using UnityEngine;

namespace PocketCompendium.Features.SkillbarBuffs;

/// <summary>
/// Shows on the skillbar's buttons how long effects last and which buffs are missing, and keeps the
/// player's own debuffs apart on the target. It only reads the game's state.
/// </summary>
public sealed class SkillbarBuffsFeature : Feature
{
    private const float RefreshSeconds = 0.2f;
    private const float BagSeconds = 1f;
    private const string SkillKey = "skill:";
    private const string ItemKey = "item:";
    // Data slots of the two main pages. The extra skillbar's follow.
    // Source: server-scripts/UISkillbar.cs:MainSkillbarDataSlotCount.
    private const int MainSlots = 40;

    private readonly SkillbarBuffsSettings _settings;
    private readonly BuffFacts _facts = new();
    private readonly GroupReader _reader = new();
    private readonly LapsedBuffs _lapsed = new();
    private readonly TargetDebuffs _targetDebuffs = new();
    private readonly ReminderRow _row;

    private readonly Dictionary<int, ButtonMark> _marks = new();
    private readonly Dictionary<string, BagItem> _bag = new();
    // Reminders for food and potions by the buff they renew, until a button shows them.
    private readonly Dictionary<string, (Reminder Reminder, BagItem Item)> _consumables = new();
    private readonly List<RowEntry> _entries = new();
    private readonly HashSet<string> _onScreen = new();
    // Reminders the player clicked away, with the time their buff ran until, 0 without one. Each
    // returns once its buff was renewed.
    private readonly Dictionary<string, double> _hidden = new();

    private float _nextRefresh;
    private float _nextBag;
    private int _page = -1;

    private sealed class BagItem
    {
        public ItemFacts Facts;
        public int Amount;
    }

    public SkillbarBuffsFeature()
        : base("SkillbarBuffs", "Skillbar buffs", "Shows on your skillbar how long buffs and debuffs last and which buffs are missing.")
    {
        _settings = new SkillbarBuffsSettings(Settings);
        _row = new ReminderRow(_settings.RowPanel);
        Settings.Changed += () => _nextRefresh = 0f;
    }

    protected internal override void Enable() => _nextRefresh = 0f;

    protected internal override void Disable()
    {
        foreach (var mark in _marks.Values) mark.Destroy();
        _targetDebuffs.Restore();
        Forget();
    }

    // The buttons and target slots go with the World scene. The next world can be another character's.
    protected internal override void OnSceneUnloaded(string sceneName)
    {
        if (sceneName != "World") return;
        _targetDebuffs.Forget();
        Forget();
    }

    private void Forget()
    {
        _marks.Clear();
        _row.Destroy();
        _facts.Clear();
        _reader.Clear();
        _lapsed.Clear();
        _bag.Clear();
        _hidden.Clear();
        _page = -1;
    }

    protected internal override void Update()
    {
        var player = GameAccess.LocalPlayer;
        var bar = UISkillbar.singleton;
        var manager = GameAccess.NetworkManagerMmo;
        if (!GameAccess.InWorld || player == null || bar == null || manager == null)
        {
            _row.Hide();
            return;
        }

        // Turning the page shows other buttons, which would otherwise wait for the next refresh.
        bool refresh = Time.unscaledTime >= _nextRefresh || bar.currentSkillbar != _page;
        if (refresh)
        {
            _nextRefresh = Time.unscaledTime + RefreshSeconds;
            _page = bar.currentSkillbar;
            Refresh(player, bar, GameAccess.ServerTime(manager));
        }

        if (_row.UpdateInput() is { } clicked)
        {
            _hidden[clicked] = RunsUntil(player, clicked, GameAccess.ServerTime(manager));
            _nextRefresh = 0f;
        }

        if (_settings.OwnDebuffs.Value != OwnDebuffs.Off || _settings.FadeOthers.Value)
            _targetDebuffs.Update(player, refresh, _settings.OwnDebuffs.Value, _settings.FadeOthers.Value);
        else _targetDebuffs.Restore();
    }

    private void Refresh(Player player, UISkillbar bar, double now)
    {
        _reader.Refresh(player);
        bool alive = player.health.current > 0;
        _lapsed.Observe(_reader.Mine, now, alive);
        bool inDungeon = ZoneInfo.zones.TryGetValue(player.NetworkidZone, out var zone) && zone.isDungeon;

        _entries.Clear();
        _onScreen.Clear();
        FindConsumables(player, now, alive, inDungeon);

        var entries = PlayerSkillbar.slots;
        // Buttons on screen first, so the row only takes what none of them shows.
        for (int index = 0; index < entries.Length; index++)
        {
            var slot = SlotAt(bar, index);
            if (slot == null || !slot.gameObject.activeInHierarchy) continue;
            string reference = entries[index].reference;
            Show(slot, Look(player, reference, now, inDungeon));
            if (!string.IsNullOrEmpty(reference)) _onScreen.Add(reference);
        }

        if (_settings.Row.Value)
        {
            for (int index = 0; index < entries.Length; index++)
            {
                string reference = entries[index].reference;
                if (!string.IsNullOrEmpty(reference) && _onScreen.Add(reference)) AddHidden(player, reference, now, inDungeon);
            }

            foreach (var (buff, (reminder, item)) in _consumables)
                Add(ItemKey + buff, item.Facts.Icon, ButtonLook.Of(Mine(buff, now), reminder, now, true), ConsumableText(item, reminder));
        }

        foreach (var (key, until) in _hidden)
            if (RunsUntil(player, key, now) > until) _hidden.Remove(key);
        _entries.RemoveAll(entry => _hidden.ContainsKey(entry.Key));
        _row.Show(_entries, SlotAt(bar, 0));
    }

    private static UISkillbarSlot SlotAt(UISkillbar bar, int index)
    {
        Il2CppReferenceArray<UISkillbarSlot> slots = index < MainSlots ? bar.slots : bar.extraSlots;
        int position = index < MainSlots ? index : index - MainSlots;
        return slots != null && position < slots.Length ? slots[position] : null;
    }

    private void Show(UISkillbarSlot slot, ButtonLook look)
    {
        int key = slot.GetInstanceID();
        if (!_marks.TryGetValue(key, out var mark) || !mark.Alive)
        {
            if (look.Frame == FrameKind.None) return;
            mark = new ButtonMark(slot.image.rectTransform, slot.hotKeyOverlay.transform);
            _marks[key] = mark;
        }
        mark.Show(look);
    }

    private ButtonLook Look(Player player, string reference, double now, bool inDungeon)
    {
        if (string.IsNullOrEmpty(reference) || SkillbarMacro.IsReference(reference)) return ButtonLook.Nothing;
        bool showTime = _settings.TimeLeft.Value;
        int index = player.skills.GetSkillIndexByName(reference);
        if (index >= 0)
        {
            Skill skill = player.skills.skills[index];
            var facts = _facts.Skill(reference, skill.level, skill.data);
            return facts == null
                ? ButtonLook.Nothing
                : ButtonLook.Of(Active(facts, now), ReminderFor(player, facts, skill, now, inDungeon), now, showTime);
        }

        var item = ItemAt(player, reference);
        if (item == null) return ButtonLook.Nothing;
        var reminder = default(Reminder);
        if (_consumables.TryGetValue(item.BuffName, out var due))
        {
            reminder = due.Reminder;
            _consumables.Remove(item.BuffName);
        }
        return ButtonLook.Of(Mine(item.BuffName, now), reminder, now, showTime);
    }

    private ItemFacts ItemAt(Player player, string reference)
    {
        int index = player.inventory.GetItemIndexByName(reference);
        if (index >= 0) return _facts.Item(player.inventory.slots[index].item);
        index = player.equipment.GetItemIndexByName(reference);
        return index >= 0 ? _facts.Item(player.equipment.slots[index].item) : null;
    }

    private void AddHidden(Player player, string reference, double now, bool inDungeon)
    {
        int index = SkillbarMacro.IsReference(reference) ? -1 : player.skills.GetSkillIndexByName(reference);
        if (index < 0) return;
        Skill skill = player.skills.skills[index];
        var facts = _facts.Skill(reference, skill.level, skill.data);
        if (facts?.KeepUp == null) return;
        var reminder = ReminderFor(player, facts, skill, now, inDungeon);
        if (reminder.Any) Add(SkillKey + reference, facts.Icon, ButtonLook.Of(Active(facts, now), reminder, now, true), SkillText(facts, reminder));
    }

    private void Add(string key, Sprite icon, ButtonLook look, string text) =>
        _entries.Add(new RowEntry(key, icon, look, text));

    // When the buff behind a row entry ends, or 0 while it is off. An endless one never ends.
    private double RunsUntil(Player player, string key, double now)
    {
        if (key.StartsWith(ItemKey, StringComparison.Ordinal)) return End(Mine(key.Substring(ItemKey.Length), now));
        string name = key.Substring(SkillKey.Length);
        int index = player.skills.GetSkillIndexByName(name);
        if (index < 0) return 0d;
        Skill skill = player.skills.skills[index];
        var facts = _facts.Skill(name, skill.level, skill.data);
        return facts == null ? 0d : End(Active(facts, now));
    }

    private static double End(Effect? effect) => effect is not { } on ? 0d : on.Endless ? double.MaxValue : on.EndsAt;

    private Reminder ReminderFor(Player player, SkillFacts facts, Skill skill, double now, bool inDungeon)
    {
        if (facts.KeepUp == null || _settings.Missing.Value == BuffReminders.Off) return default;
        if (_reader.Group.Count == 0 || skill.CooldownRemaining() > 0f) return default;
        // Being low on mana passes. A cost above the maximum doesn't.
        if (skill.manaCosts > player.mana.max) return default;

        var reminder = Reminders.Check(facts.KeepUp, _reader.Group, now, inDungeon);
        if (facts.KeepUp.HasDrawback && reminder is { You: true, EndsIn: null } && !_lapsed.Due(facts.Name, now, evenIfSwitchedOff: false))
            return default;
        // Buffs that only ever reach mercenaries or a pet are the player's to renew all the same.
        bool ownOnly = _settings.Missing.Value == BuffReminders.You && facts.KeepUp.Reach is Reach.Group;
        return ownOnly ? reminder with { Others = 0 } : reminder;
    }

    private void FindConsumables(Player player, double now, bool alive, bool inDungeon)
    {
        _consumables.Clear();
        if (!_settings.Consumables.Value || !alive) return;

        foreach (var ended in _lapsed.Ended) Consider(player, ended, null, now, inDungeon);
        foreach (var effect in _reader.Mine)
            if (effect.Active(now) && effect.EndsSoon(now)) Consider(player, effect, effect.Remaining(now), now, inDungeon);
    }

    private void Consider(Player player, Effect effect, float? endsIn, double now, bool inDungeon)
    {
        var item = Carried(player, effect.Name);
        if (item == null || !item.Facts.Reminds || !Reminders.CanKeepUp(effect.Duration, item.Facts.Cooldown)) return;
        if ((inDungeon && !item.Facts.WorksInDungeons) || (item.Facts.DoubleExperience && DoubleExperienceEvent())) return;
        if (player.GetItemCooldown(item.Facts.CooldownCategory) > 0f) return;
        if (endsIn == null && !_lapsed.Due(effect.Name, now, evenIfSwitchedOff: true)) return;
        _consumables[effect.Name] = (new Reminder(true, 0, endsIn), item);
    }

    // The game refuses an experience potion while an event doubles experience.
    // Source: server-scripts/PotionItem.cs:CanUse.
    private static bool DoubleExperienceEvent()
    {
        var world = EnviromentSystem.singleton;
        return world != null && (world.isHalloween || world.isChristmas);
    }

    // The bags are read only while a reminder may need them, and once a second.
    private BagItem Carried(Player player, string buff)
    {
        if (Time.unscaledTime >= _nextBag)
        {
            _nextBag = Time.unscaledTime + BagSeconds;
            _bag.Clear();
            var slots = player.inventory.slots;
            for (int index = 0; index < slots.Count; index++)
            {
                var slot = slots[index];
                if (slot.amount <= 0) continue;
                var facts = _facts.Item(slot.item);
                if (facts == null) continue;
                if (_bag.TryGetValue(facts.BuffName, out var known)) known.Amount += slot.amount;
                else _bag[facts.BuffName] = new BagItem { Facts = facts, Amount = slot.amount };
            }
        }
        return _bag.TryGetValue(buff, out var item) ? item : null;
    }

    private Effect? Active(SkillFacts facts, double now)
    {
        if (facts.OnTarget) return _reader.TargetIsFriend ? null : Named(_reader.Target, facts.Name, now);
        switch (facts.Reach)
        {
            case Reach.You:
            case Reach.Group:
                return Mine(facts.Name, now);
            case Reach.OneFriend when _reader.TargetIsFriend:
                return Named(_reader.Target, facts.Name, now);
        }

        Effect? longest = null;
        foreach (var member in _reader.Group)
        {
            var held = Named(member.Effects, facts.Name, now);
            if (held != null && (longest == null || held.Value.EndsAt > longest.Value.EndsAt)) longest = held;
        }
        return longest;
    }

    private Effect? Mine(string name, double now) => Named(_reader.Mine, name, now);

    private static Effect? Named(IReadOnlyList<Effect> effects, string name, double now)
    {
        foreach (var effect in effects)
            if (effect.Name == name && effect.Active(now)) return effect;
        return null;
    }

    private static string SkillText(SkillFacts facts, Reminder reminder)
    {
        string state = reminder.EndsIn != null
            ? "Ends soon."
            : (reminder.You, reminder.Others) switch
            {
                (true, 0) => facts.Reach == Reach.OneFriend ? "Nobody in your group has it." : "You don't have it.",
                (true, 1) => "You and 1 group member don't have it.",
                (true, var others) => "You and " + others + " group members don't have it.",
                (false, 1) => "1 group member doesn't have it.",
                (false, var others) => others + " group members don't have it.",
            };
        return "<b>" + facts.DisplayName + "</b>\n" + state + "\nClick to hide this reminder.";
    }

    private static string ConsumableText(BagItem item, Reminder reminder) =>
        "<b>" + item.Facts.DisplayName + "</b>\n" + (reminder.EndsIn != null ? "Ends soon." : "The buff is gone.") +
        " You have " + item.Amount + " left.\nClick to hide this reminder.";
}
