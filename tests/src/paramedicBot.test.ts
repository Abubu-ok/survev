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
    paramedic.promoteToRole("paramedic");
    patient.damage({ amount: 999, damageType: GameConfig.DamageType.Airdrop, dir: v2.create(1, 0) });
    expect(patient.downed).toBeTruthy();

    const dt = 1 / 30;
    let carried = false;
    let maxEnemyDist = 0;
    for (let t = 0; t < 30 && patient.downed && !patient.dead; t += dt) {
        // keep the enemy where it is, in plain view
        place(enemy, cx + 22, cy);
        bots.update(dt);
        game.update(dt);
        if (patient.carriedBy === paramedic) {
            carried = true;
            maxEnemyDist = Math.max(maxEnemyDist, v2.distance(paramedic.pos, enemy.pos));
        }
    }

    expect(carried).toBeTruthy();
    // got them out of the line of fire rather than reviving next to the enemy
    expect(maxEnemyDist).toBeGreaterThan(30);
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
