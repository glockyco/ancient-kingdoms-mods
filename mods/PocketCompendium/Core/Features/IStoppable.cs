namespace PocketCompendium.Core.Features;

/// <summary>A part of Pocket Compendium that an error can stop, as the notice card names it.</summary>
public interface IStoppable
{
    string Title { get; }

    bool Failed { get; }

    /// <summary>Whether the player can turn the stopped part on again.</summary>
    bool CanTurnOnAgain { get; }

    /// <summary>Clears the stop and returns whether it did.</summary>
    bool TurnOnAgain();
}
