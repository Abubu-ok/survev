import { expect, test } from "vitest";
import { customPlacer, OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import { probAt } from "../../client/src/offline/probabilityBots.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const { WeaponSlot, Input } = GameConfig;

function place(player: Player, x: number, y: number) {
    player.pos = v2.create(x, y);
    player.layer = 0;
    player.game.grid.updateObject(player);
}

/** One bot of this level (a probability bot if asked) in the middle of the map. */
function oneBot(level: number, probability: boolean, teamMode = TeamMode.Solo, map: any = "test_normal") {
    const game = createGame(teamMode, map);
    const bots = new OfflineBotManager(game, level);
    bots.probability = probability;
    bots.addBot("Bot", level, { style: "balanced" });
    const bot = bots.bots[0] as any;
    const p: Player = bot.player;
    p.bot = true;
    place(p, game.map.width / 2, game.map.height / 2);
    return { game, bots, bot, p };
}

test("Savannah 25v25v25v25: a Lone Survivr who becomes the kill leader stays the Lone Survivr, and is The Hunted too", () => {
    const game = createGame(TeamMode.Squad, "faction_multi_savannah");
    expect(game.map.sniperMode).toBe(true);
    const a = game.playerBarn.addTestPlayer({});
    const b = game.playerBarn.addTestPlayer({});
    a.promoteToRole("last_man");
    a.promoteToKillLeader();
    expect(a.role).toBe("last_man");
    expect(a.huntedExtra).toBe(true);
    expect(a.hasPerk("hunted")).toBe(true);
    expect(a.mapIndicator).toBeDefined();
    // someone else takes over as kill leader: the Lone Survivr keeps their role, only the hunt's marker goes
    a.stopBeingHunted();
    expect(a.role).toBe("last_man");
    expect(a.hasPerk("hunted")).toBe(false);
    expect(a.huntedExtra).toBe(false);
    // The Hunted who then becomes the Lone Survivr stays hunted
    b.promoteToKillLeader();
    expect(b.role).toBe("the_hunted");
    b.promoteToRole("last_man");
    expect(b.role).toBe("last_man");
    expect(b.huntedExtra).toBe(true);
    expect(b.hasPerk("hunted")).toBe(true);
    // (everyone else still becomes The Hunted as before)
    const c = game.playerBarn.addTestPlayer({});
    c.becomeHunted();
    expect(c.role).toBe("the_hunted");
});

test("In potato modes bots only ever emote potatoes and tomatoes, and their teammates still know what they meant", () => {
    const { game, bots, bot, p } = oneBot(5, false, TeamMode.Squad, "potato");
    expect(game.map.potatoMode).toBe(true);
    const comms = bots.comms as any;
    for (let i = 0; i < 50; i++) {
        expect(["emote_potato", "emote_tomato"]).toContain(comms.botEmote("emote_happyface"));
    }
    // map pings stay pings
    expect(comms.botEmote("ping_danger")).toBe("ping_danger");
    // a feeling: a potato or a tomato
    bot.chatty = 1;
    bot.emoteAt = -Infinity;
    bot.express("hello", 10);
    expect(["emote_potato", "emote_tomato"]).toContain(game.playerBarn.emotes.at(-1)!.type);
    // asking the squad for meds: said as a vegetable, still heard as a call for a medic
    game.playerBarn.emotes.length = 0;
    expect(comms.ping(p, "emote_medical", p.pos, 0)).toBe(true);
    expect(["emote_potato", "emote_tomato"]).toContain(game.playerBarn.emotes.at(-1)!.type);
    comms.hearEmotes();
    expect(comms.wantsMedic.has(p)).toBe(true);

    // elsewhere: as they were
    const normal = oneBot(5, false, TeamMode.Squad);
    expect((normal.bots.comms as any).botEmote("emote_happyface")).toBe("emote_happyface");
});

test("Custom bots on Random in 25v25v25v25 go to a random side each, not round the smallest sides in turn", () => {
    const game = createGame(TeamMode.Squad, "faction_multi");
    const human = game.playerBarn.addTestPlayer({});
    const place = customPlacer(game, human, 100);
    const counts = new Map<number, number>();
    for (let i = 0; i < 400; i++) {
        const id = place(0)!.teamId!;
        counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    // every side, our own too, about a quarter of the time
    expect(counts.size).toBe(game.playerBarn.teams.length);
    for (const n of counts.values()) expect(n).toBeGreaterThan(60);
    // a side that's full (its share of the match) is skipped
    const full = game.playerBarn.teams.find((t) => t !== human.team)!;
    while (full.players.length < 25) game.playerBarn.addTestPlayer({ team: full });
    for (let i = 0; i < 100; i++) expect(place(0)!.teamId).not.toBe(full.id);
});

test("Probability bots that go in with melee keep at it instead of swapping back and forth (and never swinging)", () => {
    const { game, bot, p } = oneBot(5, true);
    p.weaponManager.setWeapon(WeaponSlot.Melee, "machete", 0);
    p.weaponManager.setWeapon(WeaponSlot.Primary, "mp5", 30);
    p.invManager.set("9mm", 120);
    const enemy = game.playerBarn.addTestPlayer({});
    const { x, y } = p.pos;
    place(enemy, x + 3, y);
    bot.target = enemy;
    bot.targetVisible = true;
    bot.retreating = false;
    const prob = bot.prob;
    prob.p = () => 1;
    prob.melee = undefined;
    expect(prob.wantsMelee()).toBe(true);
    // a step or two back out of swinging range: still going in (this used to swap back to the gun)
    prob.p = () => 0;
    place(enemy, x + 6, y);
    expect(prob.wantsMelee()).toBe(true);
    place(enemy, x + 6.8, y);
    expect(prob.wantsMelee()).toBe(true);
    // well away from us: back to the gun
    place(enemy, x + 8.5, y);
    expect(prob.wantsMelee()).toBe(false);
    // staying on the gun holds too, until they come somewhere closer
    prob.melee = undefined;
    place(enemy, x + 6, y);
    prob.p = () => 0;
    expect(prob.wantsMelee()).toBe(false);
    prob.p = () => 1;
    place(enemy, x + 8, y);
    expect(prob.wantsMelee()).toBe(false);
    place(enemy, x + 3, y);
    expect(prob.wantsMelee()).toBe(true);
});

test("Better probability bots reload an empty gun and shoot a knocked enemy instead of walking up with melee", () => {
    for (const rule of ["meleeEmptyWithMelee", "meleeEmptyFists", "finishWithFists", "adrenalineMelee"] as const) {
        expect(probAt(rule, 10)).toBeLessThan(probAt(rule, 5));
        expect(probAt(rule, 5)).toBeLessThan(probAt(rule, 1));
    }
    // (the spec's numbers are the level 4-5 ones)
    expect(probAt("meleeEmptyWithMelee", 4.5)).toBeCloseTo(0.5);
    expect(probAt("meleeEmptyWithMelee", 10)).toBeLessThan(0.25);
    // a knocked enemy with their friends about: no walking up to them with fists out
    const { game, bot, p } = oneBot(5, true);
    p.weaponManager.setWeapon(WeaponSlot.Primary, "mp5", 30);
    p.invManager.set("9mm", 120);
    const enemy = game.playerBarn.addTestPlayer({});
    const friend = game.playerBarn.addTestPlayer({});
    const { x, y } = p.pos;
    place(enemy, x + 5, y);
    place(friend, x + 15, y + 5);
    enemy.downed = true;
    bot.target = enemy;
    bot.targetVisible = true;
    bot.comms.report(p, friend);
    bot.prob.p = () => 1;
    bot.prob.melee = undefined;
    expect(bot.prob.wantsMelee()).toBe(false);
});

test("Bots don't start healing right after being hit, and put a heal away when hit, by anyone", () => {
    for (const probability of [false, true]) {
        const { bots, bot, p } = oneBot(10, probability);
        p.health = 50;
        p.invManager.set("bandage", 5);
        bot.target = undefined;
        // hit a moment ago by someone we can't see: no heal yet
        bot.hurtAt = bots.comms.time;
        bot.useItem = "";
        bot.pickHeal();
        expect(bot.useItem).toBe("");
        // quiet for a few seconds: heal
        bot.hurtAt = bots.comms.time - 5;
        bot.pickHeal();
        expect(bot.useItem).toBe("bandage");
        // halfway through a heal and hit (nobody in view): put it away
        p.useHealingItem("bandage");
        expect(p.actionType).toBe(GameConfig.Action.UseItem);
        bot.hurtAt = bots.comms.time;
        bot.inputs.length = 0;
        bot.pickHeal();
        expect(bot.inputs).toContain(Input.Cancel);
    }
    // a level 1 bot hardly waits at all (half a second)
    const low = oneBot(1, false);
    low.p.health = 5;
    low.p.invManager.set("bandage", 5);
    low.bot.target = undefined;
    low.bot.hurtAt = low.bots.comms.time - 1;
    low.bot.pickHeal();
    expect(low.bot.useItem).toBe("bandage");
});

test("Low probability bots push an enemy who's as low as they are, and back off from a healthy one more often", () => {
    const { game, bot, p } = oneBot(5, true);
    p.weaponManager.setWeapon(WeaponSlot.Primary, "mp5", 30);
    p.invManager.set("9mm", 120);
    const enemy = game.playerBarn.addTestPlayer({});
    place(enemy, p.pos.x + 15, p.pos.y);
    bot.target = enemy;
    bot.targetVisible = true;
    p.health = 25;
    enemy.health = 15;
    const prob = bot.prob;
    prob.roll = (rule: string) => rule === "pushLowEnemy" || rule === "retreatHeal";
    expect(prob.retreats(true, enemy)).toBe(false);
    // a healthy enemy: back off to heal
    const other = game.playerBarn.addTestPlayer({});
    place(other, p.pos.x + 15, p.pos.y);
    expect(prob.retreats(true, other)).toBe(true);
    // backing off to heal is likelier than before at every level, and likelier the better the bot
    expect(probAt("retreatHeal", 4.5)).toBeCloseTo(0.5);
    expect(probAt("retreatHeal", 10)).toBeGreaterThan(probAt("retreatHeal", 1));
    expect(probAt("pushLowEnemy", 10)).toBeGreaterThan(probAt("pushLowEnemy", 1));
});
