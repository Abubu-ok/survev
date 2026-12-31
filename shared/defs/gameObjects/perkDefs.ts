import type { InventoryItem } from "../../gameConfig.ts";
import type { BaseLootDef } from "./itemTypes.ts";

export const PerkProperties = {
    leadership: {
        // adrenaline gained per second (instead of the normal slow drain). Used to be a fixed 100 floor, which
        // with Indomitable Spirit (damage soaked up by adrenaline) made a buffed commander unkillable
        boostRegen: 4,
        scale: 0.25,
    },
    assume_leadership: {
        minBoost: 50,
        scale: 0.15,
    },
    steelskin: {
        scale: 0.4,
        damageReduction: 0.45,
        // against a Lone Nukr's explosions and shrapnel. Set from bot fights: at the full 0.45 the Nukr lost most
        // 1v1s against a Lone Survivr, at 0 it won nearly all of them
        nukrBlastReduction: 0.3,
    },
    flak_jacket: {
        scale: 0.1,
        damageReduction: 0.1,
        explosionDamageReduction: 0.9,
        bonuses: {
            frag: 3,
            mirv: 2,
        } as Partial<Record<InventoryItem, number>>,
    },
    amped_explosives: {
        throwableRangeMult: 1.75,
        throwableSpeedMult: 2,
        shrapnelCountMult: 2,
        shrapnelDamageMult: 1.5,
        shrapnelSpeedMult: 1.4,
    },
    small_arms: {
        scale: -0.25,
        gunEquipSpeed: 1,
    },
    splinter: {
        mainDamageMult: 0.6,
        splitsDamageMult: 0.5,
    },
    ap_rounds: {
        armorPenetration: 0.8,
        obstacleMult: 1.5,
    },
    trick_size: {
        scale: 0.25,
    },
    final_bugle: {
        bonusDamageMult: 1.08,
        scaleOnDeath: 0.2,
        effectRange: 60,
        hasteDuration: 5,
    },
    // Flag Man: a swing of the flag speeds up the attacks of everyone on the team nearby (melee swings and gun fire)
    // and tops up their adrenaline. Enemies within reach are slower to switch weapons for a while
    rally: {
        attackSpeedMult: 1.25,
        duration: 8,
        cooldown: 14,
        effectRange: 35,
        boost: 20,
        enemySwitchDelayMult: 1.5,
        enemySwitchDelayDuration: 5,
    },
    // (Flag Man's Hold the Line: the planted flag's circle and strength are on its obstacle, flag_planted_*)
    chambered: {
        damageMult: 1.25,
    },
    martyrdom: {
        projectileCount: 16,
        projectileMaxVel: 8,
        projectileDamage: 80,
        fuseTimer: 2,
        miniProjectileCount: 8, //per grenade count
        miniFuseTimer: 1,
        miniProjectileDamage: 50,
    },
    targeting: {
        damageMult: 1.25,
    },
    broken_arrow: {
        bonusAirstrikes: 2,
    },
    fabricate: {
        refillInterval: 10, // means refill every x seconds
        giveInterval: 0.08, // interval between each grenade being given until the backpack is full
        // Odds to get each type of explosive
        weights: {
            frag: 60,
            mirv: 35,
            strobe: 5,
        } as const,
    },
    windwalk: {
        maxTriggerDistance: 5, // max distance at which a bullet can trigger windwalk
        hasteDuration: 3,
    },
    gotw: {
        scale: 0.2,
        healthRegen: 1, // per second
    },
    overgrowth: {
        damageMult: 1.25,
        healthRegen: 1, // per second
        waterSpeedBoost: 2,
    },
    takedown: {
        hpReward: 25,
        boostReward: 25,
        hasteDuration: 3,
    },
    lifeline: {
        decayMult: 0.75, // Adrenaline decay multiplier
        conversionRate: 2, // How much adrenaline used per health
    },
    field_medic: {
        speedBoost: 1,
    },
    // paramedic: teammates they revive get back up in better shape
    trauma_care: {
        reviveHealth: 50,
        reviveBoost: 25,
    },
    combat_stims: {
        bonusDamageMult: 1.15,
        healPercent: 0.06,
        effectDuration: 5,
    },
    tree_climbing: {
        waterSpeedBoost: 2,
    },
    scavenger: {
        lootTableConf: {
            tier: "tier_world",
            min: 1,
            max: 1,
            props: {},
        },
    },
    scavenger_adv: {
        lootTableConf: {
            tier: "tier_scavenger_adv",
            min: 1,
            max: 1,
            props: {},
        },
    },
    pirate: {
        minCount: 3,
        maxCount: 4,
        tier: "tier_pirate",
        rareChance: 0.12,
        rareTier: "tier_pirate_rare",
    },
    hematic_rounds: {
        damageMultThreshold1: 1.10,
        damageMultThreshold2: 1.30,
        damageMultThreshold3: 1.50,
        damageMultThreshold4: 1.75,
        fallbackMult: 1.00,
        thres1high: 80,
        thres1low: 60,
        thres2high: 60,
        thres2low: 30,
        thres3high: 30,
        thres3low: 10,
        thres4high: 10,
        thres4low: 1,
    },
    bonus_9mm: {
        spreadMul: 1.1,
        speedMult: 1.2,
        distanceMult: 1.2,
    },
    bonus_45: {
        empoweredChance: 0.166,
        empoweredDamageMult: 1.25,
        empoweredSpeedMult: 1.2,
    },
    bonus_22: {
        empoweredChance: 0.166,
        empoweredDamageMult: 1.25,
        empoweredSpeedMult: 1.2,
    },
    rare_potato: {
        quality: 1,
    },
    underpressure: {
        reloadTimeMult: 0.8,
        // at this health or below, reloads are faster still
        lowHealth: 50,
        lowHealthReloadTimeMult: 0.6,
    },
    high_velocity: {
        speedMult: 1.4,
        distanceMult: 1.3,
    },
    trick_chatty: {
        minInterval: 5,
        maxInterval: 15,
    },
    trick_drain: {
        bleedTickRateMult: 3,
    },
    bonus_assault: {
        speedMult: 1.1,
        // bonusDamageMult: 1.08
        // TODO: weaponManager rewrite, damageMult is sourced from ammoBonusDamageMult rn
    },
    // map of ammo type to perk that boosts that ammo
    ammoBonuses: {
        "9mm": ["treat_9mm", "bonus_9mm"],
        "762mm": ["treat_762"],
        "556mm": ["treat_556"],
        "12gauge": ["treat_12g"],
        "45acp": ["bonus_45"],
        "22": ["bonus_22"],
    } as Record<string, string[]>,
    ammoBonusDamageMult: 1.12,
    // Classless perk list (effectively all class perks in Cobalt, minus martyrdom)
    classless: {
        perkPool: [
            "combat_stims",
            "field_medic",
            "steelskin",
            "endless_ammo",
            "chambered",
            "takedown",
            "small_arms",
            "tree_climbing",
            "amped_explosives",
            "flak_jacket",
            "firepower",
            "bonus_assault",
        ],
    },
    leadskin: {
        scale: 0.4,
        damageReduction: 0.55,
        explosionDamageReduction: 0.50,
    },
    hyperpowered: {
        bulletSpeedMult: 1.1,
        obstacleMult: 1.5,
        reloadTimeMult: 0.80
    },
    ricochet: {
        obstacleMult: 0.65, //damage done to obsacles by all bullets
        obstacleRicochetMultiplier: 2.00, //damage done to obstacles by ricocheting bullets
        ricochetMultiplier: 1.25, //damage done to players by ricocheting bullets
        ricochetMultiplierApplyAbove: 1, //the amount of ricochets to trigger multiplier
        ricochetMultiplierApplyBelow: 2, //the amount of ricochets to stop increasing multiplier
    },
    defender: {
        damageReductionMult: 0.25,
        damageReductionThreshold: 30,
    },
    // piercing_rounds: {
    //     piercingDepth: 3,
    //     piercingDamageDegradation: 0.15,
    //     finalDamageMultiplier: 0.20,
    // },
    bloodlust: {
        hpReward: 30,
        hpRewardOnDown: 10,
        boostReward: 25,
        boostRewardOnDown: 10,
        hasteDuration: 5,
        hasteDuarationOnDown: 1.5,
    },
};

export interface PerkDef extends BaseLootDef {
    type: "perk";
    emoteOnPickup?: string;
}

export const PerkDefs: Record<string, PerkDef> = {
    leadership: {
        name: "Leadership",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-leadership.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    assume_leadership: {
        name: "Assume Leadership",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-assume-leadership.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    firepower: {
        name: "Firepower",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-firepower.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    underpressure: {
        name: "Under Pressure",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-under-pressure.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    gotw: {
        name: "Gift of the Wild",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-gotw.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    overgrowth: {
        name: "Overgrowth",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-overgrowth.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    windwalk: {
        name: "Windwalk",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-windwalk.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    windwalk_spring: {
        name: "Windwalk",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-windwalk.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    rare_potato: {
        name: "Rare Potato",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-rare-potato.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    aoe_heal: {
        name: "Mass Medicate",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-aoe-heal.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    endless_ammo: {
        name: "Endless Ammo",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-endless-ammo.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    steelskin: {
        name: "Steelskin",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-steelskin.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    ap_rounds: {
        name: "AP Rounds",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-ap-rounds.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    splinter: {
        name: "Splinter Rounds",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-splinter.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    small_arms: {
        name: "Small Arms",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-small-arms.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    takedown: {
        name: "Takedown",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-takedown.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    lifeline: {
        name: "Indomitable",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-lifeline.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    field_medic: {
        name: "Combat Medic",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-field-medic.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    trauma_care: {
        name: "Trauma Care",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-trauma-care.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    combat_stims: {
        name: "Combat Stimulants",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-combat-stims.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    tree_climbing: {
        name: "Tree Climbing",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-tree-climbing.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    scavenger: {
        name: "Scavenger",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-scavenger.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    scavenger_adv: {
        name: "Master Scavenger",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-scavenger_adv.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    pirate: {
        name: "Pirate's Bounty",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-pirate.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    // comes with the iP1 smart pistol, see GunDef.smartLock
    rfid_watch: {
        name: "RFID Watch",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-rfid-watch.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    hunted: {
        name: "The Hunted",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-hunted.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    chambered: {
        name: "One in the Chamber",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-chambered.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    martyrdom: {
        name: "Martyrdom",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-martyrdom.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    targeting: {
        name: "Targeting",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-targeting.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    bonus_45: {
        name: ".45 in the Chamber",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-bonus-45.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    bonus_22: {
        name: ".22 Overpressure",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-bonus-22.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    broken_arrow: {
        name: "Broken Arrow",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-broken-arrow.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    fabricate: {
        name: "Fabricate",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-fabricate.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    self_revive: {
        name: "Revivify",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-self-revive.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    bonus_9mm: {
        name: "9mm Overpressure",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-bonus-9mm.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    flak_jacket: {
        name: "Flak Jacket",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-flak-jacket.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    amped_explosives: {
        name: "Hyperfragmentation",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-amped-explosives.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    explosive: {
        name: "Explosive Rounds",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-explosive.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    bonus_assault: {
        name: "Hollow-Points",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-bonus-assault.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    inspiration: {
        name: "Inspiration",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-inspiration.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: { pickup: "perk_pickup_01" },
    },
    final_bugle: {
        name: "Last Breath",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-final-bugle.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: { pickup: "perk_pickup_01" },
    },
    rally: {
        name: "Rally",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-rally.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: { pickup: "perk_pickup_01" },
    },
    planted_flag: {
        name: "Hold the Line",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-planted-flag.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: { pickup: "perk_pickup_01" },
    },
    high_velocity: {
        name: "High-Velocity Rounds",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-high-velocity.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: { pickup: "perk_pickup_01" },
    },

    // Halloween Perks
    halloween_mystery: {
        name: "Trick or Treat?",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-halloween-mystery.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    trick_nothing: {
        name: "One With Nothing",
        type: "perk",
        emoteOnPickup: "emote_trick_nothing",
        lootImg: {
            sprite: "loot-perk-trick-nothing.img",
            tint: 0xffffff,
            border: "loot-circle-outer-04.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    trick_size: {
        name: "Feedership",
        type: "perk",
        emoteOnPickup: "emote_trick_size",
        lootImg: {
            sprite: "loot-perk-trick-size.img",
            tint: 0xffffff,
            border: "loot-circle-outer-04.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    trick_m9: {
        name: "Dev Troll Special",
        type: "perk",
        emoteOnPickup: "emote_trick_m9",
        lootImg: {
            sprite: "loot-perk-trick-m9.img",
            tint: 0xffffff,
            border: "loot-circle-outer-04.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    trick_chatty: {
        name: "Gabby Ghost",
        type: "perk",
        emoteOnPickup: "emote_trick_chatty",
        lootImg: {
            sprite: "loot-perk-trick-chatty.img",
            tint: 0xffffff,
            border: "loot-circle-outer-04.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    trick_drain: {
        name: "That Sucks",
        type: "perk",
        emoteOnPickup: "emote_trick_drain",
        lootImg: {
            sprite: "loot-perk-trick-drain.img",
            tint: 0xffffff,
            border: "loot-circle-outer-04.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    treat_9mm: {
        name: "Candy Corn",
        type: "perk",
        emoteOnPickup: "emote_treat_9mm",
        lootImg: {
            sprite: "loot-perk-treat-9mm.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    treat_12g: {
        name: "Red Jelly Beans",
        type: "perk",
        emoteOnPickup: "emote_treat_12g",
        lootImg: {
            sprite: "loot-perk-treat-12g.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    treat_556: {
        name: "Sour Apple Belt",
        type: "perk",
        emoteOnPickup: "emote_treat_556",
        lootImg: {
            sprite: "loot-perk-treat-556.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    treat_762: {
        name: "Blueberry Taffy",
        type: "perk",
        emoteOnPickup: "emote_treat_762",
        lootImg: {
            sprite: "loot-perk-treat-762.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    treat_super: {
        name: "Full Size OKAMI Bar",
        type: "perk",
        emoteOnPickup: "emote_treat_super",
        lootImg: {
            sprite: "loot-perk-treat-super.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },

    // Cosmetic Perks
    turkey_shoot: {
        name: "Perky Shoot",
        type: "perk",
        emoteOnPickup: "emote_turkeyanimal",
        lootImg: {
            sprite: "loot-perk-turkey_shoot.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    hyperpowered: {
        name: "Hyperpowered",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-hyperpowered.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    ricochet: {
        name: "Ricochet",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-ricochet.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    defender: {
        name: "Defender",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-defender.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    // piercing_rounds: {
    //     name: "Piercing Rounds",
    //     type: "perk",
    //     lootImg: {
    //         sprite: "loot-perk-ricochet.img",
    //         tint: 0xffffff,
    //         border: "loot-circle-outer-03.img",
    //         borderTint: 0xffffff,
    //         scale: 0.275,
    //     },
    //     sound: {
    //         pickup: "perk_pickup_01",
    //     },
    // },
    leadskin: {
        name: "Leadskin",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-steelskin.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    bloodlust: {
        name: "Bloodlust",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-bloodlust.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
    hematic_rounds: {
        name: "Hematic Rounds",
        type: "perk",
        lootImg: {
            sprite: "loot-perk-hotw.img",
            tint: 0xffffff,
            border: "loot-circle-outer-03.img",
            borderTint: 0xffffff,
            scale: 0.275,
        },
        sound: {
            pickup: "perk_pickup_01",
        },
    },
};
