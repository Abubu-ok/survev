import { isMobile } from "pixi.js-legacy";

function detectMobile() {
    return isMobile.android.device || isMobile.apple.device || isIpad();
}

function isIpad() {
    const ua = navigator.userAgent.toLowerCase();
    return ua.includes("ipad") || (ua.includes("macintosh") && "ontouchend" in document);
}

function detectiOS() {
    return isMobile.apple.phone || isMobile.apple.ipod;
}

function detectAndroid() {
    return isMobile.android.device;
}

/** iPhone X and later: every iPhone with a notch or dynamic island is over twice as tall as it is wide */
function detectiPhoneX() {
    const long = Math.max(screen.width, screen.height);
    const short = Math.min(screen.width, screen.height);
    return detectiOS() && long / short > 2;
}

function getOs() {
    if (detectiOS()) return "ios";
    if (detectAndroid()) return "android";
    return "pc";
}

class Device {
    readonly UiLayout = {
        Lg: 0,
        Sm: 1,
    };

    readonly os = getOs();
    readonly model = detectiPhoneX() ? "iphonex" : "unknown";

    readonly mobile = detectMobile();
    readonly tablet = isMobile.tablet || isIpad();
    readonly touch = this.mobile || this.tablet;

    uiLayout = this.mobile ? this.UiLayout.Sm : this.UiLayout.Lg;
    pixelRatio = window.devicePixelRatio;
    isLandscape = true;

    screenWidth = 0;
    screenHeight = 0;

    constructor() {
        this.onResize();
    }

    onResize() {
        this.screenWidth = window.innerWidth;
        this.screenHeight = window.innerHeight;

        this.isLandscape = window.innerWidth > window.innerHeight;

        const layoutDim = this.isLandscape ? this.screenWidth : this.screenHeight;
        this.uiLayout = this.mobile || layoutDim <= 850 || (layoutDim <= 900 && this.pixelRatio >= 3)
            ? this.UiLayout.Sm
            : this.UiLayout.Lg;
    }
}

export const device = new Device();
