import * as PIXI from "pixi.js-legacy";
import type { ExplosionDef } from "../../../shared/defs/gameObjects/explosionsDefs.ts";
import type { HelmetDef } from "../../../shared/defs/gameObjects/gearDefs.ts";
import type { GunDef } from "../../../shared/defs/gameObjects/gunDefs.ts";
import type { MeleeDef } from "../../../shared/defs/gameObjects/meleeDefs.ts";
import type { OutfitDef } from "../../../shared/defs/gameObjects/outfitDefs.ts";
import type { ThrowableDef } from "../../../shared/defs/gameObjects/throwableDefs.ts";
import type { BuildingDef, FloorImage } from "../../../shared/defs/mapObjects/buildings/buildingDefs.ts";
import type { ObstacleDef } from "../../../shared/defs/mapObjects/obstacles/obstacleDefs.ts";
import type { StructureDef } from "../../../shared/defs/mapObjects/structureDefs.ts";
import { GameObjectDefs, MapObjectDefs } from "../../../shared/defs/register.ts";
import { FactionTeam, GameConfig } from "../../../shared/gameConfig.ts";
import {
    GAS_EVERY,
    type Highlight,
    type HighlightEntry,
    HighlightKind,
    type SummaryPlayer,
} from "../../../shared/net/net.ts";
import { type AABB, coldet, type Collider } from "../../../shared/utils/coldet.ts";
import { collider } from "../../../shared/utils/collider.ts";
import { mapHelpers } from "../../../shared/utils/mapHelpers.ts";
import { math } from "../../../shared/utils/math.ts";
import { util } from "../../../shared/utils/util.ts";
import { v2, type Vec2 } from "../../../shared/utils/v2.ts";
import { Animations, Bones, IdlePoses, Pose } from "../animData.ts";
import type { AudioManager } from "../audioManager.ts";
import { CreateJS } from "../lib/createJS.ts";
import type { Map } from "../map.ts";
import { ExplosionEffectDefs } from "../objects/explosion.ts";
import { getColorValue, getRangeValue, ParticleDefs } from "../objects/particles.ts";
import { Gun } from "../objects/player.ts";
import { SDK } from "../sdk/sdk.ts";
import soundDefs from "../soundDefs.ts";

/**
 * Plays the end-of-match best moment back the way the game looks: the real map (ground, buildings, trees, walls)
 * and players drawn with their outfits, helmets, backpacks and the weapon in hand, bullets flying, explosions,
 * things breaking, doors, bunkers, and a camera that follows the star (or anyone else in it). Time is set from
 * outside (see MatchSummaryUi), so it can be paused, scrubbed and slowed like a video.
 */

/** sprite pixels per world unit, as in the game */
const PPU = 16;
/** world units across the view, close (like the game at 1x) and wide */
export const VIEW_CLOSE = 95;
/** the size everything is laid out for (the picture itself is drawn with more pixels) */
const WIDTH = 960;
const HEIGHT = 540;
export const VIEW_WIDE = 170;

const tex = (name?: string) =>
    name && name !== "none" && PIXI.utils.TextureCache[name] ? PIXI.Texture.from(name) : PIXI.Texture.EMPTY;

function sprite(name?: string, anchor = 0.5) {
    const s = new PIXI.Sprite(tex(name));
    s.anchor.set(anchor, anchor);
    return s;
}

/** a type name's definition, or undefined if this build doesn't know it */
function defOf<T>(type: string | undefined): T | undefined {
    if (!type) return undefined;
    return (GameObjectDefs.typeToDefSafe(type) ?? MapObjectDefs.typeToDefSafe(type)) as T | undefined;
}

/** Where the bones are for an idle pose (bones it doesn't place stay at rest). */
function posesFor(name: string): Pose[] {
    const idle = IdlePoses[name] ?? IdlePoses.fists;
    const out: Pose[] = [];
    for (let b = 0; b < Object.keys(Bones).length / 2; b++) {
        const pose = new Pose();
        const src = idle[b as Bones];
        if (src) pose.copy(src);
        out.push(pose);
    }
    return out;
}

function idlePoseName(weapon: string, downed: boolean): string {
    if (downed) return "downed";
    const def = defOf<GunDef | MeleeDef | { type: string; anim?: { idlePose?: string } }>(weapon);
    if (!def) return "fists";
    if ("anim" in def && def.anim?.idlePose) return def.anim.idlePose;
    if (def.type === "gun") {
        const g = def as GunDef;
        if (g.pistol) return g.isDual ? "dualPistol" : "pistol";
        if (g.isBullpup) return "bullpup";
        if (g.isLauncher) return "launcher";
        if (g.isMinigun) return "minigun";
        return g.isDual ? "dualRifle" : "rifle";
    }
    if (def.type === "throwable") return "throwable";
    return "fists";
}

/**
 * The replay's own sound: plays the game's loaded sounds through a separate output (so it can be recorded into a
 * saved clip without the live match underneath), at the game's volume settings.
 */
class ReplayAudio {
    ctx = CreateJS.Sound.ctx;
    out: GainNode;
    recording?: MediaStreamAudioDestinationNode;
    /** slow motion plays sounds slower and deeper, like a film */
    rate = 1;

    constructor(readonly manager: AudioManager) {
        this.out = this.ctx.createGain();
        this.out.connect(this.ctx.destination);
    }

    get volume() {
        const engine = CreateJS.Sound;
        if (this.manager.mute || engine.muted) return 0;
        return this.manager.baseVolume * this.manager.getTypeVolume("sound") * engine.volume;
    }

    find(name: string) {
        for (const channel of ["otherPlayers", "activePlayer", "sfx", "hits", "ui"]) {
            const snd = CreateJS.Sound.sounds[name + channel];
            if (snd?.file.buffer) return snd;
        }
        return undefined;
    }

    play(name: string | undefined, volume: number, pan: number) {
        if (!name || name === "none" || volume < 0.02) return;
        const master = this.volume;
        const snd = this.find(name);
        if (!snd || master <= 0 || this.ctx.state !== "running") return;
        const src = this.ctx.createBufferSource();
        src.buffer = snd.file.buffer;
        src.playbackRate.value = this.rate;
        const gain = this.ctx.createGain();
        gain.gain.value = volume * snd.volume * master;
        const panner = this.ctx.createStereoPanner();
        panner.pan.value = math.clamp(pan, -1, 1);
        src.connect(gain).connect(panner).connect(this.out);
        src.start();
    }

    playGroup(group: string, volume: number, pan: number) {
        const sounds = soundDefs.Groups[group]?.sounds;
        if (sounds?.length) this.play(sounds[Math.floor(Math.random() * sounds.length)], volume, pan);
    }

    /** a stream of everything the replay plays, for a saved clip */
    capture(): MediaStream {
        this.recording ??= this.ctx.createMediaStreamDestination();
        this.out.connect(this.recording);
        return this.recording.stream;
    }

    stopCapture() {
        if (!this.recording || this.destroyed) return;
        this.out.disconnect(this.recording);
    }

    destroyed = false;
    destroy() {
        this.destroyed = true;
        this.out.disconnect();
    }
}

/** One player, put together like the game's: body, hands, feet, gear and the weapon in hand. */
class ReplayPlayer {
    root = new PIXI.Container();
    body = new PIXI.Container();
    bodySprite = sprite();
    backpack = sprite();
    helmet = sprite();
    handL = new PIXI.Container();
    handR = new PIXI.Container();
    handLSprite = sprite();
    handRSprite = sprite();
    footL = new PIXI.Container();
    footR = new PIXI.Container();
    footLSprite = sprite();
    footRSprite = sprite();
    gunL = new Gun();
    gunR = new Gun();
    melee = sprite();
    look = "";
    weapon = "";
    downed = false;
    poseName = "fists";
    /** the swing being played, and when it started (replay time) */
    swingAnim?: string;
    swingAt = -Infinity;
    recoilAt = -Infinity;
    hurtAt = -Infinity;
    lastHealth = 100;
    bodyTint = 0xffffff;

    constructor() {
        this.footL.addChild(this.footLSprite);
        this.footR.addChild(this.footRSprite);
        this.handL.addChild(this.gunL.container, this.handLSprite);
        this.handR.addChild(this.gunR.container, this.melee, this.handRSprite);
        this.body.addChild(
            this.footL,
            this.footR,
            this.backpack,
            this.bodySprite,
            this.handL,
            this.handR,
            this.helmet,
        );
        this.root.addChild(this.body);
        this.root.scale.set(1 / PPU, 1 / PPU);
    }

    /** Dress them: only redone when something about how they look changed. */
    setLook(outfit: string, weapon: string, helmet: string, bag: number, downed: boolean, teamId: number, map?: Map) {
        const key = `${outfit}|${weapon}|${helmet}|${bag}|${downed}|${teamId}`;
        if (key === this.look) return;
        this.look = key;
        this.weapon = weapon;
        this.downed = downed;
        this.poseName = idlePoseName(weapon, downed);

        const outfitDef = defOf<OutfitDef>(outfit) ?? defOf<OutfitDef>("outfitBase")!;
        const img = outfitDef.skinImg;
        const ghillie = outfitDef.ghillie && map ? map.getMapDef().biome.colors.playerGhillie : undefined;
        this.bodySprite.texture = tex(img.baseSprite);
        this.bodyTint = ghillie ?? img.baseTint;
        this.bodySprite.tint = this.bodyTint;
        this.bodySprite.scale.set(0.25, 0.25);
        const hands = typeof img.handSprite === "string"
            ? { left: img.handSprite, right: img.handSprite }
            : img.handSprite;
        for (const [s, name] of [[this.handLSprite, hands.left], [this.handRSprite, hands.right]] as const) {
            s.texture = tex(name);
            s.tint = ghillie ?? img.handTint;
            s.scale.set(0.175, 0.175);
        }
        for (const s of [this.footLSprite, this.footRSprite]) {
            s.texture = tex(img.footSprite);
            s.tint = ghillie ?? img.footTint;
            s.scale.set(0.45, 0.45);
            s.rotation = Math.PI * 0.5;
        }
        this.footL.visible = this.footR.visible = downed;

        const helmetDef = defOf<HelmetDef>(helmet);
        this.helmet.visible = !!helmetDef && !outfitDef.ghillie;
        if (helmetDef) {
            const skin = helmetDef.skinImg;
            this.helmet.texture = tex(skin.baseSprite);
            this.helmet.position.set((downed ? 1 : -1) * 3.33, 0);
            this.helmet.scale.set(skin.spriteScale ?? 0.15, skin.spriteScale ?? 0.15);
            const tints: Record<number, number | undefined> = {
                [FactionTeam.Red]: skin.baseTintRed,
                [FactionTeam.Blue]: skin.baseTintBlue,
                [FactionTeam.Green]: skin.baseTintGreen,
                [FactionTeam.Orange]: skin.baseTintOrange,
            };
            this.helmet.tint = (map?.getMapDef().gameMode.factionMode ? tints[teamId] : undefined) ?? skin.baseTint;
        }

        this.backpack.visible = bag > 0 && !downed && !outfitDef.ghillie;
        if (this.backpack.visible) {
            const offsets = [10.25, 11.5, 12.75];
            const scale = (0.4 + bag * 0.03) * 0.5;
            this.backpack.texture = tex(img.backpackSprite);
            this.backpack.tint = img.backpackTint;
            this.backpack.position.set(-offsets[Math.min(bag - 1, 2)], 0);
            this.backpack.scale.set(scale, scale);
        }

        // the weapon in hand, and which hand goes over which (as the game stacks them)
        const def = defOf<GunDef | MeleeDef>(weapon);
        this.gunL.setVisible(false);
        this.gunR.setVisible(false);
        this.melee.visible = false;
        let leftOnTop = false;
        this.handR.removeChildren();
        let handRParts: PIXI.DisplayObject[] = [this.gunR.container, this.melee, this.handRSprite];
        if (def?.type === "gun" && !downed) {
            this.gunR.setType(weapon, 1);
            this.gunR.setVisible(true);
            if (def.isDual) {
                this.gunL.setType(weapon, 1);
                this.gunL.setVisible(true);
            }
            leftOnTop = !(this.gunR.magTop || def.worldImg.handsBelow);
            if (def.worldImg.handsBelow) handRParts = [this.melee, this.handRSprite, this.gunR.container];
        } else if (def?.type === "melee" && weapon !== "fists" && def.worldImg && !downed) {
            const w = def.worldImg;
            this.melee.texture = tex(w.sprite);
            this.melee.tint = w.tint;
            this.melee.scale.set(w.scale.x, w.scale.y);
            this.melee.visible = true;
            leftOnTop = !!w.leftHandOntop;
            handRParts = w.renderOnHand
                ? [this.gunR.container, this.handRSprite, this.melee]
                : [this.gunR.container, this.melee, this.handRSprite];
        }
        this.handR.addChild(...handRParts);
        this.body.removeChild(this.handL, this.handR);
        const order = leftOnTop ? [this.handR, this.handL] : [this.handL, this.handR];
        // hands go under everything when down; otherwise just over the body
        const at = downed ? 0 : this.body.getChildIndex(this.bodySprite) + 1;
        this.body.addChildAt(order[1], at);
        this.body.addChildAt(order[0], at);
    }

    /** Hands where the pose (and any swing or recoil going on) puts them at replay time `t`. */
    pose(t: number) {
        const bones = posesFor(this.poseName);
        const anim = this.swingAnim ? Animations[this.swingAnim] : undefined;
        if (anim?.keyframes.length && !this.downed) {
            const at = t - this.swingAt;
            const frames = anim.keyframes;
            const last = frames[frames.length - 1];
            if (at >= 0 && at <= last.time) {
                let i = 0;
                while (i < frames.length - 1 && frames[i + 1].time < at) i++;
                const a = frames[i];
                const b = frames[Math.min(i + 1, frames.length - 1)];
                const span = b.time - a.time;
                let k = span > 0 ? math.clamp((at - a.time) / span, 0, 1) : 1;
                if (b.easing) k = b.easing(k);
                for (let bone = 0; bone < bones.length; bone++) {
                    const pa = a.bones[bone as Bones];
                    const pb = b.bones[bone as Bones];
                    if (pa && pb) bones[bone] = Pose.lerp(k, pa, pb);
                }
            }
        }
        const place = (c: PIXI.Container, p: Pose) => {
            c.position.set(p.pos.x, p.pos.y);
            c.pivot.set(-p.pivot.x, -p.pivot.y);
            c.rotation = p.rot;
        };
        place(this.handL, bones[Bones.HandL]);
        place(this.handR, bones[Bones.HandR]);
        place(this.footL, bones[Bones.FootL]);
        place(this.footR, bones[Bones.FootR]);

        const def = defOf<GunDef | MeleeDef>(this.weapon);
        if (def?.type === "gun" && !this.downed) {
            const off = def.worldImg.leftHandOffset;
            if (off) this.handL.position.set(this.handL.x + off.x, this.handL.y + off.y);
            // kick back for a moment after each shot
            const since = t - this.recoilAt;
            const recoil = since >= 0 && since < 0.12 ? (def.worldImg.recoil ?? 1) * (1 - since / 0.12) : 0;
            this.handR.x -= recoil * 1.125;
            if (def.isDual) this.handL.x -= recoil * 1.125;
        }
        if (def?.type === "melee" && def.worldImg && this.melee.visible) {
            const bone = bones[Bones.MeleeR];
            const w = def.worldImg;
            const p = v2.add(bone.pos, w.pos);
            this.melee.pivot.set(-p.x, -p.y);
            this.melee.rotation = w.rot + bone.rot;
            this.melee.position.set(-bone.pivot.x, -bone.pivot.y);
        }
        // a red flash when hit
        const hurt = t - this.hurtAt;
        this.bodySprite.tint = hurt >= 0 && hurt < 0.15 ? 0xff6060 : this.bodyTint;
    }
}

interface SceneSprite {
    sprite: PIXI.Sprite;
    layer: number;
    /** trees and roofs: drawn over players on stairs too */
    tall: boolean;
    /** obstacles: when it breaks, and what's left after */
    deadAt?: number;
    residue?: PIXI.Texture;
    alive?: PIXI.Texture;
    aliveAlpha?: number;
    scale?: { x: number; y: number };
    /** how much smaller what's left is */
    deadScale?: number;
    /** doors: where it is from each time on (the first: from the start), and how long it takes to get there */
    moves?: Array<{ t: number; x: number; y: number; rot: number }>;
    doorTime?: number;
}

/** A flying bit of something (splinters, blood): where it starts and how it goes, so any moment can be drawn. */
interface Bit {
    t: number;
    life: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    drag: number;
    rot: number;
    spin: number;
    texture: PIXI.Texture;
    tint: number;
    scale0: number;
    scale1: number;
    alpha: number;
    layer: number;
}

/** A number that pops off someone who got hurt. */
interface Hit {
    t: number;
    idx: number;
    amount: number;
    x: number;
    y: number;
    layer: number;
    kill: boolean;
}

interface Ceiling {
    sprites: PIXI.Sprite[];
    regions: AABB[];
    alpha: number;
    layer: number;
    /** a whole-match replay: when it came down */
    deadAt?: number;
}

/** A camera that goes where it's flown (whole-match replays): where it looks, how wide, and which level. */
export interface FreeCam {
    x: number;
    y: number;
    /** world units across the view */
    width: number;
    /** 0 above ground, 1 below */
    layer: number;
}

/** how long a damage number stays, and a kill callout */
const HIT_TIME = 0.9;
const CALLOUT_TIME = 1.7;

const KILL_STREAKS = ["", "", "DOUBLE KILL", "TRIPLE KILL", "QUAD KILL", "PENTA KILL"];

export class ReplayView {
    renderer: PIXI.IRenderer;
    stage = new PIXI.Container();
    world = new PIXI.Container();
    hud = new PIXI.Container();
    /**
     * The game's drawing order (see Renderer): above ground, below ground (with the dark of a bunker between the
     * two), things on stairs (cut off where the ground hides the level below), and what goes over everything
     */
    groups = [0, 1, 2, 3].map(() => {
        const c = new PIXI.Container();
        c.sortableChildren = true;
        return c;
    });
    dark = new PIXI.Graphics();
    stairMask = new PIXI.Graphics();
    /** the level we're looking at (0-3), and how far the one below ground and its dark are faded in */
    viewLayer = -1;
    belowAlpha = 0;
    darkAlpha = 0;
    /** where each bunker's lower level is, and whether it's really under the ground (bridges aren't) */
    lower: Array<{ col: Collider; underground: boolean }> = [];
    players: ReplayPlayer[] = [];
    names: PIXI.Text[] = [];
    scene: SceneSprite[] = [];
    ceilings: Ceiling[] = [];
    tracers: PIXI.Container[] = [];
    blasts = new PIXI.Graphics();
    skulls: PIXI.Sprite[] = [];
    feed = new PIXI.Text("", { fontFamily: "Arial", fontSize: 15, fontWeight: "bold", fill: 0xffffff, align: "right" });
    rec = new PIXI.Container();
    recDot = new PIXI.Graphics();
    starHud = new PIXI.Container();
    starHealth = new PIXI.Graphics();
    callout = new PIXI.Container();
    calloutBig = new PIXI.Text("", {
        fontFamily: "Arial",
        fontSize: 30,
        fontWeight: "900",
        fill: 0xffffff,
        stroke: 0x000000,
        strokeThickness: 5,
        letterSpacing: 2,
    });
    calloutSmall = new PIXI.Text("", {
        fontFamily: "Arial",
        fontSize: 17,
        fontWeight: "bold",
        fill: 0xffffff,
        stroke: 0x000000,
        strokeThickness: 4,
    });
    /** damage numbers (worked out from how everyone's health went) */
    hits: Hit[] = [];
    hitTexts: PIXI.Text[] = [];
    /** splinters and blood */
    bits: Bit[] = [];
    bitSprites: PIXI.Sprite[] = [];
    gas = new PIXI.Graphics();
    gasKey = "";
    starText = new PIXI.Text("", { fontFamily: "Arial", fontSize: 15, fontWeight: "bold", fill: 0xffffff });
    /** health bars over whoever just got hurt */
    bars = new PIXI.Graphics();
    /** grenades in the air and smoke (pooled sprites) */
    grenades: PIXI.Sprite[] = [];
    smokes: PIXI.Sprite[] = [];
    audio?: ReplayAudio;
    soundOn = true;
    cam?: Vec2;
    /** watching someone else now: the camera goes straight there */
    cut = false;
    lastT = 0;
    viewWidth = VIEW_CLOSE;
    /** follow someone, or watch the whole area */
    follow = true;
    starIdx: number;
    /** who the camera follows (index into h.ids) */
    watching: number;
    teams: number[];
    tracerTints: Record<string, { regular: number }>;
    bulletStart: Vec2[];
    bulletDir: Vec2[];
    /** the longest any bullet flew (to skip to the ones in the air: they're in the order they were fired) */
    bulletMaxDur = 0;
    /** the size the picture is laid out for */
    W = WIDTH;
    H = HEIGHT;
    /** fly the camera anywhere instead of following someone (whole-match replays) */
    freeCam?: FreeCam;
    /** everyone's name over their head, not just who's watched */
    allNames = false;

    constructor(
        readonly canvas: HTMLCanvasElement,
        readonly h: Highlight,
        readonly byId: globalThis.Map<number, SummaryPlayer>,
        readonly map: Map | undefined,
        readonly localId: number,
        readonly teamColor: (p: SummaryPlayer) => string,
        audioManager?: AudioManager,
        size?: { width: number; height: number },
    ) {
        if (size) {
            this.W = size.width;
            this.H = size.height;
        }
        this.renderer = PIXI.autoDetectRenderer({
            view: canvas,
            width: this.W,
            height: this.H,
            // drawn sharper than its layout size, for full screen and saved clips
            resolution: 4 / 3,
            antialias: true,
            backgroundColor: 0x000000,
            // so the canvas can be recorded into a video file
            preserveDrawingBuffer: true,
        });
        try {
            if (audioManager) this.audio = new ReplayAudio(audioManager);
        } catch {
            this.audio = undefined;
        }
        this.stage.addChild(this.world, this.hud);
        this.world.addChild(this.groups[0], this.dark, this.groups[1], this.groups[2], this.groups[3]);
        this.starIdx = h.ids.indexOf(h.starId);
        this.watching = this.starIdx;
        this.teams = h.ids.map((id) => byId.get(id)?.teamId ?? 0);
        this.tracerTints = util.mergeDeep({}, GameConfig.tracerColors, map?.getMapDef().biome.tracerColors ?? {});
        h.bullets.sort((a, b) => a.t - b.t);
        for (const b of h.bullets) this.bulletMaxDur = Math.max(this.bulletMaxDur, b.dur);
        this.bulletStart = h.bullets.map((b) => v2.create(b.x0, b.y0));
        this.bulletDir = h.bullets.map((b) => v2.normalizeSafe(v2.create(b.x1 - b.x0, b.y1 - b.y0), v2.create(1, 0)));
        this.buildScene();
        this.buildPlayers();
        this.buildEffects();
        this.buildHud();
        this.warmUp();
    }

    /** Draws every level there is to see once, so going down some stairs doesn't stutter while it loads. */
    warmUp() {
        const levels = new Set([this.h.layer]);
        for (const f of this.h.frames) for (const e of f) if (e.idx === this.starIdx) levels.add(e.layer);
        for (const level of [...levels].reverse()) {
            this.setViewLayer(level);
            this.groups[1].visible = level > 0;
            this.dark.visible = level === 1;
            this.renderer.render(this.stage);
        }
    }

    /** Lays the picture out for a new size (the canvas is drawn at that many pixels, times the resolution). */
    resize(width: number, height: number) {
        this.W = Math.max(Math.round(width), 160);
        this.H = Math.max(Math.round(height), 90);
        this.renderer.resize(this.W, this.H);
        this.layoutHud();
    }

    destroy() {
        this.audio?.destroy();
        // the textures are the game's: leave them alone
        this.stage.destroy({ children: true, texture: false, baseTexture: false });
        this.renderer.destroy(false);
    }

    /** world position -> where it goes inside `world` (y is up in the game, down on screen) */
    static at(x: number, y: number) {
        return new PIXI.Point(x, -y);
    }

    buildScene() {
        const h = this.h;
        const map = this.map;
        const valueAdjust = map?.getMapDef().biome.valueAdjust ?? 1;
        const adjust = (tint: number) => (valueAdjust < 1 ? util.adjustValue(tint, valueAdjust) : tint);

        // the ground: the game's own terrain (grass, beach, rivers, grid)
        const ground = new PIXI.Graphics();
        if (map) {
            // (canvas mode draws the grass too; the game leaves it to the background colour)
            map.renderTerrain(ground, 2 / PPU, true, false);
            ground.scale.set(1, -1);
        } else {
            ground.beginFill(0x1d1d1d);
            ground.drawRect(-2000, -4000, 6000, 6000);
            ground.endFill();
        }
        ground.zIndex = -1e9;
        this.groups[0].addChild(ground);
        this.dark.beginFill(map?.getMapDef().biome.colors.underground ?? 0x1b0d03);
        this.dark.drawRect(-2000, -4000, 6000, 6000);
        this.dark.endFill();

        // bunkers and bridges: their lower levels, and where the ground hides those
        this.stairMask.beginFill(0xffffff);
        this.stairMask.drawRect(-2000, -4000, 6000, 6000);
        for (const st of h.structures) {
            const def = defOf<StructureDef>(h.strings[st.type]);
            if (def?.type !== "structure") continue;
            const pos = v2.create(st.x, st.y);
            const rot = math.oriToRad(st.ori);
            for (const m of def.mask) {
                const box = collider.transform(m, pos, rot, 1) as AABB;
                this.stairMask.beginHole();
                this.stairMask.drawRect(box.min.x, -box.max.y, box.max.x - box.min.x, box.max.y - box.min.y);
                this.stairMask.endHole();
            }
            const low = def.layers[1];
            if (!low) continue;
            const inherit = low.inheritOri === undefined || low.inheritOri;
            this.lower.push({
                col: collider.transform(
                    mapHelpers.getBoundingCollider(low.type),
                    v2.add(pos, low.pos),
                    math.oriToRad(inherit ? st.ori + low.ori : low.ori),
                    1,
                ),
                underground: low.underground ?? true,
            });
        }
        this.stairMask.endFill();

        // buildings: floors under everything, roofs over everything (see updateCeilings)
        for (const b of h.buildings) {
            const def = defOf<BuildingDef>(h.strings[b.type]);
            if (def?.type !== "building") continue;
            const rot = math.oriToRad(b.ori);
            const pos = v2.create(b.x, b.y);
            const zIdx = def.zIdx ?? 0;
            const add = (img: FloorImage, z: number) => {
                const s = sprite(img.sprite);
                const p = v2.add(pos, v2.rotate(img.pos ?? v2.create(0, 0), rot));
                s.position.copyFrom(ReplayView.at(p.x, p.y));
                const scale = (img.scale ?? 1) / PPU;
                s.scale.set(scale * (img.mirrorX ? -1 : 1), scale * (img.mirrorY ? -1 : 1));
                s.rotation = -rot + math.oriToRad(img.rot ?? 0);
                s.tint = adjust(img.tint ?? 0xffffff);
                s.alpha = img.alpha ?? 1;
                s.zIndex = z;
                return s;
            };
            for (const img of def.floor.imgs) {
                this.scene.push({ sprite: add(img, zIdx * 1000), layer: b.layer, tall: false });
            }
            if (b.ceilingDead) continue;
            const ceiling: Ceiling = { sprites: [], regions: [], alpha: 1, layer: b.layer, deadAt: b.ceilingDeadAt };
            for (const img of def.ceiling.imgs) {
                const s = add(img, (750 - zIdx) * 1000 + 999);
                ceiling.sprites.push(s);
                this.scene.push({ sprite: s, layer: b.layer, tall: true });
            }
            for (const r of def.ceiling.zoomRegions) {
                if (r.zoomIn) ceiling.regions.push(collider.transform(r.zoomIn, pos, rot, 1) as AABB);
            }
            this.ceilings.push(ceiling);
        }

        // obstacles: trees, rocks, walls, crates, doors... as they were when it started
        const doorMoves = new globalThis.Map<number, typeof h.doors>();
        for (const d of h.doors) {
            const list = doorMoves.get(d.obstacle);
            if (list) list.push(d);
            else doorMoves.set(d.obstacle, [d]);
        }
        for (const [i, o] of h.obstacles.entries()) {
            const def = defOf<ObstacleDef>(h.strings[o.type]);
            if (def?.type !== "obstacle" || !def.img) continue;
            const img = def.img;
            const s = sprite(img.sprite);
            const anchor = def.door?.spriteAnchor;
            if (anchor) s.anchor.set(anchor.x, anchor.y);
            s.position.copyFrom(ReplayView.at(o.x, o.y));
            const scale = (o.scale * (img.scale ?? 1)) / PPU;
            s.scale.set(scale * (img.mirrorX ? -1 : 1), scale * (img.mirrorY ? -1 : 1));
            // (the game turns these by object id, which the replay doesn't have: by position, so it's steady)
            const imgRot = img.randomRotation ? math.deg2rad(Math.floor(o.x * 7 + o.y * 13) % 360) : 0;
            s.rotation = -math.oriToRad(o.ori) + imgRot;
            s.tint = adjust(img.tint ?? 0xffffff);
            s.alpha = img.alpha ?? 1;
            s.zIndex = (img.zIdx ?? 0) * 1000 + 1;
            const item: SceneSprite = {
                sprite: s,
                layer: o.layer,
                tall: (img.zIdx ?? 0) >= 50,
                deadAt: o.deadAt,
                alive: s.texture,
                aliveAlpha: s.alpha,
                residue: tex(img.residue),
                scale: { x: s.scale.x, y: s.scale.y },
                // (already broken at the start: it comes at that size)
                deadScale: o.deadAt > 0 ? def.scale.destroy : 1,
            };
            const moves = doorMoves.get(i);
            if (moves) {
                item.moves = [{ t: -Infinity, x: o.x, y: o.y, rot: s.rotation }];
                for (const d of moves) {
                    // (turning the short way round)
                    const prev = item.moves[item.moves.length - 1].rot;
                    const rot = prev + math.angleDiff(prev, -math.oriToRad(d.ori));
                    item.moves.push({ t: d.t, x: d.x, y: d.y, rot });
                }
                // (the game turns doors by half a circle a second, times their speed)
                item.doorTime = 0.5 / Math.max(def.door?.openSpeed ?? 7, 0.1);
            }
            this.scene.push(item);
        }

        this.gas.zIndex = 1e9;
        this.blasts.zIndex = 900 * 1000;
        this.groups[3].addChild(this.gas, this.blasts);
    }

    /** red outside the safe zone, as it was at replay time `t` */
    drawGas(t: number) {
        const list = this.h.gas;
        const f = math.clamp(t / (this.h.frameDt * GAS_EVERY), 0, list.length - 1);
        const a = list[Math.floor(f)];
        const b = list[Math.min(Math.floor(f) + 1, list.length - 1)];
        const x = math.lerp(f % 1, a.x, b.x);
        const y = math.lerp(f % 1, a.y, b.y);
        const rad = math.lerp(f % 1, a.rad, b.rad);
        const key = `${x.toFixed(2)}|${y.toFixed(2)}|${rad.toFixed(2)}`;
        if (key === this.gasKey) return;
        this.gasKey = key;
        const g = this.gas;
        g.clear();
        g.beginFill(0xff0000, 0.6);
        g.drawRect(-2000, -4000, 6000, 6000);
        if (rad > 0.1) {
            g.beginHole();
            g.drawCircle(x, -y, rad);
            g.endHole();
        }
        g.endFill();
    }

    put(sprite: PIXI.DisplayObject, group: PIXI.Container) {
        if (sprite.parent !== group) group.addChild(sprite);
    }

    /** Looks at another level: what's tall there goes over the stairs, and the ground is cut open or not. */
    setViewLayer(layer: number) {
        if (layer === this.viewLayer) return;
        this.viewLayer = layer;
        for (const s of this.scene) {
            this.put(s.sprite, s.tall && s.layer === layer ? this.groups[3] : this.groups[s.layer & 3]);
        }
        const stairs = this.groups[2];
        if (layer === 0) {
            stairs.addChild(this.stairMask);
            stairs.mask = this.stairMask;
        } else {
            stairs.mask = null;
            stairs.removeChild(this.stairMask);
        }
    }

    /** something on `layer` can be seen from the level being watched */
    sees(layer: number) {
        return !!util.sameLayer(layer, this.viewLayer);
    }

    /** below ground for real (dark all around), rather than under a bridge */
    isUnderground(pos: Vec2) {
        if (this.viewLayer !== 1) return false;
        return this.lower.find((l) => collider.intersectCircle(l.col, pos, 1))?.underground ?? true;
    }

    /** Everything that flies off things: worked out once, so going back and forth shows the same again. */
    buildEffects() {
        const h = this.h;
        const burst = (type: string, n: number, t: number, at: Vec2, speed: [number, number], layer: number) => {
            const def = ParticleDefs[type];
            if (!def) return;
            for (let i = 0; i < n; i++) {
                const vel = v2.randomUnit(util.random(speed[0], speed[1]));
                const scale0 = getRangeValue(def.scale.start);
                const life = getRangeValue(def.life);
                this.bits.push({
                    t,
                    life,
                    x: at.x,
                    y: at.y,
                    vx: vel.x,
                    vy: vel.y,
                    drag: Math.max(getRangeValue(def.drag), 0.01),
                    rot: Math.random() * Math.PI * 2,
                    spin: getRangeValue(def.rotVel) * (Math.random() < 0.5 ? -1 : 1),
                    texture: tex(util.randomItem(def.image)),
                    tint: getColorValue(def.color ?? 0xffffff),
                    scale0,
                    scale1: def.scale.exp !== undefined
                        ? Math.max(scale0 + def.scale.exp * life, 0)
                        : getRangeValue(def.scale.end ?? scale0),
                    alpha: def.alpha.start,
                    layer,
                });
            }
        };
        for (const o of h.obstacles) {
            if (!Number.isFinite(o.deadAt) || o.deadAt <= 0) continue;
            const def = defOf<ObstacleDef>(h.strings[o.type]);
            if (def?.type !== "obstacle") continue;
            const kinds = Array.isArray(def.explodeParticle) ? def.explodeParticle : [def.explodeParticle];
            for (let i = 0; i < 8; i++) burst(util.randomItem(kinds), 1, o.deadAt, o, [5, 15], o.layer);
        }

        // who got hurt when, from how their health went
        const last: Array<HighlightEntry | undefined> = [];
        for (let f = 0; f < h.frames.length; f++) {
            const t = f * h.frameDt;
            for (const ev of h.events) {
                const was = last[ev.victim];
                if (ev.frame !== f || !was) continue;
                last[ev.victim] = undefined;
                // (nobody did it: the gas, or bleeding out)
                if (ev.weapon < 0) continue;
                const { x, y, layer } = ev;
                this.hits.push({ t, idx: ev.victim, amount: was.health, x, y, layer, kill: true });
            }
            for (const e of h.frames[f]) {
                const was = last[e.idx];
                last[e.idx] = e;
                if (!was) continue;
                // knocked down: their health starts over
                const amount = e.downed && !was.downed ? was.health : was.health - e.health;
                // (small steps are the gas or bleeding out)
                if (amount < (was.downed ? 6 : 3)) continue;
                this.hits.push({ t, idx: e.idx, amount, x: e.x, y: e.y, layer: e.layer, kill: false });
            }
        }
        if (SDK.disableBloodParticles()) return;
        for (const hit of this.hits) {
            const n = hit.kill ? 5 : Math.min(1 + Math.floor(hit.amount / 15), 4);
            burst("bloodSplat", n, hit.t, hit, [1, 5], hit.layer);
        }
    }

    buildPlayers() {
        const h = this.h;
        for (let i = 0; i < h.ids.length; i++) {
            const p = new ReplayPlayer();
            p.root.zIndex = 18 * 1000 + 500 + i;
            p.root.visible = false;
            this.groups[0].addChild(p.root);
            this.players.push(p);
            const info = this.byId.get(h.ids[i]);
            const star = i === this.starIdx;
            // how you died: whoever got you, in red
            const killer = h.kind === HighlightKind.Death
                && h.events.some((e) => e.victim === this.starIdx && e.killer === i);
            const name = new PIXI.Text(info?.name ?? "", {
                fontFamily: "Arial",
                fontSize: star ? 15 : 13,
                fontWeight: "bold",
                fill: star
                    ? 0xffd400
                    : killer
                    ? 0xff5a4a
                    : h.ids[i] === this.localId
                    ? 0x9fe39f
                    : info
                    ? this.teamColor(info)
                    : 0xffffff,
                stroke: 0x000000,
                strokeThickness: 3,
            });
            name.anchor.set(0.5, 1);
            name.visible = false;
            this.hud.addChild(name);
            this.names.push(name);
        }
        // where people fell (only after they did)
        for (const ev of h.events) {
            const s = sprite("skull.img");
            s.scale.set(0.4 / PPU, 0.4 / PPU);
            s.tint = 0x5a5a5a;
            s.position.copyFrom(ReplayView.at(ev.x, ev.y));
            s.zIndex = 17 * 1000;
            s.visible = false;
            this.groups[ev.layer & 3].addChild(s);
            this.skulls.push(s);
        }
    }

    buildHud() {
        // "● REPLAY" in the corner, like a recording
        const label = new PIXI.Text("REPLAY", {
            fontFamily: "Arial",
            fontSize: 16,
            fontWeight: "bold",
            fill: 0xffffff,
            stroke: 0x000000,
            strokeThickness: 3,
        });
        label.position.set(26, 0);
        this.recDot.beginFill(0xe53935).drawCircle(10, 10, 7).endFill();
        this.rec.addChild(this.recDot, label);
        this.rec.position.set(12, 12);
        this.hud.addChild(this.rec);

        this.feed.anchor.set(1, 0);
        (this.feed.style as PIXI.TextStyle).stroke = 0x000000;
        (this.feed.style as PIXI.TextStyle).strokeThickness = 3;
        this.hud.addChild(this.feed);

        this.starText.anchor.set(0.5, 1);
        (this.starText.style as PIXI.TextStyle).stroke = 0x000000;
        (this.starText.style as PIXI.TextStyle).strokeThickness = 3;
        this.starHud.addChild(this.starHealth, this.starText);
        this.hud.addChild(this.starHud);
        this.hud.addChildAt(this.bars, 0);

        this.calloutBig.anchor.set(0.5, 0.5);
        this.calloutSmall.anchor.set(0.5, 0);
        this.calloutSmall.position.set(0, 20);
        this.callout.addChild(this.calloutBig, this.calloutSmall);
        this.callout.visible = false;
        this.hud.addChild(this.callout);
        this.layoutHud();
    }

    layoutHud() {
        this.feed.position.set(this.W - 12, 12);
        this.callout.position.set(this.W / 2, 74);
    }

    nameOf(idx: number) {
        return idx >= 0 ? this.byId.get(this.h.ids[idx])?.name ?? "?" : "";
    }

    weaponOf(type: number) {
        return defOf<{ name?: string }>(this.h.strings[type])?.name ?? "";
    }

    /** Who's worth watching: the star, whoever got them, whoever they got, then anyone else with a kill. */
    cast(): number[] {
        const out = new Set([this.starIdx]);
        for (const ev of this.h.events) if (ev.victim === this.starIdx) out.add(ev.killer);
        for (const ev of this.h.events) if (ev.killer === this.starIdx) out.add(ev.victim);
        for (const ev of this.h.events) out.add(ev.killer);
        return [...out].filter((i) => i >= 0);
    }

    /** the player drawn at a point of the canvas (0-1 across and down), if there's one near enough */
    playerAt(fx: number, fy: number): number | undefined {
        let best: number | undefined;
        let dist = 2.5;
        for (let i = 0; i < this.players.length; i++) {
            const root = this.players[i].root;
            if (!root.visible) continue;
            const p = this.world.toGlobal(root.position);
            const d = Math.hypot(p.x - fx * this.W, p.y - fy * this.H) / this.world.scale.x;
            if (d < dist) {
                dist = d;
                best = i;
            }
        }
        return best;
    }

    /** The two frames around replay time `t`, and how far between them. */
    frameAt(t: number) {
        const h = this.h;
        const f = Math.min(Math.max(t / h.frameDt, 0), h.frames.length - 1);
        const i = Math.floor(f);
        return { i, k: f - i, cur: h.frames[i] ?? [], next: h.frames[i + 1] ?? h.frames[i] ?? [] };
    }

    entryAt(t: number, idx: number): { e: HighlightEntry; pos: Vec2; dir: number } | undefined {
        const { k, cur, next } = this.frameAt(t);
        const e = cur.find((o) => o.idx === idx);
        if (!e) return undefined;
        const n = next.find((o) => o.idx === idx) ?? e;
        let d = n.dir - e.dir;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return { e, pos: v2.create(math.lerp(k, e.x, n.x), math.lerp(k, e.y, n.y)), dir: e.dir + d * k };
    }

    /** Draws the replay as it was `t` seconds in. */
    render(t: number) {
        const h = this.h;
        const W = this.W;
        const H = this.H;
        const jumped = Math.abs(t - this.lastT) > 0.5 || t < this.lastT;
        const realDt = jumped ? 1 : Math.max(t - this.lastT, 0);
        this.lastT = t;
        const { i: fi } = this.frameAt(t);
        const free = this.freeCam;

        // who we're watching, and so which level (the whole fight is seen from the star's; a free camera: its own)
        const watched = free ? undefined : this.entryAt(t, this.followed);
        const starPos = free ? v2.create(free.x, free.y) : watched?.pos;
        if (free) this.setViewLayer(free.layer);
        else if (watched) this.setViewLayer(watched.e.layer);
        else if (jumped) this.setViewLayer(h.layer);
        // (a free camera above ground: never in a bunker's dark)
        this.drawLevels(realDt, jumped || this.cut, free && !free.layer ? v2.create(-1e4, -1e4) : starPos);

        // players
        for (let idx = 0; idx < this.players.length; idx++) {
            const rp = this.players[idx];
            const at = this.entryAt(t, idx);
            const name = this.names[idx];
            if (!at) {
                rp.root.visible = false;
                name.visible = false;
                continue;
            }
            const e = at.e;
            rp.root.visible = this.sees(e.layer);
            // on the same stairs (or coming down them): over the floor of both levels
            const onStairs = !!(e.layer & 2) && (e.layer & 1) === (this.viewLayer & 1);
            this.put(rp.root, onStairs ? this.groups[3] : this.groups[e.layer & 3]);
            rp.setLook(
                h.strings[h.outfits[idx]] ?? "outfitBase",
                h.strings[e.weapon] ?? "fists",
                h.strings[e.helmet] ?? "",
                e.bag,
                e.downed,
                this.teams[idx],
                this.map,
            );
            // what they did since the last frame: shots kick, swings play, hits flash
            if (jumped) {
                rp.swingAt = rp.recoilAt = rp.hurtAt = -Infinity;
                rp.lastHealth = e.health;
            }
            const frame = h.frames[fi]?.find((o) => o.idx === idx);
            const frameStart = fi * h.frameDt;
            if (frame?.fired && rp.recoilAt < frameStart) rp.recoilAt = frameStart;
            if (frame?.swung && rp.swingAt < frameStart - 0.2) {
                const def = defOf<MeleeDef>(h.strings[frame.weapon] ?? "fists");
                const anims = def?.type === "melee" ? def.anim.attackAnims : ["fists"];
                rp.swingAnim = anims[Math.floor(frameStart * 10) % anims.length];
                rp.swingAt = frameStart;
            }
            if (e.health < rp.lastHealth - 0.5) rp.hurtAt = t;
            rp.lastHealth = e.health;
            rp.pose(t);
            rp.root.position.copyFrom(ReplayView.at(at.pos.x, at.pos.y));
            rp.body.rotation = -at.dir;
            rp.root.zIndex = 18 * 1000 + (e.downed ? 100 : 500) + idx;
        }

        // camera: follows the star (or takes in everything), smoothly; a free camera is wherever it was flown
        const target = free
            ? v2.create(free.x, free.y)
            : this.follow
            ? starPos ?? this.cam ?? this.overviewCenter()
            : this.overviewCenter();
        if (!this.cam || jumped || this.cut || free) this.cam = v2.copy(target);
        else this.cam = v2.lerp(Math.min(1, realDt * 5), this.cam, target);
        this.cut = false;
        const viewWidth = free ? free.width : this.follow ? this.viewWidth : this.overviewWidth();
        const k = W / viewWidth;
        this.world.scale.set(k, k);
        this.world.position.set(W / 2 - this.cam.x * k, H / 2 + this.cam.y * k);

        // what happened since the last time we drew: shots, swings, hits and blasts are heard
        if (!jumped && t > this.soundT) this.playSounds(this.soundT, t);
        this.soundT = t;

        // what was destroyed by now, and how the doors are
        for (const s of this.scene) {
            if (s.moves) {
                let i = s.moves.length - 1;
                while (i > 0 && s.moves[i].t > t) i--;
                const to = s.moves[i];
                const from = s.moves[Math.max(i - 1, 0)];
                const k = i > 0 ? math.clamp((t - to.t) / s.doorTime!, 0, 1) : 1;
                s.sprite.position.copyFrom(ReplayView.at(math.lerp(k, from.x, to.x), math.lerp(k, from.y, to.y)));
                s.sprite.rotation = math.lerp(k, from.rot, to.rot);
            }
            if (s.deadAt === undefined || !Number.isFinite(s.deadAt)) continue;
            const dead = t >= s.deadAt;
            s.sprite.texture = dead ? s.residue! : s.alive!;
            s.sprite.alpha = dead ? 0.75 : s.aliveAlpha!;
            const size = dead ? s.deadScale! : 1;
            s.sprite.scale.set(s.scale!.x * size, s.scale!.y * size);
        }
        // roofs: see-through over the star, like the game does for you
        for (const c of this.ceilings) {
            if (c.deadAt !== undefined) {
                const down = t >= c.deadAt;
                for (const s of c.sprites) s.visible = !down;
                if (down) continue;
            }
            const inside = !!starPos
                && this.sees(c.layer)
                && c.regions.some((r) => coldet.testCircleAabb(starPos!, 1, r.min, r.max));
            const goal = inside ? 0 : 1;
            c.alpha = jumped ? goal : c.alpha + (goal - c.alpha) * Math.min(1, realDt * 8);
            for (const s of c.sprites) s.alpha = c.alpha;
        }

        this.drawBullets(t);
        this.drawExplosions(t);
        this.drawMuzzleFlashes(t);
        this.drawProps(t);
        this.drawBits(t);
        this.drawGas(t);
        for (let i = 0; i < this.skulls.length; i++) this.skulls[i].visible = h.events[i].frame <= fi;

        // names over heads
        for (let idx = 0; idx < this.players.length; idx++) {
            const rp = this.players[idx];
            const name = this.names[idx];
            const show = rp.root.visible
                && (this.allNames || idx === this.followed || h.ids[idx] === this.localId || h.ids.length <= 10
                    || (this.follow && !h.whole));
            name.visible = show;
            if (!show) continue;
            const p = this.world.toGlobal(rp.root.position);
            name.position.set(p.x, p.y - k * 1.6);
        }
        this.drawHealthBars(t, k);
        this.drawHits(t, k);
        this.drawCallout(t);
        this.drawHud(t, fi);
        this.renderer.render(this.stage);
    }

    soundT = 0;

    /** whose side it's seen from (the whole fight: the star's) */
    get followed() {
        return this.follow ? this.watching : this.starIdx;
    }

    /** Fades between above and below ground, like the game. */
    drawLevels(realDt: number, jumped: boolean, pos: Vec2 | undefined) {
        const step = (from: number, to: number) => {
            const v = jumped ? to : from + (to - from) * Math.min(1, realDt * 12);
            return Math.abs(v - to) < 0.01 ? to : v;
        };
        this.belowAlpha = step(this.belowAlpha, this.viewLayer > 0 ? 1 : 0);
        // (nobody to watch any more: it stays as it was)
        if (pos || jumped) this.darkAlpha = step(this.darkAlpha, pos && this.isUnderground(pos) ? 1 : 0);
        this.groups[1].alpha = this.belowAlpha;
        this.groups[1].visible = this.belowAlpha > 0;
        this.dark.alpha = this.darkAlpha;
        this.dark.visible = this.darkAlpha > 0;
        this.groups[0].visible = this.darkAlpha < 1;
    }

    /** splinters and blood in the air */
    drawBits(t: number) {
        let used = 0;
        for (const b of this.bits) {
            const at = t - b.t;
            if (at < 0 || at >= b.life || !this.sees(b.layer)) continue;
            let s = this.bitSprites[used];
            if (!s) {
                s = sprite();
                s.zIndex = 20 * 1000;
                this.bitSprites.push(s);
            }
            used++;
            const k = at / b.life;
            // how far it has got, with the air slowing it down
            const way = (1 - Math.exp(-b.drag * at)) / b.drag;
            s.visible = true;
            s.texture = b.texture;
            s.tint = b.tint;
            s.alpha = b.alpha * math.clamp((1 - k) / 0.2, 0, 1);
            s.position.copyFrom(ReplayView.at(b.x + b.vx * way, b.y + b.vy * way));
            s.rotation = b.rot + b.spin * way;
            const scale = math.lerp(k, b.scale0, b.scale1) / PPU;
            s.scale.set(scale, scale);
            this.put(s, this.groups[b.layer & 3]);
        }
        for (let i = used; i < this.bitSprites.length; i++) this.bitSprites[i].visible = false;
    }

    /** damage numbers, popping off whoever got hurt */
    drawHits(t: number, k: number) {
        let used = 0;
        const shown = new globalThis.Map<number, number>();
        for (const hit of this.hits) {
            const since = t - hit.t;
            if (since < 0 || since > HIT_TIME || !this.sees(hit.layer)) continue;
            let text = this.hitTexts[used];
            if (!text) {
                text = new PIXI.Text("", {
                    fontFamily: "Arial",
                    fontSize: 20,
                    fontWeight: "900",
                    fill: 0xffffff,
                    stroke: 0x000000,
                    strokeThickness: 4,
                });
                text.anchor.set(0.5, 0.5);
                this.hud.addChildAt(text, 0);
                this.hitTexts.push(text);
            }
            used++;
            const label = String(Math.round(hit.amount));
            if (text.text !== label) text.text = label;
            // several at once fan out instead of covering each other
            const nth = shown.get(hit.idx) ?? 0;
            shown.set(hit.idx, nth + 1);
            const side = nth % 2 ? -1 : 1;
            const p = this.world.toGlobal(ReplayView.at(hit.x, hit.y));
            const rise = 1 - Math.pow(1 - since / HIT_TIME, 2);
            text.position.set(p.x + side * (k * 1.5 + 10 + (nth >> 1) * 22), p.y - 6 - rise * 34);
            text.tint = hit.kill ? 0xff4b3a : hit.amount >= 40 ? 0xffb02e : 0xffffff;
            const pop = since < 0.1 ? 1.35 - since * 3.5 : 1;
            text.scale.set(pop * (hit.kill || hit.amount >= 40 ? 1.1 : 0.85));
            text.alpha = math.clamp((HIT_TIME - since) / 0.3, 0, 1);
            text.visible = true;
        }
        for (let i = used; i < this.hitTexts.length; i++) this.hitTexts[i].visible = false;
    }

    /** "DOUBLE KILL" across the top for the star's kills (or who got them) */
    drawCallout(t: number) {
        const h = this.h;
        const death = h.kind === HighlightKind.Death;
        // (a whole match: the kills of whoever's followed, and none for a free camera)
        const who = h.whole ? (this.freeCam || !this.follow ? -2 : this.watching) : this.starIdx;
        let count = 0;
        let current: (typeof h.events)[number] | undefined;
        for (const ev of h.events) {
            if ((death ? ev.victim : ev.killer) !== who) continue;
            if (ev.frame * h.frameDt > t) break;
            // (a whole match: a streak is kills close together, not all of them)
            if (h.whole && current && (ev.frame - current.frame) * h.frameDt > 12) count = 0;
            count++;
            current = ev;
        }
        const since = current ? t - current.frame * h.frameDt : Infinity;
        this.callout.visible = !!current && since < CALLOUT_TIME;
        if (!current || !this.callout.visible) return;
        const weapon = this.weaponOf(current.weapon);
        const by = this.nameOf(current.killer);
        const big = death ? "KILLED" : count > 1 ? KILL_STREAKS[count] ?? `${count} KILLS` : "KILL";
        const small = (death ? [by && `by ${by}`, weapon] : [this.nameOf(current.victim), weapon])
            .filter(Boolean).join("  ·  ");
        if (this.calloutBig.text !== big) this.calloutBig.text = big;
        if (this.calloutSmall.text !== small) this.calloutSmall.text = small;
        this.calloutBig.tint = death ? 0xff6a5a : 0xffd400;
        this.calloutBig.scale.set(since < 0.14 ? 1.5 - (since / 0.14) * 0.5 : 1);
        this.callout.alpha = math.clamp((CALLOUT_TIME - since) / 0.35, 0, 1);
    }

    /** Plays everything that happened between replay times `from` and `to`, louder the closer to the camera. */
    playSounds(from: number, to: number) {
        const audio = this.audio;
        const h = this.h;
        const cam = this.cam;
        if (!audio || !this.soundOn || !cam) return;
        const near = (x: number, y: number, layer: number) => {
            const d = v2.distance(cam, v2.create(x, y));
            // (quieter from the other level)
            const through = this.sees(layer) ? 1 : 0.3;
            return { vol: Math.pow(1 - math.clamp(d / 70, 0, 1), 2) * through, pan: (x - cam.x) / 45 };
        };
        const f0 = Math.floor(from / h.frameDt) + 1;
        const f1 = Math.floor(to / h.frameDt);
        for (let f = Math.max(f0, 0); f <= f1 && f < h.frames.length; f++) {
            for (const e of h.frames[f]) {
                const { vol, pan } = near(e.x, e.y, e.layer);
                const weapon = defOf<GunDef | MeleeDef>(h.strings[e.weapon]);
                if (e.fired && weapon?.type === "gun") audio.play(weapon.sound.shoot, vol, pan);
                if (e.swung && weapon?.type === "melee") audio.play(weapon.sound.swing, vol * 0.8, pan);
                const before = h.frames[f - 1]?.find((o) => o.idx === e.idx);
                if (before && e.health < before.health - 0.5) audio.playGroup("player_bullet_hit", vol, pan);
            }
            for (const ev of h.events) {
                if (ev.frame !== f) continue;
                const { vol, pan } = near(ev.x, ev.y, ev.layer);
                audio.play("player_bullet_hit_01", vol, pan);
            }
        }
        for (const o of h.obstacles) {
            if (o.deadAt <= from || o.deadAt > to) continue;
            const { vol, pan } = near(o.x, o.y, o.layer);
            audio.play(defOf<ObstacleDef>(h.strings[o.type])?.sound.explode, vol, pan);
        }
        for (const d of h.doors) {
            const o = h.obstacles[d.obstacle];
            if (d.t <= from || d.t > to || !o) continue;
            const sound = defOf<ObstacleDef>(h.strings[o.type])?.door?.sound;
            const { vol, pan } = near(d.x, d.y, o.layer);
            audio.play(d.open ? sound?.open : sound?.close, vol, pan);
        }
        for (const ex of h.explosions) {
            if (ex.t <= from || ex.t > to) continue;
            const def = defOf<ExplosionDef>(h.strings[ex.type]);
            const effect = def?.type === "explosion" ? ExplosionEffectDefs[def.explosionEffectType] : undefined;
            const { vol, pan } = near(ex.x, ex.y, ex.layer);
            audio.play(effect?.burst.sound.grass, Math.min(1, vol * 1.5 + 0.1), pan);
        }
    }

    /** a quick flash at the end of the barrel for each shot */
    drawMuzzleFlashes(t: number) {
        const g = this.blasts;
        for (let idx = 0; idx < this.players.length; idx++) {
            const rp = this.players[idx];
            const since = t - rp.recoilAt;
            if (!rp.root.visible || since < 0 || since > 0.06) continue;
            const def = defOf<GunDef>(rp.weapon);
            const at = this.entryAt(t, idx);
            if (def?.type !== "gun" || !at || at.e.downed) continue;
            const dir = v2.create(Math.cos(at.dir), Math.sin(at.dir));
            const tip = v2.add(at.pos, v2.mul(dir, def.barrelLength + 0.6));
            const p = ReplayView.at(tip.x, tip.y);
            const fade = 1 - since / 0.06;
            g.beginFill(0xffd27a, 0.85 * fade);
            g.drawCircle(p.x, p.y, 0.7);
            g.endFill();
            g.beginFill(0xffffff, 0.9 * fade);
            g.drawCircle(p.x, p.y, 0.32);
            g.endFill();
        }
    }

    /** grenades flying (bigger the higher they are, spinning) and smoke clouds */
    drawProps(t: number) {
        const h = this.h;
        const { i, k } = this.frameAt(t);
        const cur = h.props[i] ?? [];
        const nextProps = h.props[i + 1] ?? cur;
        let g = 0;
        let sm = 0;
        for (const p of cur) {
            if (!this.sees(p.layer)) continue;
            // the same thing a moment later: the closest of its kind in the next frame
            let n = p;
            let best = 4;
            for (const o of nextProps) {
                if (o.type !== p.type) continue;
                const d = Math.hypot(o.x - p.x, o.y - p.y);
                if (d < best) {
                    best = d;
                    n = o;
                }
            }
            const x = math.lerp(k, p.x, n.x);
            const y = math.lerp(k, p.y, n.y);
            const z = math.lerp(k, p.z, n.z);
            if (p.type < 0) {
                let s = this.smokes[sm];
                if (!s) {
                    s = sprite(sm % 2 ? "part-smoke-03.img" : "part-smoke-02.img");
                    s.tint = 0xebebeb;
                    s.zIndex = 1000 * 1000 + sm;
                    this.groups[3].addChild(s);
                    this.smokes.push(s);
                }
                sm++;
                s.visible = true;
                s.alpha = 0.9;
                s.position.copyFrom(ReplayView.at(x, y));
                s.scale.set(z / 128, z / 128);
                s.rotation = (sm * 1.7) % (Math.PI * 2);
                continue;
            }
            const def = defOf<ThrowableDef>(h.strings[p.type]);
            if (def?.type !== "throwable") continue;
            let s = this.grenades[g];
            if (!s) {
                s = sprite();
                this.grenades.push(s);
            }
            g++;
            s.visible = true;
            s.texture = tex(def.worldImg.sprite);
            s.tint = def.worldImg.tint ?? 0xffffff;
            const scale = (def.worldImg.scale ?? 1)
                * math.remap(z, 0, GameConfig.projectile.maxHeight, 1, 4.75) / PPU;
            s.scale.set(scale, scale);
            s.position.copyFrom(ReplayView.at(x, y));
            s.rotation = t * (z > 0.05 ? 9 : 0);
            s.zIndex = (z < 0.25 ? 14 : 25) * 1000;
            this.put(s, this.groups[p.layer & 3]);
        }
        for (let j = g; j < this.grenades.length; j++) this.grenades[j].visible = false;
        for (let j = sm; j < this.smokes.length; j++) this.smokes[j].visible = false;
    }

    /** a small health bar under the name of anyone hit in the last couple of seconds */
    drawHealthBars(t: number, k: number) {
        const g = this.bars;
        g.clear();
        for (let idx = 0; idx < this.players.length; idx++) {
            const rp = this.players[idx];
            if (!rp.root.visible || t - rp.hurtAt > 2.5 || t < rp.hurtAt) continue;
            const at = this.entryAt(t, idx);
            if (!at) continue;
            const p = this.world.toGlobal(rp.root.position);
            const w = Math.max(28, k * 2.4);
            const x = p.x - w / 2;
            const y = p.y + k * 1.35;
            const hp = math.clamp(at.e.health / 100, 0, 1);
            g.beginFill(0x000000, 0.55).drawRect(x - 1, y - 1, w + 2, 6).endFill();
            g.beginFill(at.e.downed ? 0xff3b3b : hp > 0.3 ? 0x6cd96c : 0xff5a3b).drawRect(x, y, w * hp, 4).endFill();
        }
    }

    overviewCenter(): Vec2 {
        const b = this.bounds();
        return v2.mul(v2.add(b.min, b.max), 0.5);
    }

    overviewWidth(): number {
        const b = this.bounds();
        const aspect = this.W / this.H;
        return Math.max(b.max.x - b.min.x, (b.max.y - b.min.y) * aspect, VIEW_CLOSE) + 20;
    }

    _bounds?: { min: Vec2; max: Vec2 };
    /** everywhere the star went and people fell */
    bounds() {
        if (this._bounds) return this._bounds;
        let min = v2.create(Infinity, Infinity);
        let max = v2.create(-Infinity, -Infinity);
        for (const f of this.h.frames) {
            for (const e of f) {
                if (e.idx !== this.starIdx) continue;
                min = v2.minElems(min, v2.create(e.x, e.y));
                max = v2.maxElems(max, v2.create(e.x, e.y));
            }
        }
        for (const ev of this.h.events) {
            min = v2.minElems(min, v2.create(ev.x, ev.y));
            max = v2.maxElems(max, v2.create(ev.x, ev.y));
            // (and where they were shot from)
            const from = ev.killer >= 0 ? this.h.frames[ev.frame]?.find((e) => e.idx === ev.killer) : undefined;
            if (from) {
                min = v2.minElems(min, v2.create(from.x, from.y));
                max = v2.maxElems(max, v2.create(from.x, from.y));
            }
        }
        if (!Number.isFinite(min.x)) min = max = v2.create(this.h.gas[0].x, this.h.gas[0].y);
        this._bounds = { min, max };
        return this._bounds;
    }

    drawBullets(t: number) {
        const h = this.h;
        let used = 0;
        // (the first that could still be in the air: they're in the order they were fired)
        const from = t - this.bulletMaxDur - 0.1;
        let lo = 0;
        let hi = h.bullets.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (h.bullets[mid].t < from) lo = mid + 1;
            else hi = mid;
        }
        for (let i = lo; i < h.bullets.length; i++) {
            const b = h.bullets[i];
            if (b.t > t) break;
            const since = t - b.t;
            // a moment after it lands the trail has caught up and it's gone
            if (since < 0 || since > b.dur + 0.06 || !this.sees(b.layer)) continue;
            const def = defOf<{ type: string; tracerWidth: number; tracerLength: number; tracerColor: string }>(
                h.strings[b.type],
            );
            if (def?.type !== "bullet") continue;
            const start = this.bulletStart[i];
            const end = v2.create(b.x1, b.y1);
            const total = v2.distance(start, end);
            const frac = b.dur > 0 ? math.clamp(since / b.dur, 0, 1) : 1;
            const pos = v2.lerp(frac, start, end);
            let tr = this.tracers[used];
            if (!tr) {
                tr = new PIXI.Container();
                tr.pivot.set(14.5, 0);
                const trail = sprite("player-bullet-trail-02.img");
                tr.addChild(trail);
                tr.zIndex = 900 * 1000 - 1;
                this.groups[3].addChild(tr);
                this.tracers.push(tr);
            }
            used++;
            const trail = tr.children[0] as PIXI.Sprite;
            trail.scale.set(0.8, def.tracerWidth);
            trail.tint = this.tracerTints[def.tracerColor]?.regular ?? 0xffffff;
            // after it stops, the trail shrinks into where it hit
            const travelled = frac * total;
            const fade = since > b.dur ? 1 - (since - b.dur) / 0.06 : 1;
            const len = Math.min(def.tracerLength * 15, travelled / 2) * Math.max(fade, 0);
            const dir = this.bulletDir[i];
            tr.visible = len > 0.01;
            tr.position.copyFrom(ReplayView.at(pos.x, pos.y));
            tr.rotation = Math.atan2(dir.x, dir.y) - Math.PI / 2;
            tr.scale.set(len / PPU, 1 / PPU);
        }
        for (let i = used; i < this.tracers.length; i++) this.tracers[i].visible = false;
    }

    drawExplosions(t: number) {
        const g = this.blasts;
        g.clear();
        for (const e of this.h.explosions) {
            const since = t - e.t;
            if (since < 0 || since > 0.6 || !this.sees(e.layer)) continue;
            const def = defOf<ExplosionDef>(this.h.strings[e.type]);
            const rad = def?.type === "explosion" ? def.rad.max : 5;
            const k = since / 0.6;
            const p = ReplayView.at(e.x, e.y);
            g.beginFill(0xff7a1a, 0.55 * (1 - k));
            g.drawCircle(p.x, p.y, rad * (0.45 + 0.55 * Math.sqrt(k)));
            g.endFill();
            g.beginFill(0xfff2a8, 0.8 * (1 - k) * (1 - k));
            g.drawCircle(p.x, p.y, rad * 0.45 * (1 - k * 0.5));
            g.endFill();
        }
    }

    drawHud(t: number, fi: number) {
        const h = this.h;
        const W = this.W;
        const H = this.H;
        // recording light: blinks
        this.recDot.alpha = Math.floor(performance.now() / 600) % 2 ? 0.35 : 1;

        // kill feed
        const lines: string[] = [];
        for (const ev of h.events) {
            if (ev.frame > fi || (fi - ev.frame) * h.frameDt > 4) continue;
            const killer = this.nameOf(ev.killer);
            const victim = this.nameOf(ev.victim);
            const weapon = this.weaponOf(ev.weapon);
            lines.push((killer ? `${killer} killed ${victim}` : `${victim} died`) + (weapon ? `  ·  ${weapon}` : ""));
        }
        this.feed.text = lines.slice(-5).join("\n");

        // the health and weapon of who we're watching, bottom centre like the game's
        const star = this.freeCam ? undefined : this.entryAt(t, this.followed)?.e;
        this.starHud.visible = !!star;
        if (!star) return;
        const barW = Math.min(300, W * 0.4);
        const x = (W - barW) / 2;
        const y = H - 30;
        const hp = math.clamp(star.health / 100, 0, 1);
        const g = this.starHealth;
        g.clear();
        g.beginFill(0x000000, 0.45).drawRoundedRect(x - 3, y - 3, barW + 6, 18, 4).endFill();
        const color = star.downed ? 0xff3b3b : hp > 0.25 ? 0xffffff : hp > 0.15 ? 0xff8a8a : 0xff3b3b;
        g.beginFill(color).drawRect(x, y, barW * hp, 12).endFill();
        const name = this.nameOf(this.followed);
        const weapon = this.weaponOf(star.weapon);
        this.starText.text = weapon ? `${name}  ·  ${weapon}` : name;
        this.starText.position.set(W / 2, y - 6);
    }
}
