/// <reference types="vite/client" />

declare module "*.ejs" {
    function render(env: Record<string, any>);
    export default render;
}

interface ImportMetaEnv {
    readonly VITE_ENABLE_SURVEV_ADS: boolean;
    readonly VITE_NITROPAY_SITE_ID: string;
}

interface ImportMeta {
    readonly env: ImportMetaEnv;
}

declare module "virtual-atlases-*" {}

declare module "virtual-sound-packs" {
    /** sound path -> its pack file, and where it is in it */
    const sounds: Record<string, [pack: string, start: number, size: number]>;
    export default sounds;
}
