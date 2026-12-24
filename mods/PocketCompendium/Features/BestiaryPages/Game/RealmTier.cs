using Il2Cpp;
using Il2CppMirror;
using PocketCompendium.Core.Game;
using UnityEngine;

namespace PocketCompendium.Features.BestiaryPages.Game;

/// <summary>
/// The world's strength tier, one for each player beyond the first and at most 4. Only the server
/// holds it, but every monster it sends carries it, so a client reads it from any monster in range
/// and keeps the last one while there is none.
/// </summary>
// Source: server-scripts/RealmStrength.cs:TierFor; Health.cs:UpdateRealmTier.
internal static class RealmTier
{
    private const float ReadSeconds = 1f;

    private static Player _player;
    private static int _tier;
    private static float _nextRead;

    public static int Current
    {
        get
        {
            if (GameAccess.HostsServer) return RealmStrength.Tier;

            // Another player object means another world.
            var player = Player.localPlayer;
            if (player != _player)
            {
                _player = player;
                _tier = 0;
                _nextRead = 0f;
            }

            if (Time.unscaledTime < _nextRead) return _tier;
            _nextRead = Time.unscaledTime + ReadSeconds;
            foreach (var identity in NetworkClient.spawned.Values)
            {
                var monster = identity != null ? identity.GetComponent<Monster>() : null;
                if (monster == null || monster.isDummy) continue;
                _tier = monster.health.RealmTier;
                break;
            }

            return _tier;
        }
    }
}
