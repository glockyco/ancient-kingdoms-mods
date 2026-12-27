<!-- Source: server-scripts/PaladinBeaconSkill.cs:Apply,IsCompanion; PaladinDevotionSkill.cs:Heal — the monster's target heals for a rounded share of the Health the monster lost, at most a twentieth of the Paladin's maximum Health, then ReceivedHealing applies. -->
<div class="space-y-1">
  <h3 class="font-semibold">Beacon Healing</h3>
  <p>
    The heal goes to whoever the monster is attacking when you strike. That can
    be you, a party member, or a mercenary or companion of your party. It must
    be within 8 yd of you.
  </p>
  <p class="text-muted-foreground">
    The heal is a share of the Hit Points the monster lost, rounded, and at most
    5% of your maximum Hit Points. Your Wisdom does not increase it. Healing
    bonuses of the target, such as
    <a class="reference-link" href="/skills/aura_of_mercy">Aura of Mercy</a>,
    apply after the limit.
  </p>
</div>
