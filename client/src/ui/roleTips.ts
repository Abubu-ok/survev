/**
 * One-line "what do I do now" tips shown when the local player is promoted to a role (see UiManager.showRoleTip).
 * `{carry}` is replaced by the player's Carry key. Roles without a tip show none.
 */
export const ROLE_TIPS: Record<string, string> = {
    leader:
        "Leadership builds up your adrenaline. Your side follows you: lead the push, but don't die first. Your flare gun fires by itself after 15 seconds.",
    captain: "The Commander is down: you lead now. Your adrenaline never drops below half.",
    lieutenant: "High-capacity magazines. Hold the front line, and you become Captain if the Commander falls.",
    marksman: "Your bullets hit players with perks harder. Stay back and pick off enemy roles.",
    recon: "You move faster with weapons out. Scout ahead and call out what you see.",
    grenadier: "Explosions barely hurt you and you carry extra grenades. Throw MIRVs at groups and cover.",
    medic: "Your healing items and revives heal everyone near you, and you can revive yourself. Stay behind your side.",
    bugler: "Play your bugle to speed up nearby allies. If you die, allies near you get bloodlust.",
    flag_man:
        "Swing your flag to make nearby allies attack faster and give them adrenaline, and slow nearby enemies' weapon switches. Keep it out to run faster. If you die, it's planted and keeps boosting allies around it.",
    paramedic:
        "Press {carry} next to a downed teammate to pick them up (up to two). Carry them out of the fight, then revive: they get up with 50 health.",
    sergeant: "You hold out better at low health: under 30 health you take a quarter of the damage. Anchor the line.",
    last_man: "Last two standing on your side: full health, adrenaline and extra perks. Make it count.",
    lone_nukr:
        "You're the bombs of your side's last two: your pack refills with explosives every 10 seconds, so never stop throwing. Hunt the enemy's Lone Survivr first, and stay out of open gunfights.",
    last_man_hyperpowered:
        "Last two standing, hyperpowered: endless ammo, harder-hitting rounds and kills that heal you. Go hunting.",
};
