import { expect, test } from "vitest";
import { GameObjectDefs } from "../../shared/defs/register.ts";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

/** How long the player's next reload takes, starting with `ammo` rounds in the gun. */
function reloadTime(player: any, gun: string, ammo: number, health: number) {
    player.cancelAction();
    player.health = health;
    player.weaponManager.setWeapon(0, gun, ammo);
    player.weaponManager.setCurWeapIndex(0);
    player.invManager.set(GameObjectDefs.typeToDef(gun, "gun").ammo, 90);
    player.weaponManager.tryReload();
    return player.action.duration;
}

test("Under Pressure: reloads 20% faster, 40% at half health or less", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const player = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[0] });
    const ak = GameObjectDefs.typeToDef("ak47", "gun").reloadTime;
    expect(reloadTime(player, "ak47", 1, 100)).toBeCloseTo(ak);

    player.promoteToRole("lieutenant");
    expect(reloadTime(player, "ak47", 1, 100)).toBeCloseTo(ak * 0.8);
    expect(reloadTime(player, "ak47", 1, 51)).toBeCloseTo(ak * 0.8);
    expect(reloadTime(player, "ak47", 1, 50)).toBeCloseTo(ak * 0.6);

    // the full reload of an empty round-by-round gun too
    const mosin = GameObjectDefs.typeToDef("mosin", "gun").reloadTimeAlt!;
    expect(reloadTime(player, "mosin", 0, 100)).toBeCloseTo(mosin * 0.8);
    expect(player.actionType).toBe(GameConfig.Action.ReloadAlt);
});

test("Lieutenants have Under Pressure with and without Buffed Roles, and keep one when they become Captain", () => {
    for (const buffed of [false, true]) {
        const game = createGame(TeamMode.Squad, "test_faction");
        const player = game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[0] });
        player.buffedRoles = buffed;
        const count = () => player.perks.filter((p) => p.type === "underpressure").length;
        player.promoteToRole("lieutenant");
        expect(count()).toBe(1);
        player.promoteToRole("captain");
        expect(player.role).toBe("captain");
        expect(count()).toBe(1);
    }
});
