<script lang="ts">
  import { ATTRIBUTE_RATES } from "#lib/calculation/attribute-rules.ts";
  import { formatPercent } from "#lib/calculation/format.ts";
  import ScrollRegion from "#lib/components/ScrollRegion.svelte";
  import Breadcrumb from "#lib/components/Breadcrumb.svelte";
  import EntityLink from "#lib/components/EntityLink.svelte";
  import MechanicsLink from "#lib/components/MechanicsLink.svelte";
  import PageSections from "#lib/components/PageSections.svelte";
  import { MECHANICS_SECTIONS } from "#lib/data/mechanics-sections.ts";
  import Seo from "#lib/components/Seo.svelte";
  import * as Card from "#lib/components/ui/card/index.ts";
  import Calculation from "#lib/components/Calculation.svelte";
  import {
    bardCharmResistance,
    finalCadenceMelody,
    melodyBonus,
  } from "#lib/calculation/bard.ts";
</script>

<Seo
  title="Bard Songs and Charm - Ancient Kingdoms"
  description="How Bard songs repeat, share their auras, use active slots, and charm a monster in Ancient Kingdoms."
  path="/mechanics/bard"
/>

<div class="container mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
  <Breadcrumb
    items={[
      { label: "Home", href: "/" },
      { label: "Mechanics", href: "/mechanics" },
      { label: "Bard Songs and Charm" },
    ]}
  />

  <h1 class="text-3xl font-bold">Bard Songs and Charm</h1>

  <PageSections sections={MECHANICS_SECTIONS["/mechanics/bard"]} />

  <Card.Root id="songs" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="music">
        Bard Songs and Moving Auras
      </Card.Title>
      <!-- Source: server-scripts/PlayerSkills.cs:CompleteBardSongCast; PlayerSkills.cs:BeginBardSong — a selected song recasts and renews its active duration. -->
      <Card.Description>
        Your selected song recasts automatically, renewing its duration.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-5 text-sm text-muted-foreground">
      <!-- Source: server-scripts/PlayerSkills.cs:LateUpdate,CompleteBardSongCast,CanContinueBardSong,UserCode_CmdUseBardSong__Int32 — song casts repeat during movement or ordinary casting while the Bard can continue. -->
      <p>
        A song keeps repeating while you move or cast other skills.<br />
        Selecting another song changes which song repeats.
      </p>
      <!-- Source: server-scripts/PlayerSkills.cs:CanContinueBardSong,UserCode_CmdStopBardSong__Int32; UIBuffs.cs:Update — buff-bar clicks stop and remove a song. -->
      <p>
        Repetition stops if you die, are stunned or feared, start a trade, visit
        a barber, or unequip your instrument.<br />
        Click a song's icon in your buff bar to remove its effects and stop it repeating.
      </p>
      <!-- Source: server-scripts/ScriptableSkill.cs:CheckWeapon, PlayerSkills.cs:CanContinueBardSong; PlayerSkills.cs:UserCode_CmdUseBardSong__Int32 — Instrument requirements are checked before starting and during continued performance. -->
      <p>Bard songs require an equipped instrument.</p>
      <!-- Source: server-scripts/PlayerSkills.cs:BeginBardSong,GetMaximumActiveBardSongs,RemoveActiveBardSong,RemoveExpiredBardSongs — the default limit is two, an unlimited passive removes it, and at a limit a new song displaces the oldest refreshed entry. -->
      <p>
        You can keep two songs active at once by default.<br />
        A new song at the limit removes the least recently refreshed song and its
        effects.<br />
        <a href="/skills/polyphony" class="reference-link"> Polyphony </a>
        removes the limit. Each song still ends when its duration runs out.
      </p>
      <!-- Source: server-scripts/BardVirtuositySkill.cs:IsDamageBonusActive; BardFinalCadenceSkill.cs:HasRequiredSongsActive — both check for at least three active songs. -->
      <p>
        <a href="/skills/virtuosity" class="reference-link"> Virtuosity </a>
        and
        <a href="#cadence" class="reference-link"> Final Cadence </a> need at least
        three active songs.
      </p>
      <!-- Source: server-scripts/PlayerSkills.cs:BeginBardSong,StopBardSongRepetition,StopAllBardSongs,RemoveExpiredBardSongs — changing the selected song does not remove earlier effects, but expiry or explicit removal does. -->
      <p>
        Earlier songs keep their effects when you switch songs or the repeating
        cast stops. They end when they expire, you stop them, or a new song
        displaces them.
      </p>

      <ScrollRegion label="Aura Recipients">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border text-foreground">
              <th class="py-2 pr-5 text-left font-medium">Aura</th>
              <th class="py-2 text-left font-medium">Recipients</th>
            </tr>
          </thead>
          <tbody>
            <!-- Source: server-scripts/BardSongSkill.cs:CollectAuraCandidates,CollectPartyInRange,AddPlayerAndFollowers,AddFollower — living, visible, nearby Bard and same-zone party members and their active non-familiar pets and mercenaries are candidates. -->
            <tr class="border-b border-border/50">
              <th class="py-3 pr-5 text-left font-medium text-foreground">
                Beneficial
              </th>
              <td class="py-3">
                The Bard, living party members within the song's tooltip range
                in the same zone, and their active companions and mercenaries.<br
                />
                Familiars do not receive these auras.
              </td>
            </tr>
            <!-- Source: server-scripts/BardAreaSongSkill.cs:CollectAuraCandidates — Cacophony removes Monsters with speed at most -50, other songs remove Monsters with aggroList.Count == 0. -->
            <!-- Source: server-scripts/PlayerSkills.cs:LateUpdate — RefreshBardSongAura runs every 0.5 seconds. -->
            <!-- Source: server-scripts/PlayerSkills.cs:RefreshBardSongAura — fresh casts call RefreshBardSongAura with freshCast true. -->
            <!-- Source: server-scripts/PlayerSkills.cs:RefreshBardSongAura; AreaDebuffSkill.cs:ApplyToCandidates — a newly reached monster gets the Bard's threat and targets the Bard if it had no target. -->
            <tr class="border-b border-border/50">
              <th class="py-3 pr-5 text-left font-medium text-foreground">
                Harmful
              </th>
              <td class="py-3">
                Enemy monsters within the song's range that are in combat with
                anyone, not only your party. The song reaches a monster within
                0.5 seconds of it entering range or joining a fight.<br />
                <a href="/skills/cacophony" class="reference-link">
                  Cacophony
                </a>
                also hits monsters that are not fighting yet, unless they are
                <a href="/mechanics/combat#sleep" class="reference-link">
                  asleep
                </a>. Cacophony can start fights with them.
              </td>
            </tr>
          </tbody>
        </table>
      </ScrollRegion>

      <!-- Source: server-scripts/PlayerSkills.cs:RefreshBardSongAura; Skills.cs:AbsorbWithWards; website/data/compendium.db skills.buff_category — categorized songs apply fresh effects, a Ward song applies once per cast and restores a suspended Ward with time and absorption left, and other songs restore suspended effects. -->
      <p>
        Leaving range removes the aura. Most songs resume with the same strength
        and time left when you return, including any weakening from cleansing.<br
        />
        March of Celerity, Anthem of Focus, Grand Symphony, and Wayfarer's Rhythm
        start fresh instead.<br />
        <a href="/skills/aegis_aria" class="reference-link"> Aegis Aria </a> resumes
        with the Ward and time it had left. A Ward that is used up or runs out stays
        gone until your next cast.
      </p>
      <!-- Source: server-scripts/PlayerSkills.cs:BeginBardSong,CompleteBardSongCast; Skills.cs:ApplyFinishedCast — automatic repeats apply a fresh cast and clear attempted recipients. -->
      <p>
        The song tries to apply a resisted or removed aura again on its next
        cast, including an automatic repeat.
      </p>
      <!-- Source: server-scripts/BardSongSkill.cs:TryApplyAuraBuff,GetStackingStrength; website/data/compendium.db skills.buff_category — same-category songs compare speed, damage, haste and accuracy bonuses across Bards and mercenary versions, and an existing song of at least equal strength stays. -->
      <!-- Source: server-scripts/Skills.cs:TryAddOrRefreshBuff — Aegis Aria (category Ward) instead compares Ward capacity, and a present Ward stays unless the new one is larger. -->
      <!-- Source: server-scripts/PlayerSkills.cs:RefreshBardSongAura; Skills.cs:AddOrRefreshBuff — an uncategorized song skips another Bard's copy between casts, and a fresh cast re-adds it by name, replacing that copy; songs with different names are added separately. -->
      <p>
        Two Bards' March of Celerity, Anthem of Focus, Grand Symphony, or
        Wayfarer's Rhythm (including a Bard mercenary's version) do not stack.
        The stronger wins, and an equal effect already present stays.<br />
        A second Bard's Aegis Aria replaces one already present only if it is stronger.<br
        />
        Every other song replaces another Bard's copy of the same song on an ally
        at each cast, including an automatic repeat. Different songs stack.
      </p>
      <!-- Source: server-scripts/BuffSkill.cs:ScaleWithCharisma — songs multiply eligible values by their share of the capped Charisma bonus. -->
      <!-- Source: server-scripts/Skills.cs:GetFinalHealOverTime and BuffSkill.cs:GetDebuffPowerAttribute — songs skip the Wisdom healing bonus and use Charisma before the Intelligence branch. -->
      <p>
        <a href="/mechanics/character#attributes" class="reference-link">
          Charisma
        </a>
        adds {ATTRIBUTE_RATES.songPowerPerCharisma} per point to song power, up to
        a {ATTRIBUTE_RATES.maxSongPowerBonus} bonus. Wisdom and Intelligence do not
        strengthen songs.
      </p>
      <!-- Source: server-scripts/BardSongSkill.cs:GetCombatPercentBonus and BuffSkill.cs:ScaleWithCharisma — Anthem of Focus and March of Celerity use the exported song and Spell Haste multipliers. -->
      <p>
        Some effects use only part of that bonus. At 1&#8239;000 Charisma, a
        full bonus doubles the listed effect.
        <EntityLink href="/skills/anthem_of_focus" name="Anthem of Focus" />
        grants 50% more Accuracy than listed.
        <EntityLink href="/skills/march_of_celerity" name="March of Celerity" />
        grants 70% more Haste and 50% more Spell Haste.
      </p>
      <p>
        <MechanicsLink section="combat#songs">Song Strength</MechanicsLink> shows
        which effects change and how they round.<br />
        See the <EntityLink href="/classes/bard" name="Bard class page" /> for skills
        and ranks.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="cadence" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="music">
        <a href="/skills/final_cadence" class="reference-link">
          Final Cadence
        </a>
      </Card.Title>
    </Card.Header>
    <Card.Content class="space-y-5 text-sm text-muted-foreground">
      <!-- Source: server-scripts/BardFinalCadenceSkill.cs:HasRequiredSongsActive,Apply,ToolTip,FormatScaledValue — a player Bard needs three active songs, and the tooltip includes Charisma scaling before Melody is applied. -->
      <p>
        Final Cadence requires at least three active songs. The tooltip shows
        its Charisma bonus separately. Add that bonus to the listed damage or
        healing before applying the Melody bonus below.
      </p>

      <ScrollRegion label="Active Song Effects">
        <table class="w-full border-collapse text-sm">
          <thead>
            <tr class="border-b border-border text-foreground">
              <th class="py-2 pr-5 text-left font-medium">Active Songs</th>
              <th class="py-2 text-left font-medium">Damage and Healing</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-5">3</td>
              <td class="py-2">No bonus</td>
            </tr>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-5">4</td>
              <td class="py-2">+{formatPercent(melodyBonus(4))}</td>
            </tr>
            <tr class="border-b border-border/50">
              <td class="py-2 pr-5">5</td>
              <td class="py-2">+{formatPercent(melodyBonus(5))}</td>
            </tr>
            <tr>
              <td class="py-2 pr-5">6 or more</td>
              <td class="py-2">+{formatPercent(melodyBonus(6))}</td>
            </tr>
          </tbody>
        </table>
      </ScrollRegion>
      <Calculation calculation={finalCadenceMelody()} />
      <!-- Source: server-scripts/BardFinalCadenceSkill.cs:Apply; PlayerSkills.cs:GetFinalCadenceSongBonus — the bonus reads the active song count when the cast finishes, and only a player Bard receives it. -->
      <p>
        Melody counts your active songs when the cast finishes. <a
          href="/mercenaries/bard_mercenary"
          class="reference-link"
        >
          Bard mercenaries
        </a> receive no Melody bonus.
      </p>
      <!-- Source: server-scripts/BardFinalCadenceSkill.cs:FindEnemies — living, non-hidden, visible and attackable monsters qualify without combat, party-target or zone requirements. The IL compares speed with -50 and skips at or below it. -->
      <p>
        Final Cadence hits every monster in range that you could attack, in
        combat or not, except
        <a href="/mechanics/combat#sleep" class="reference-link"> sleeping </a> ones.
      </p>
    </Card.Content>
  </Card.Root>

  <Card.Root id="charm" class="bg-muted/30">
    <Card.Header>
      <Card.Title level={2} topic="control">
        Bard Charm: <a
          href="/skills/verse_of_beguilement"
          class="reference-link"
        >
          Verse of Beguilement
        </a>
      </Card.Title>
      <!-- Source: server-scripts/BardCharmSongSkill.cs:Apply, server-scripts/Monster.cs:BeginBardCharm — a successful charm changes one monster into a Bard-controlled ally. -->
      <Card.Description>
        Charm turns one monster into a temporary ally.
      </Card.Description>
    </Card.Header>
    <Card.Content class="space-y-5 text-sm text-muted-foreground">
      <!-- Source: server-scripts/BardCharmSongSkill.cs:IsValidCharmTarget,Apply — charm accepts a living monster but excludes bosses, elites, dummies, returning monsters, and immune or resistant targets. -->
      <p>
        Bosses, elites, training dummies, monsters returning home, and
        debuff-immune monsters cannot be charmed. Other living monsters can
        resist.
      </p>
      <!-- Source: server-scripts/Combat.cs:GetProbResistMagic; BardCharmSongSkill.cs:GetCharmResistChance — clamp the base roll before applying Charm's level and Charisma adjustments. -->
      <p>
        Charm's resist chance depends on your level and Charisma, and the
        monster's level and Magic Resist. Read the monster's Magic Resist on its
        <a href="/monsters" class="reference-link"> monster page </a>.
      </p>
      <Calculation calculation={bardCharmResistance()} />
      <!-- Source: server-scripts/Combat.cs:DealDamageAt; BardCharmSongSkill.cs:GetCharmedDamageMultiplier; uMMORPG.Scripts.PlayerAttributes/Charisma.cs:GetBardPowerMultiplier — the Charm multiplier applies to every damage type. -->
      <p>
        A charmed monster deals 45% of its usual damage.<br />
        Each point of Charisma adds 0.045% to that share, up to 100%. Negative Charisma
        counts as 0.
      </p>
      <!-- Source: server-scripts/Monster.cs:TryUpdateBardCharm,FindBardCharmCombatTarget,IsValidBardCharmCombatTarget,IsBardCharmGroupThreat,IsEntityInBardGroup — the charmed creature follows its Bard when idle and finds reachable nearby monsters that threaten the Bard's group. -->
      <p>
        Your charmed creature follows you and attacks nearby monsters
        threatening you or your party. Selecting a monster does not order it to
        attack.
      </p>
      <!-- Source: server-scripts/BardCharmSongSkill.cs:GetCharmTarget; PlayerSkills.cs:UserCode_CmdStopBardSong__Int32,RemoveActiveBardSong — a buff-bar click releases the current charm before another can be selected. -->
      <p>
        You can charm one creature at a time, and other Bards cannot take it
        from you. To change creatures, first release yours by clicking the
        charm's song icon in your buff bar.
      </p>
      <!-- Source: server-scripts/BardCharmSongSkill.cs:Apply, PlayerSkills.cs:BeginBardSong,IsBardSong — a successful charm is tracked as an active Bard song and occupies a slot. -->
      <p>
        Charm uses a song slot and follows the <a
          href="#songs"
          class="reference-link"
        >
          song limit
        </a> above.
      </p>
      <!-- Source: server-scripts/BardCharmSongSkill.cs:GetCharmTarget,CheckTarget,CheckDistance, PlayerSkills.cs:CompleteBardSongCast; PlayerSkills.cs:UserCode_CmdUseBardSong__Int32 — repeated casts keep the original charm target and require range and visibility to renew it. -->
      <p>
        Repeating the song renews your existing charm, regardless of your
        selection. Keep the creature visible and within cast range.
      </p>
      <!-- Source: server-scripts/Monster.cs:TryUpdateBardCharm,HasActiveBardCharmBuff,OnDeath, PlayerSkills.cs:StopAllBardSongs,RemoveActiveBardSong,OnStopServer; ZoneTrigger.cs:OnTriggerEnter2D — charm ends on removal or expiry, monster death, Bard death, zone separation, or leaving the server. -->
      <p>
        Charm ends if its effect expires or is removed, or if the creature dies.<br
        />
        It also ends if you die, change zones, or leave the game.
      </p>
      <!-- Source: server-scripts/Monster.cs:EndBardCharm; PlayerSkills.cs:StopBardCharm; ZoneTrigger.cs:OnTriggerEnter2D; Player.cs:CmdPortalDestination — ordinary release is hostile within chase distance; zone and portal release is peaceful. -->
      <p>
        When charm expires or you stop the song, the monster attacks you if you
        are alive and within its
        <a href="/mechanics/monster-spawns#leashing" class="reference-link">
          chase limit
        </a>
        (20 yd by default).<br />
        Changing zones or using a portal releases the creature peacefully and frees
        the charm's song slot.
      </p>
    </Card.Content>
  </Card.Root>
</div>
