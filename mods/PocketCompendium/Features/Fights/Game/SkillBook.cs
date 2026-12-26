using System;
using System.Collections.Generic;
using Il2Cpp;

namespace PocketCompendium.Features.Fights.Game;

/// <summary>
/// The skills and effects seen in fights, by their English name. Reading a name copies it out of
/// the game's memory, so each skill is read once.
/// </summary>
internal sealed class SkillBook
{
    private readonly Dictionary<IntPtr, string> _keys = new();
    private readonly Dictionary<int, string> _buffKeys = new();
    private readonly Dictionary<string, ScriptableSkill> _skills = new(StringComparer.Ordinal);

    public string KeyOf(ScriptableSkill skill)
    {
        if (skill == null) return null;
        if (_keys.TryGetValue(skill.Pointer, out string key)) return key;
        key = skill.nameSkill;
        _keys[skill.Pointer] = key;
        _skills[key] = skill;
        return key;
    }

    public string KeyOf(Buff buff)
    {
        if (_buffKeys.TryGetValue(buff.hash, out string key)) return key;
        return _buffKeys[buff.hash] = KeyOf(buff.data);
    }

    /// <summary>The skill for its icon and its name in the player's language, or null.</summary>
    public ScriptableSkill Find(string key) => key != null && _skills.TryGetValue(key, out var skill) ? skill : null;
}
