#!/usr/bin/env node
/**
 * Checks Pocket Compendium in the running game: every feature, hook and place in the game's interface,
 * a fight counted against the game's own meter, leaving and entering a world again, and the time the
 * mod takes per frame. Run it before a mod release and after a game update.
 *
 * Usage: pnpm smoke:mod --character <name> [--seconds 30] [--limit 1.5]
 *
 * Start the game first, with the mod, HotReplCommands and the HotRepl host in its Mods folder. The test
 * plays only in the scratch database, so the character has to exist there. It ends the game.
 * HOTREPL_URL names another address than the default one.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";

const BOSS = "Braldur Stonefist";
const PROFILER =
  "../.agents/skills/hotrepl-runtime-inspection/scripts/frame-profiler.csx";

const { values: options } = parseArgs({
  options: {
    character: { type: "string" },
    seconds: { type: "string", default: "30" },
    // The mean time of the mod's frame in milliseconds, with every feature on.
    limit: { type: "string", default: "1.5" },
  },
});
if (!options.character)
  throw new Error("Name a scratch character with --character");
const seconds = Number(options.seconds);

let failures = 0;
function check(what, ok, found = "") {
  if (!ok) failures++;
  console.log(
    `${ok ? "OK  " : "FAIL"} ${what}${ok || found === "" ? "" : `: ${found}`}`,
  );
}

function hotrepl(...args) {
  const result = spawnSync("pnpm", ["exec", "hotrepl", ...args], {
    cwd: join(import.meta.dirname, ".."),
    encoding: "utf8",
  });
  if (result.error) throw result.error;
  return {
    ok: result.status === 0,
    text: (result.stdout + result.stderr).trim(),
  };
}

function run(command, args = {}) {
  const { ok, text } = hotrepl("run", command, JSON.stringify(args), "--json");
  if (!ok) throw new Error(`${command} failed: ${text}`);
  return JSON.parse(text).output;
}

function evaluate(code) {
  const { ok, text } = hotrepl("eval", code);
  if (!ok) throw new Error(`The game refused the code: ${text}`);
  return text.replace(/^"|"$/g, "").replaceAll("\\n", "\n");
}

function script(name, values = {}) {
  let code = readFileSync(join(import.meta.dirname, "smoke-mod", name), "utf8");
  for (const [key, value] of Object.entries(values))
    code = code.replaceAll(key, String(value));
  return evaluate(code);
}

async function until(what, limitSeconds, probe) {
  const end = Date.now() + limitSeconds * 1000;
  for (;;) {
    const found = probe();
    if (found) return found;
    if (Date.now() > end)
      throw new Error(`${what} took longer than ${limitSeconds} s`);
    await sleep(1000);
  }
}

const result = (name) =>
  evaluate(
    `return (string)System.AppDomain.CurrentDomain.GetData("smoke-mod.${name}") ?? "";`,
  );

async function checkStatus(when) {
  await until(
    "The monster tracker",
    30,
    () => run("pocketCompendium.status").tracker.ready,
  );
  const first = run("pocketCompendium.status");
  await sleep(2000);
  const status = run("pocketCompendium.status");
  const names = (list) =>
    list.map((entry) => entry.title ?? entry.name ?? entry).join(", ");
  const idle = status.features.filter(
    (feature) => !feature.running || feature.failed,
  );
  const stopped = status.frameParts.filter((part) => part.failed);
  const absent = status.anchors.filter((anchor) => anchor.found === false);
  check(
    `${when}: ${status.features.length} features run`,
    idle.length === 0,
    names(idle),
  );
  check(
    `${when}: every shared part runs`,
    stopped.length === 0,
    names(stopped),
  );
  check(
    `${when}: ${status.hooksApplied.length} hooks are in place`,
    status.hooksLost.length === 0,
    names(status.hooksLost),
  );
  check(
    `${when}: the game's interface has everything the mod looks for`,
    absent.length === 0,
    names(absent),
  );
  check(
    `${when}: the tracker follows ${status.tracker.monsterCount} monsters`,
    status.tracker.monsterCount > 0 &&
      status.tracker.version > first.tracker.version &&
      !status.tracker.failed,
  );
  check(
    `${when}: no error`,
    status.errorCount === 0,
    `${status.errorCount} errors in MelonLoader/Latest.log`,
  );
  return status;
}

const enter = () => run("world.enter", { character: options.character });

const scratch = await until("The start of the game", 300, () => {
  const { ok, text } = hotrepl(
    "run",
    "game.useScratchDatabase",
    "{}",
    "--json",
  );
  return ok && JSON.parse(text).output;
});
if (!scratch.isScratch)
  throw new Error("The game did not open the scratch database");

enter();
script("switch-on.csx");
try {
  await sleep(3000);
  script("open-windows.csx");
  await until("Opening the windows", 30, () => result("windows"));
  const before = await checkStatus("First world");
  console.log(`     Pocket Compendium ${before.version}`);

  evaluate(readFileSync(join(import.meta.dirname, PROFILER), "utf8"));
  const timed = script("time.csx");
  check("the profiler reaches every method", timed === "all timed", timed);
  script("fight.csx", { BOSS, SECONDS: seconds });
  await sleep(8000);
  evaluate("Prof.Recording = true; return 1;");
  // Nothing is evaluated meanwhile, because the game stands still while it compiles code.
  await sleep((seconds - 5) * 1000);
  const times = script("times.csx")
    .split("\n")
    .map((line) => line.split(" "));
  const fight = await until("The fight", 60, () => result("fight"));
  check(
    `Fights counts ${seconds} s against ${BOSS} like the game`,
    fight === "same",
    fight,
  );
  const frame = times.find(([name]) => name.endsWith("Mod.OnUpdate"));
  check(
    `the mod takes ${frame[1] / 1000} ms per frame, at most ${options.limit}`,
    frame[1] / 1000 <= Number(options.limit),
  );
  for (const [name, mean, p99] of times.slice(0, 8))
    console.log(`     ${name.padEnd(36)} ${mean.padStart(5)} us, p99 ${p99}`);

  // The game refuses to log out in combat.
  await until("The end of combat", 60, () =>
    evaluate(
      'return Il2Cpp.Player.localPlayer.remainingCombatStateTime > 0 ? "combat" : "free";',
    ).includes("free"),
  );
  evaluate("Il2Cpp.UISkillbar.singleton.Logout(); return 1;");
  // The dialog takes no answer in the frame that opened it.
  evaluate(
    "Il2Cpp.UIConfirmation.singleton.confirmButton.onClick.Invoke(); return 1;",
  );
  await until(
    "Leaving the world",
    60,
    () => !run("world.summary").localPlayerReady,
  );
  await sleep(3000);
  enter();
  await sleep(3000);
  const after = await checkStatus("After entering again");
  check(
    "the tracker noticed the new world",
    after.tracker.session > before.tracker.session,
  );
} finally {
  script("switch-back.csx");
  run("game.quit");
}
console.log(failures === 0 ? "The mod works." : `${failures} checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;
