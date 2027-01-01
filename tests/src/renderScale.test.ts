import { expect, test } from "vitest";
import { baseResolution, MIN_RES, RenderScale } from "../../client/src/renderScale.ts";

/** Runs frames for `secs` seconds; `frameMs` gives each frame's length from the current resolution. */
function play(scale: RenderScale, secs: number, frameMs: (res: number) => number) {
    const changes: number[] = [];
    for (let t = 0; t < secs * 1000;) {
        const ms = frameMs(scale.res);
        const res = scale.frame(ms);
        if (res !== undefined) changes.push(res);
        t += ms;
    }
    return changes;
}

/** a graphics chip that fills `pixelsPerMs` of a 1280x720 window per ms (at least a 60 Hz screen's 16.7 ms) */
const gpuBound = (pixelsPerMs: number) => (res: number) => Math.max(1000 / 60, (1280 * 720 * res * res) / pixelsPerMs);

test("Draws at the screen's pixel density, from 1 to 2", () => {
    expect(baseResolution(1)).toBe(1);
    expect(baseResolution(1.25)).toBe(1.25);
    expect(baseResolution(1.5)).toBe(1.5);
    expect(baseResolution(2)).toBe(2);
    expect(baseResolution(3)).toBe(2);
    expect(baseResolution(0.9)).toBe(1);
    expect(baseResolution(Number.NaN)).toBe(1);
});

test("A smooth match is left alone", () => {
    const scale = new RenderScale(1.5);
    expect(play(scale, 60, () => 1000 / 60)).toEqual([]);
    expect(scale.res).toBe(1.5);
});

test("A slow graphics chip gets fewer pixels until the match is smooth, and it stays there", () => {
    // 16 fps at 1x like the software renderer on Jungle
    const scale = new RenderScale(1);
    play(scale, 40, gpuBound((1280 * 720) / 62));
    expect(scale.res).toBeLessThan(0.7);
    expect(scale.res).toBeGreaterThanOrEqual(MIN_RES);
    expect(gpuBound((1280 * 720) / 62)(scale.res)).toBeLessThan(1000 / 45);
    // and nothing keeps changing once it's smooth
    expect(play(scale, 60, gpuBound((1280 * 720) / 62)).length).toBeLessThanOrEqual(2);
});

test("When fewer pixels don't help (a 30 Hz screen or a busy processor) it goes back and stops trying", () => {
    const scale = new RenderScale(1.5);
    const changes = play(scale, 60, () => 1000 / 30);
    expect(changes).toEqual([1.5 * 0.8, 1.5]);
    expect(scale.res).toBe(1.5);
    expect(scale.downBlocked).toBe(true);
    expect(play(scale, 60, () => 1000 / 30)).toEqual([]);
});

test("After a slow patch it steps back up, but not to a size that was slow", () => {
    const scale = new RenderScale(1);
    // a heavy moment: slow whatever the size, then light again
    let heavy = true;
    play(scale, 10, (res) => (heavy ? gpuBound((1280 * 720) / 40)(res) : 1000 / 60));
    const low = scale.res;
    expect(low).toBeLessThan(1);
    heavy = false;
    play(scale, 60, () => 1000 / 60);
    expect(scale.res).toBeGreaterThan(low);

    // a chip that is fine at 0.8 but slow at 1: it tries 1 once, then stays at 0.8
    const mid = new RenderScale(1);
    const chip = (res: number) => (res > 0.9 ? 30 : 1000 / 60);
    play(mid, 120, chip);
    expect(mid.res).toBeCloseTo(0.8);
    expect(mid.upBlocked).toBe(true);
});

test("Loading, hidden tabs and one-off hitches don't count", () => {
    const scale = new RenderScale(1);
    // the first seconds of a match are slow while it loads
    expect(play(scale, 2.5, () => 100)).toEqual([]);
    // a hidden tab: frames come seconds apart
    for (let i = 0; i < 20; i++) expect(scale.frame(1000)).toBeUndefined();
    expect(play(scale, 20, () => 1000 / 60)).toEqual([]);
    expect(scale.res).toBe(1);
});
