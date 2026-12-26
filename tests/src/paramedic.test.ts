import { expect, test } from "vitest";
import { GameConfig, TeamMode } from "../../shared/gameConfig.ts";
import { InputMsg } from "../../shared/net/inputMsg.ts";
import { v2 } from "../../shared/utils/v2.ts";
import { createGame } from "./gameTestHelpers.ts";
import "./testHelpers.ts";

const reviveDur = GameConfig.player.reviveDuration + 0.1;

function setup() {
    const game = createGame(TeamMode.Squad, "test_faction");
    const team = game.playerBarn.addTeam(1);
    const paramedic = game.playerBarn.addTestPlayer({ team });
    paramedic.promoteToRole("paramedic");
    const patient = game.playerBarn.addTestPlayer({ team });
    patient.damage({
        amount: 999,
        damageType: GameConfig.DamageType.Airdrop,
        dir: v2.randomUnit(),
    });
    expect(patient.downed).toBeTruthy();
    return { game, paramedic, patient };
}

function press(player: { handleInput(msg: InputMsg): void }, input: number) {
    const msg = new InputMsg();
    msg.addInput(input);
    player.handleInput(msg);
}

test("Paramedic loadout", () => {
    const { paramedic } = setup();
    expect(paramedic.role).toBe("paramedic");
    expect(paramedic.hasPerk("trauma_care")).toBeTruthy();
    expect(paramedic.hasPerk("windwalk")).toBeTruthy();
    expect(paramedic.weapons[GameConfig.WeaponSlot.Primary].type).toBe("");
    expect(paramedic.weapons[GameConfig.WeaponSlot.Secondary].type).toBe("p30l_paramedic");
    expect(paramedic.helmet).toBe("helmet04_paramedic");
});

test("Paramedic carries, protects and puts down a downed teammate", () => {
    const { game, paramedic, patient } = setup();

    press(paramedic, GameConfig.Input.Carry);
    expect(paramedic.carryTargets).toEqual([patient]);
    expect(patient.carriedBy).toBeSamePlayer(paramedic);

    // carried players only take bleed-out (and gas) damage
    const hp = patient.health;
    patient.damage({
        amount: 50,
        damageType: GameConfig.DamageType.Player,
        source: paramedic,
        dir: v2.randomUnit(),
    });
    expect(patient.health).toBe(hp);

    // walk at full speed and the patient comes along
    const start = v2.copy(paramedic.pos);
    const move = new InputMsg();
    move.moveRight = true;
    paramedic.handleInput(move);
    game.step(0.5);
    expect(paramedic.pos.x).toBeGreaterThan(start.x + 1);
    expect(v2.distance(patient.pos, paramedic.pos)).toBeLessThan(0.001);

    // the patient can't do anything while carried
    press(patient, GameConfig.Input.Cancel);
    expect(patient.carriedBy).toBeSamePlayer(paramedic);

    // put down exactly where the paramedic stands
    press(paramedic, GameConfig.Input.Carry);
    expect(paramedic.carryTargets).toHaveLength(0);
    expect(patient.carriedBy).toBeUndefined();
    expect(v2.distance(patient.pos, paramedic.pos)).toBeLessThan(0.001);
});

test("Can't carry a teammate who is being revived", () => {
    const { game, paramedic, patient } = setup();
    const reviver = game.playerBarn.addTestPlayer({ team: paramedic.team! });

    press(reviver, GameConfig.Input.Revive);
    expect(reviver.playerBeingRevived).toBeSamePlayer(patient);

    press(paramedic, GameConfig.Input.Carry);
    expect(paramedic.carryTargets).toHaveLength(0);
});

test("Trauma Care revive gives 50 health and 25 adrenaline", () => {
    const { game, paramedic, patient } = setup();

    press(paramedic, GameConfig.Input.Revive);
    expect(paramedic.playerBeingRevived).toBeSamePlayer(patient);
    game.step(reviveDur);

    expect(patient.downed).toBeFalsy();
    // 50 on revive, plus a tick of adrenaline regen
    expect(patient.health).toBeGreaterThanOrEqual(50);
    expect(patient.health).toBeLessThan(52);
    expect(patient.boost).toBeGreaterThanOrEqual(20);
});

test("Paramedic going down drops the patient", () => {
    const { game, paramedic, patient } = setup();
    // a second teammate so the paramedic is knocked, not killed
    game.playerBarn.addTestPlayer({ team: paramedic.team! });

    press(paramedic, GameConfig.Input.Carry);
    expect(patient.carriedBy).toBeSamePlayer(paramedic);

    paramedic.damage({
        amount: 999,
        damageType: GameConfig.DamageType.Airdrop,
        dir: v2.randomUnit(),
    });
    game.step(0.1);
    expect(patient.carriedBy).toBeUndefined();
    expect(paramedic.carryTargets).toHaveLength(0);
});

function knockDown(player: { damage: (p: any) => void; downed: boolean }) {
    player.damage({
        amount: 999,
        damageType: GameConfig.DamageType.Airdrop,
        dir: v2.randomUnit(),
    });
    expect(player.downed).toBeTruthy();
}

test("Paramedic can carry two patients, but not three", () => {
    const { game, paramedic, patient } = setup();
    const second = game.playerBarn.addTestPlayer({ team: paramedic.team! });
    const third = game.playerBarn.addTestPlayer({ team: paramedic.team! });
    // keeps the team alive so the downs don't turn into kills
    game.playerBarn.addTestPlayer({ team: paramedic.team! });
    knockDown(second);
    knockDown(third);

    press(paramedic, GameConfig.Input.Carry);
    press(paramedic, GameConfig.Input.Carry);
    expect(paramedic.carryTargets).toHaveLength(2);
    expect(paramedic.carryTargets[0].carrySlot).toBe(0);
    expect(paramedic.carryTargets[1].carrySlot).toBe(1);
    const left = [patient, second, third].find((p) => !p.carriedBy)!;
    expect(left).toBeDefined();

    // arms full: the next press puts both down instead of grabbing the third
    press(paramedic, GameConfig.Input.Carry);
    expect(paramedic.carryTargets).toHaveLength(0);
    expect(patient.carriedBy).toBeUndefined();
    expect(second.carriedBy).toBeUndefined();
    expect(third.carriedBy).toBeUndefined();
});

test("Paramedic can revive a patient while carrying them", () => {
    const { game, paramedic, patient } = setup();
    const second = game.playerBarn.addTestPlayer({ team: paramedic.team! });
    game.playerBarn.addTestPlayer({ team: paramedic.team! });
    knockDown(second);

    press(paramedic, GameConfig.Input.Carry);
    press(paramedic, GameConfig.Input.Carry);
    expect(paramedic.carryTargets).toHaveLength(2);

    press(paramedic, GameConfig.Input.Revive);
    const revived = paramedic.playerBeingRevived!;
    expect(paramedic.carryTargets).toContain(revived);

    game.step(reviveDur);
    expect(revived.downed).toBeFalsy();
    expect(revived.health).toBeGreaterThanOrEqual(50);
    // they get set down on their feet, the other patient stays in the paramedic's arms
    expect(revived.carriedBy).toBeUndefined();
    expect(paramedic.carryTargets).toHaveLength(1);
    expect(paramedic.carryTargets[0].carrySlot).toBe(0);
});

test("Others can't revive a patient someone else is carrying", () => {
    const { game, paramedic } = setup();
    const other = game.playerBarn.addTestPlayer({ team: paramedic.team! });

    press(paramedic, GameConfig.Input.Carry);
    press(other, GameConfig.Input.Revive);
    expect(other.playerBeingRevived).toBeUndefined();
});

function scheduleParamedic(game: ReturnType<typeof createGame>) {
    game.playerBarn.scheduledRoles.push({ role: "paramedic", time: 0 });
    game.playerBarn.update(0.1);
}

test("Paramedic promotion: one per team, drawn at random from opted-in people and bots", () => {
    let personPicked = 0;
    const runs = 200;
    for (let run = 0; run < runs; run++) {
        const game = createGame(TeamMode.Squad, "test_faction");
        const team = game.playerBarn.teams[0];
        const person = game.playerBarn.addTestPlayer({ team });
        person.paramedicRole = true;
        const notOptedIn = game.playerBarn.addTestPlayer({ team });
        const bots = [0, 1, 2].map(() => {
            const b = game.playerBarn.addTestPlayer({ team });
            b.bot = true;
            return b;
        });

        scheduleParamedic(game);

        expect(notOptedIn.role).toBe("");
        const medics = [person, ...bots].filter((p) => p.role === "paramedic");
        expect(medics).toHaveLength(1);
        if (person.role === "paramedic") personPicked++;
    }
    // 1 in 4 (the person and 3 bots): not always the person, not never
    expect(personPicked).toBeGreaterThan(runs * 0.1);
    expect(personPicked).toBeLessThan(runs * 0.45);
}, 20_000);

test("Paramedic promotion: nobody who didn't opt in, even with no bots", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const team = game.playerBarn.teams[0];
    const a = game.playerBarn.addTestPlayer({ team });
    const b = game.playerBarn.addTestPlayer({ team });
    b.paramedicRole = true;
    scheduleParamedic(game);
    expect(a.role).toBe("");
    expect(b.role).toBe("paramedic");
});

test("Paramedic promotion: no paramedic at all, not even a bot, when nobody ticked the box", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const team = game.playerBarn.teams[0];
    const person = game.playerBarn.addTestPlayer({ team });
    const bots = [0, 1, 2].map(() => {
        const b = game.playerBarn.addTestPlayer({ team });
        b.bot = true;
        return b;
    });
    scheduleParamedic(game);
    expect([person, ...bots].filter((p) => p.role === "paramedic")).toHaveLength(0);
});

test("Paramedic promotion: someone on another team ticking the box puts the bots in the draw", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const [red, blue] = game.playerBarn.teams;
    const person = game.playerBarn.addTestPlayer({ team: blue });
    person.paramedicRole = true;
    const bots = [0, 1, 2].map(() => {
        const b = game.playerBarn.addTestPlayer({ team: red });
        b.bot = true;
        return b;
    });
    scheduleParamedic(game);
    expect(bots.filter((p) => p.role === "paramedic")).toHaveLength(1);
});

test("Paramedic promotion: two bots per team in big bot matches", () => {
    const game = createGame(TeamMode.Squad, "test_faction");
    const team = game.playerBarn.teams[0];
    // (someone in the match ticked the box: see the test above)
    game.playerBarn.addTestPlayer({ team: game.playerBarn.teams[1] }).paramedicRole = true;
    const bots = [0, 1, 2, 3].map(() => {
        const b = game.playerBarn.addTestPlayer({ team });
        b.bot = true;
        return b;
    });

    const config = GameConfig.player as { doubleOptInRoleBots: number };
    const threshold = config.doubleOptInRoleBots;
    config.doubleOptInRoleBots = bots.length;
    try {
        scheduleParamedic(game);
    } finally {
        config.doubleOptInRoleBots = threshold;
    }
    expect(bots.filter((b) => b.role === "paramedic")).toHaveLength(2);
});
