import { expect, test } from "vitest";
import { TeamMode } from "../../shared/gameConfig.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

// loot-to-loot pushing only checks around loot that's awake or just moved (see LootBarn.update)
test("Loot dropped on sleeping loot still gets pushed apart, and far loot isn't touched", () => {
    const game = createGame(TeamMode.Solo, "test_normal");
    const dt = 1 / 30;
    const spot = v2.create(game.map.width / 2, game.map.height / 2);
    const far = v2.add(spot, v2.create(40, 0));
    game.lootBarn.addLoot("bandage", spot, 0, 1, {});
    game.lootBarn.addLoot("bandage", far, 0, 1, {});
    for (let i = 0; i < 90; i++) game.update(dt);
    const [a, b] = game.lootBarn.loots.slice(-2);
    expect(a.awake).toBeFalsy();
    expect(b.awake).toBeFalsy();
    const farPos = v2.copy(b.pos);

    // a second item lands right on top of the sleeping first one
    game.lootBarn.addLoot("healthkit", v2.copy(a.pos), 0, 1, {});
    const c = game.lootBarn.loots.at(-1)!;
    for (let i = 0; i < 120; i++) game.update(dt);

    expect(v2.distance(a.pos, c.pos)).toBeGreaterThan((a.lootRad + c.lootRad) * 0.9);
    expect(v2.eq(b.pos, farPos)).toBeTruthy();
    expect(a.awake || c.awake).toBeFalsy();
});
