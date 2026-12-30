import { expect, test } from "vitest";
import { OfflineBotManager } from "../../client/src/offline/offlineBots.ts";
import type { Player } from "../../server/src/game/objects/player.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

function place(player: Player, x: number, y: number) {
    v2.set(player.pos, v2.create(x, y));
    player.game.grid.updateObject(player);
    player.setDirty();
}

test("Paramedic bot carries a downed teammate away from the enemy, then revives them", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Medic", 8, { teamId: 1 });
    bots.addBot("Patient", 8, { teamId: 1 });
    bots.addBot("Backup", 8, { teamId: 1 });
    for (const b of bots.bots) b.player.bot = true;
    const [paramedic, patient, backup] = bots.bots.map((b) => b.player);
    expect(paramedic.teamId).toBe(1);

    // an unarmed enemy in plain view, who never moves or shoots
    const enemy = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[1] });
    enemy.weaponManager.setWeapon(GameConfig.WeaponSlot.Secondary, "", 0);

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(paramedic, cx, cy);
    place(patient, cx + 2, cy);
    place(backup, cx - 30, cy + 30);
    place(enemy, cx + 22, cy);
    // nothing between the paramedic and the enemy (a bot only sees as far as its scope, so the backup can't spot
    // the enemy for it from over there, and a random tree in the way would hide it)
    for (const o of game.map.obstacles) {
        if (!o.dead && Math.abs(o.pos.x - (cx + 8)) < 18 && Math.abs(o.pos.y - cy) < 12) {
            o.kill({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });
        }
    }
    paramedic.promoteToRole("paramedic");
    patient.damage({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });
    expect(patient.downed).toBeTruthy();

    const dt = 1 / 30;
    let carried = false;
    let maxEnemyDist = 0;
    for (let t = 0; t < 30 && patient.downed && !patient.dead; t += dt) {
        // keep the enemy where it is, in plain view (and standing: a bot shooting it dead ends the danger)
        place(enemy, cx + 22, cy);
        enemy.health = 100;
        bots.update(dt);
        game.update(dt);
        if (patient.carriedBy === paramedic) {
            carried = true;
            maxEnemyDist = Math.max(maxEnemyDist, v2.distance(paramedic.pos, enemy.pos));
        }
    }

    expect(carried).toBeTruthy();
    // got them out of the line of fire rather than reviving next to the enemy: well away, or behind cover
    const hidden = !(bots.bots[0] as unknown as { hasLineOfSight(pos: typeof enemy.pos): boolean })
        .hasLineOfSight(enemy.pos);
    expect(maxEnemyDist > 30 || hidden).toBeTruthy();
    expect(patient.dead).toBeFalsy();
    expect(patient.downed).toBeFalsy();
});

test("Paramedic bot just revives a downed teammate when nobody is around", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Medic", 8, { teamId: 1 });
    bots.addBot("Patient", 8, { teamId: 1 });
    bots.addBot("Backup", 8, { teamId: 1 });
    for (const b of bots.bots) b.player.bot = true;
    const [paramedic, patient, backup] = bots.bots.map((b) => b.player);

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(paramedic, cx, cy);
    place(patient, cx + 2, cy);
    place(backup, cx - 30, cy + 30);
    paramedic.promoteToRole("paramedic");
    patient.damage({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });

    const dt = 1 / 30;
    let carried = false;
    for (let t = 0; t < 20 && patient.downed && !patient.dead; t += dt) {
        bots.update(dt);
        game.update(dt);
        if (patient.carriedBy) carried = true;
    }
    expect(carried).toBeFalsy();
    expect(patient.downed).toBeFalsy();
});

test("Paramedic bot runs a long way to a teammate downed under fire and carries them out", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Medic", 8, { teamId: 1 });
    bots.addBot("Patient", 8, { teamId: 1 });
    bots.addBot("Backup", 8, { teamId: 1 });
    for (const b of bots.bots) b.player.bot = true;
    const [paramedic, patient, backup] = bots.bots.map((b) => b.player);

    const enemy = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[1] });
    enemy.weaponManager.setWeapon(GameConfig.WeaponSlot.Secondary, "", 0);

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    // further than an ordinary bot goes for a revive
    place(paramedic, cx - 70, cy);
    place(patient, cx, cy);
    place(backup, cx - 75, cy + 6);
    place(enemy, cx + 16, cy);
    // a teammate far away, so the match can't end (and stop ticking) early
    const enemyMate = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[1] });
    place(enemyMate, cx + 150, cy + 150);
    paramedic.promoteToRole("paramedic");
    patient.damage({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });
    expect(patient.downed).toBeTruthy();

    const dt = 1 / 30;
    let carried = false;
    for (let t = 0; t < 40 && patient.downed && !patient.dead; t += dt) {
        // the enemy stays on them as they crawl (without this, crawling towards help sometimes got them out of danger
        // before the paramedic arrived, and it then rightly revived them where they lay: a flaky test). Once they're
        // carried it stays put, or the paramedic could never get them clear
        if (!patient.carriedBy) place(enemy, patient.pos.x + 16, patient.pos.y);
        // and can't be shot down: with the threat gone, the backup rightly revives them where they lie
        enemy.health = 100;
        bots.update(dt);
        game.update(dt);
        if (patient.carriedBy === paramedic) carried = true;
    }
    expect(carried).toBeTruthy();
    expect(patient.dead).toBeFalsy();
    expect(patient.downed).toBeFalsy();
});

test("A downed bot crawls towards whoever is coming to pick it up", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Medic", 8, { teamId: 1 });
    bots.addBot("Patient", 8, { teamId: 1 });
    bots.addBot("Other", 8, { teamId: 1 });
    for (const b of bots.bots) b.player.bot = true;
    const [paramedic, patient, other] = bots.bots.map((b) => b.player);

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(patient, cx, cy);
    // a squadmate close by on one side, the paramedic coming from the other
    place(other, cx + 10, cy);
    place(paramedic, cx - 40, cy);
    paramedic.promoteToRole("paramedic");
    patient.damage({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });
    bots.comms.revivers.set(patient, paramedic);
    const bot = bots.bots.find((b) => b.player === patient)!;
    expect(bot.crawl().x).toBeLessThan(0);
});

test("A paramedic bot goes further for a downed teammate than other bots, and first for one under fire", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const bots = new OfflineBotManager(game, 8);
    bots.addBot("Medic", 8, { teamId: 1 });
    bots.addBot("Plain", 8, { teamId: 1 });
    bots.addBot("Quiet", 8, { teamId: 1 });
    bots.addBot("Shot", 8, { teamId: 1 });
    for (const b of bots.bots) b.player.bot = true;
    const [medicBot, plainBot] = bots.bots;
    const [paramedic, plain, quiet, shot] = bots.bots.map((b) => b.player);

    const cx = game.map.width / 2;
    const cy = game.map.height / 2;
    place(paramedic, cx, cy);
    place(plain, cx, cy + 4);
    // 80 away: past an ordinary bot's reach
    place(quiet, cx + 80, cy);
    paramedic.promoteToRole("paramedic");
    quiet.damage({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });
    place(shot, cx + 2000, cy);

    plainBot.pickReviveTarget();
    expect(plainBot.reviveTarget).toBeUndefined();
    medicBot.pickReviveTarget();
    expect(medicBot.reviveTarget).toBe(quiet);

    // a second one, a bit further, with an enemy seen standing over them: that one first
    place(shot, cx + 80, cy + 26);
    shot.damage({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });
    const enemy = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[1] });
    place(enemy, cx + 90, cy + 30);
    bots.comms.revivers.clear();
    medicBot.reviveTarget = undefined;
    medicBot.target = enemy;
    medicBot.targetVisible = true;
    medicBot.pickReviveTarget();
    expect(medicBot.reviveTarget).toBe(shot);
});
