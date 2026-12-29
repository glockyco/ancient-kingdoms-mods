<script lang="ts">
  import Chapter from "#lib/components/reference/Chapter.svelte";
  import Formula from "#lib/components/reference/Formula.svelte";
  import RefTable from "#lib/components/reference/RefTable.svelte";
  import Topic from "#lib/components/reference/Topic.svelte";
  import { timingCalculation } from "#lib/calculation/combat.ts";
</script>

<Chapter id="timing">
  <Topic id="haste">
    <!-- Source: server-scripts/Player.cs:GetSkillRefractoryPeriod,StartRequestedCast; Pet.cs:2679-2684; Skills.cs:StartCast,FinishCast,FinishCastMeleeAttackMonster — Haste changes player weapon waits and selected non-spell cooldowns, while spell haste changes player and mercenary casts. -->
    <p>
      Haste changes weapon waits or non-spell cooldowns, depending on the
      attacker. Spell Casting Haste changes player and mercenary spell casts.
    </p>
    <RefTable
      caption="Attack Intervals and the Effects of Haste and Spell Casting Haste"
      minWidth="40rem"
    >
      <thead>
        <tr>
          <th scope="col">Attack</th>
          <th scope="col">Time Between Uses</th>
          <th scope="col">What Haste Does</th>
          <th scope="col">What Spell Casting Haste Does</th>
        </tr>
      </thead>
      <tbody>
        <!-- Source: server-scripts/Player.cs:3989-4026; Combat.cs:344-350 — weapon auto attacks use cast time plus a Haste-adjusted weapon wait bounded to 0.25–2 seconds. -->
        <tr>
          <th scope="row">Player Weapon Auto Attack</th>
          <td>Cast time + <a href="#attack-speed">weapon wait</a></td>
          <td>Shortens weapon wait</td>
          <td>No effect</td>
        </tr>
        <!-- Source: server-scripts/Skills.cs:956-965; Player.cs:StartRequestedCast,GetSkillRefractoryPeriod — player spell casts subtract the bounded spell haste, followed by a fixed auto-attack wait. -->
        <tr>
          <th scope="row">
            Player Spell Auto Attack, Such as
            <a href="/skills/mystic_spark">Mystic Spark</a>
          </th>
          <td>Shortened cast + <a href="#cast-speed">0.75s</a></td>
          <td>No effect</td>
          <td>Shortens cast</td>
        </tr>
        <!-- Source: server-scripts/Skills.cs:StartCast,FinishCast — player cooldowns use their listed duration, and spell casts subtract spell haste. -->
        <tr>
          <th scope="row">Player Skills Other Than Auto Attacks</th>
          <td>Cast time + cooldown</td>
          <td>No effect</td>
          <td>Shortens spell casts</td>
        </tr>
        <!-- Source: server-scripts/Skills.cs:1177-1209; Pet.cs:2679-2684: Haste shortens a companion's first skill's cooldown only if that skill is not a spell, and non-mercenary casts receive no spell haste. -->
        <tr>
          <th scope="row">Companion's First Skill, If It Is Not a Spell</th>
          <td>Cast time + cooldown × (100% − Haste)</td>
          <td>Shortens cooldown</td>
          <td>No effect</td>
        </tr>
        <!-- Source: server-scripts/Skills.cs:1177-1209; Pet.cs:2679-2684 — other companion and familiar skills keep their cooldowns and receive no spell haste. -->
        <tr>
          <th scope="row">Other Companion and Familiar Skills</th>
          <td>Cast time + cooldown</td>
          <td>No effect</td>
          <td>No effect</td>
        </tr>
        <!-- Source: server-scripts/Skills.cs:1177-1209 — mercenary non-spell auto attacks use Haste to shorten cooldown. -->
        <tr>
          <th scope="row">Mercenary Auto Attack</th>
          <td>Cast time + cooldown × (100% − Haste)</td>
          <td>Shortens cooldown</td>
          <td>No effect</td>
        </tr>
        <!-- Source: server-scripts/Skills.cs:956-965,1177-1209; Pet.cs:2679-2684 — mercenary spells use the bounded spell haste for casts and keep their cooldowns. -->
        <tr>
          <th scope="row">Mercenary Spell</th>
          <td><a href="#cast-speed">Shortened cast</a> + cooldown</td>
          <td>No effect</td>
          <td>Shortens cast</td>
        </tr>
        <!-- Source: server-scripts/Skills.cs:FinishCastMeleeAttackMonster; Monster.cs:2255-2261; Npc.cs:1313-1321 — monster and NPC non-spell attacks reduce cooldown by their skill Haste bonus. -->
        <tr>
          <th scope="row">Monster and NPC Non-Spell Attacks</th>
          <td>Cast time + cooldown × (100% − Haste)</td>
          <td>Shortens cooldown</td>
          <td>No effect</td>
        </tr>
        <!-- Source: server-scripts/Monster.cs:3705,2255-2261; Npc.cs:679,1313-1321; Skills.cs:FinishCast — monster and NPC casts receive zero spell haste, and spells keep their cooldowns. -->
        <tr>
          <th scope="row">Monster and NPC Spells</th>
          <td>Cast time + cooldown</td>
          <td>No effect</td>
          <td>No effect</td>
        </tr>
      </tbody>
    </RefTable>
  </Topic>

  <Topic id="attack-speed">
    <!-- Source: server-scripts/Player.cs:3945 — a finished cast calls StartSkillRefractoryPeriod. -->
    <!-- Source: server-scripts/Player.cs:GetSkillRefractoryPeriod — the wait is 0.75 seconds for a spell or a skill without a weapon requirement, otherwise the weapon wait. -->
    <p>
      Every skill you finish starts a wait before your next auto attack: 0.75
      seconds after a spell or a skill that needs no weapon, or the weapon wait
      below after a weapon skill.
    </p>
    <!-- Source: server-scripts/Combat.cs:340-351; Player.cs:3989-4026 — player Haste is bounded to −80%–80% before changing the weapon wait. -->
    <p>
      Haste shortens the weapon wait. Haste above 80% counts as 80%, and below
      −80% as −80%.
    </p>
    <!-- Source: server-scripts/Player.cs:3989-4026 — the wait is weapon delay minus its Haste share, divided by 25 and bounded to 0.25–2 seconds, then added to cast time. -->
    <Formula calculation={timingCalculation()} />
    <!-- Source: server-scripts/Player.cs:EventRefractoryPeriod,GetSkillRefractoryPeriod; Skills.cs:FinishCast — the recovery wait gates auto attacks only, and other player skill cooldowns use their listed duration. -->
    <p>
      The wait delays only the next auto attack. Other ready skills can be used
      right away.
    </p>
  </Topic>

  <Topic id="cast-speed">
    <!-- Source: server-scripts/Skills.cs:StartCast,FinishCast; Player.cs:StartRequestedCast; Pet.cs:2679-2684 — spell haste shortens player and mercenary spell casts without changing cooldowns. -->
    <p>
      Spell Casting Haste shortens player and mercenary spell casts without
      changing cooldowns.
    </p>
    <!-- Source: server-scripts/Combat.cs:354-364; Player.cs:StartRequestedCast; Pet.cs:2679-2684 — player and mercenary spell casts use the summed spell haste bounded to −50%–50%, the value the character window shows. -->
    <p>Spell Casting Haste above 50% counts as 50%, and below −50% as −50%.</p>
    <!-- Source: server-scripts/Skills.cs:956-965; Player.cs:GetSkillRefractoryPeriod — spell auto attacks use the shortened cast plus a fixed 0.75-second wait. -->
    <Formula calculation={timingCalculation(true)} />
  </Topic>
</Chapter>
