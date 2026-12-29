<script lang="ts">
  import MechanicsPage from "#lib/components/mechanics/MechanicsPage.svelte";
  import MechanicsSection from "#lib/components/mechanics/MechanicsSection.svelte";

  // Source: server-scripts/AmbientWorldPlacement.cs:IsExteriorZone — adventurers appear only in these six open-world zones.
  const ZONES = [
    { id: "twilight_forest", name: "Twilight Forest" },
    { id: "the_lone-lands", name: "The Lone-lands" },
    { id: "everfrost", name: "Everfrost" },
    { id: "crescent_coast", name: "Crescent Coast" },
    { id: "the_molten_summit", name: "The Molten Summit" },
    { id: "northern_wastes", name: "Northern Wastes" },
  ];
</script>

<MechanicsPage
  href="/mechanics/adventurers"
  description="Where NPC adventurers roam, what they do, what fighting beside them earns, and the Wandering Merchant."
>
  <MechanicsSection id="where">
    {#snippet description()}
      Other adventurers roam the open world while players are there.
    {/snippet}

    <!-- Source: server-scripts/AmbientWorldPopulation.cs:TickServer,IsUnobserved — a zone with a player fills with adventurers who arrive out of sight. -->
    <p>
      They appear in {#each ZONES as zone, index (zone.id)}{index > 0
          ? index === ZONES.length - 1
            ? " and "
            : ", "
          : ""}<a href="/zones/{zone.id}" class="reference-link">
          {zone.name}
        </a>{/each}, never in dungeons. They arrive out of sight, and a zone
      fills up over the first few minutes after you enter it.
    </p>
    <!-- Source: server-scripts/AmbientWorldPopulation.cs:Spawn; server-scripts/AmbientAdventurer.cs:Initialize,InitializeCombatRole,ApplyStats; server-scripts/AmbientWorldCombat.cs:AllowsCombat — a random name, one of six classes, a level from 1 to 50, 150 + 60 Health per level, and no fighting with players. -->
    <p>
      Each one has a random name, a random class and a random level from 1 to
      50. Its Health is 150 plus 60 per level. You can't attack them, and they
      never attack you.
    </p>
  </MechanicsSection>

  <MechanicsSection id="activities">
    <!-- Source: server-scripts/AmbientAdventurer.cs:FinishGatheringActivity; server-scripts/AmbientWorldPopulation.cs:ChooseActivity,VisitTavern — gathering leaves the node as it was. -->
    <p>
      They gather at resource nodes without using them up, stop at shops and
      taverns, and walk from one place to the next.
    </p>
  </MechanicsSection>

  <MechanicsSection id="fighting">
    <!-- Source: server-scripts/AmbientWorldCombat.cs:IsEligible,AdjustDamage; server-scripts/AmbientWorldPlacement.cs:AvailableHuntTarget — ordinary monsters from 8 levels below to 2 above the leader, never bosses, elites or invaders, and a small share of the monster's Health per hit. -->
    <p>
      Adventurers hunt ordinary monsters near their own level and never fight
      bosses, elites or invaders. Their hits are weak, so their fights take a
      long time.
    </p>
    <!-- Source: server-scripts/Monster.cs:OnDeath; server-scripts/AmbientWorldCombat.cs:OnMonsterDeath — adventurers leave the threat list before loot is assigned, so a kill without a player has no owner. -->
    <p>
      A monster that only adventurers hit drops nothing and gives no experience.
      If you hit it too, the kill is yours as usual.
    </p>
  </MechanicsSection>

  <MechanicsSection id="talking">
    <!-- Source: server-scripts/AmbientAdventurer.cs:OnInteract,UserCode_CmdGreetTraveler__NetworkConnectionToClient — a greeting stops the adventurer and it answers. -->
    <p>Click an adventurer to talk. It stops and answers in a speech bubble.</p>
  </MechanicsSection>

  <MechanicsSection id="merchants">
    <!-- Source: server-scripts/AmbientWorldPopulation.cs:Spawn; server-scripts/AmbientAdventurer.cs:HasCustomer — a merchant's level is within 2 of the player it appears for, and it stops while a nearby player targets it. -->
    <p>
      A <a href="/npcs/wandering_merchant" class="reference-link">
        Wandering Merchant
      </a>
      sells arrows, bandages and potions. Each one has a random name and a level within
      2 of yours. Target it, and it stops so you can trade.
    </p>
    <!-- Source: server-scripts/AmbientWorldPopulation.cs:PopulateMarketStands — market traders are ambient adventurers initialized at level Random.Range(10, 51). -->
    <p>
      Around the fountain in Milldenn, adventurers of level 10 to 50 run the
      <a href="/mechanics/milldenn-market" class="reference-link">
        Milldenn Market
      </a>.
    </p>
  </MechanicsSection>
</MechanicsPage>
