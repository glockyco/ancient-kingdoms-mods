<!-- Source: server-scripts/Player.cs:UpdateServer_DEAD — a respawn in zone 26 returns to the remembered Chambers entrance instead of the bind point. -->
<!-- Source: server-scripts/TravelItem.cs:Use — Gate Scroll is refused only in zone 23, so inside the Chambers it still travels to the bind point. -->
<!-- Source: server-scripts/Player.cs:6242-6251 — leaving zone 26 through a portal finishes the run. -->
<div class="space-y-1">
  <h3 class="font-semibold">Bind Point</h3>
  <p class="text-muted-foreground">
    <span class="block">
      You respawn at your bind point and a Gate Scroll takes you there.
    </span>
    <span class="block">
      After a death in the <a
        href="/mechanics/chambers-of-chaos"
        class="text-blue-600 dark:text-blue-400 hover:underline"
      >
        Chambers of Chaos
      </a>, you respawn where you entered instead. A Gate Scroll used there
      still takes you to your bind point and ends the run.
    </span>
  </p>
</div>
