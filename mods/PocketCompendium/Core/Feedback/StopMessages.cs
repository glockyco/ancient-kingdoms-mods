using System.Collections.Generic;
using Il2Cpp;
using PocketCompendium.Core.Features;
using PocketCompendium.Core.Text;

namespace PocketCompendium.Core.Feedback;

/// <summary>
/// Tells the player what stopped with the game's own message and chat line. It stands in for the
/// notice card after the card itself failed, so it draws nothing of its own.
/// </summary>
internal sealed class StopMessages
{
    private readonly Queue<IStoppable> _waiting = new();

    public void Add(IStoppable part) => _waiting.Enqueue(part);

    /// <summary>Shows what waits. A part can stop before the player exists, so call it only with one.</summary>
    public void Show(Player player)
    {
        while (_waiting.Count > 0)
        {
            var part = _waiting.Dequeue();
            // The game adds the chat line's full stop.
            if (part.Failed)
                player.ShowImportantMessage(ModText.Name + ": " + part.Title + " stopped after an error", Il2Cpp.Utils.colorImportantWarning, showChat: true);
        }
    }
}
