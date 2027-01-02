// Keeps matches smooth on weak graphics chips. On most computers drawing the screen is what limits the frame rate
// (the game's own code is mostly idle), and how long that takes goes with the number of pixels drawn. So:
// - the game draws at the screen's real pixel density (it used to round anything over 1 up to 2, which on a laptop
//   screen at 125% or 150% drew 2.6 or 1.8 times the pixels the screen has);
// - if a match keeps running slowly, it draws fewer pixels, a step at a time, but only keeps a step that made frames
//   faster (when something else is behind, like a 30 Hz screen or a busy processor, it goes back and stops trying).
// Everything in the game works in screen units, so only sharpness changes, never what anyone sees or can hit.

/** frames slower than this on average (under 45 per second) count as slow */
export const SLOW_FRAME_MS = 1000 / 45;
/** and faster than this (over 55 per second) as smooth */
const SMOOTH_FRAME_MS = 1000 / 55;
/** frames are judged this many seconds at a time */
const WINDOW_S = 2;
/** not judged for this long when a match starts (loading) or after a change (the redraw at the new size) */
const START_GRACE_S = 3;
const CHANGE_GRACE_S = 0.5;
/** each step draws this much of the width and height (0.8 is about two thirds of the pixels) */
const STEP = 0.8;
/** the least it goes down to: half the width and height of the window */
export const MIN_RES = 0.5;
/** a step down has to make frames at least this much faster to be kept */
const MIN_GAIN = 0.1;
/** smooth for this long: try a step back up */
const UP_AFTER_S = 20;
/** slow again this soon after a step up: that was too much, stay where it is */
const UP_FAIL_S = 8;

/** the starting resolution: the screen's pixel density, at least 1 and at most 2 */
export function baseResolution(devicePixelRatio: number) {
    return Math.min(2, Math.max(1, devicePixelRatio || 1));
}

export class RenderScale {
    res: number;
    /** a step down made nothing faster: leave it for the rest of this visit */
    downBlocked = false;
    /** a step back up made it slow again */
    upBlocked = false;

    private frames = 0;
    private time = 0;
    private grace = START_GRACE_S;
    private smoothFor = 0;
    private clock = 0;
    private upAt = -Infinity;
    /** the step down being checked: where it came from and how slow frames were before it */
    private tried?: { prev: number; frameMs: number };

    constructor(readonly base: number) {
        this.res = base;
    }

    /** A match started: loading makes its first moments slow, so give them a moment. */
    matchStarted() {
        this.frames = this.time = 0;
        this.grace = START_GRACE_S;
        this.tried = undefined;
    }

    /** One frame of a match, `ms` after the one before. Returns the new resolution when it should change. */
    frame(ms: number): number | undefined {
        // a hidden tab or a one-off hitch: not about drawing
        if (!(ms > 0) || ms > 250) return undefined;
        this.clock += ms / 1000;
        if (this.grace > 0) {
            this.grace -= ms / 1000;
            return undefined;
        }
        this.frames++;
        this.time += ms;
        if (this.time < WINDOW_S * 1000) return undefined;
        const frameMs = this.time / this.frames;
        this.frames = this.time = 0;

        const tried = this.tried;
        this.tried = undefined;
        if (tried && frameMs > tried.frameMs * (1 - MIN_GAIN)) {
            // drawing fewer pixels didn't help, so drawing isn't what's slow
            this.downBlocked = true;
            return this.set(tried.prev);
        }

        if (frameMs > SLOW_FRAME_MS) {
            this.smoothFor = 0;
            if (this.clock - this.upAt < UP_FAIL_S) this.upBlocked = true;
            if (this.downBlocked || this.res <= MIN_RES) return undefined;
            this.tried = { prev: this.res, frameMs };
            return this.set(Math.max(MIN_RES, this.res * STEP));
        }

        this.smoothFor = frameMs < SMOOTH_FRAME_MS ? this.smoothFor + WINDOW_S : 0;
        if (this.smoothFor >= UP_AFTER_S && this.res < this.base && !this.upBlocked) {
            this.smoothFor = 0;
            this.upAt = this.clock;
            return this.set(Math.min(this.base, this.res / STEP));
        }
        return undefined;
    }

    private set(res: number) {
        this.res = res;
        this.grace = CHANGE_GRACE_S;
        return res;
    }
}
