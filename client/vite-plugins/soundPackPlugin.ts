import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

const ID = "virtual-sound-packs";

/**
 * Puts the game's sounds (hundreds of small files) into one file per audio folder, so loading the page doesn't ask
 * the host for each of them: hosts count requests, not just bytes. The names carry a hash, so browsers can keep
 * them for good. The virtual module maps each sound's path to its place in a pack; while developing it's empty and
 * sounds load one by one.
 */
export function soundPackPlugin(): Plugin {
    let publicDir: string;
    let root: string;
    let isBuild = false;
    return {
        name: "sound-pack-plugin",
        configResolved(config) {
            publicDir = config.publicDir;
            root = config.root;
            isBuild = config.command === "build";
        },
        resolveId(source) {
            return source === ID ? `\0${ID}` : undefined;
        },
        load(id) {
            if (id !== `\0${ID}`) return;
            const sounds: Record<string, [pack: string, start: number, size: number]> = {};
            if (isBuild) {
                // only what the game can play
                const defs = fs.readFileSync(path.join(root, "src/soundDefs.ts"), "utf8");
                const used = [...new Set(defs.match(/audio\/[\w./-]+\.\w+/g))].sort();
                const packs = new Map<string, string[]>();
                for (const file of used) {
                    if (!fs.existsSync(path.join(publicDir, file))) continue;
                    const folder = file.split("/")[1];
                    if (!packs.has(folder)) packs.set(folder, []);
                    packs.get(folder)!.push(file);
                }
                for (const [folder, files] of packs) {
                    const parts = files.map((f) => fs.readFileSync(path.join(publicDir, f)));
                    const source = Buffer.concat(parts);
                    const hash = crypto.createHash("sha256").update(source).digest("hex").slice(0, 8);
                    const fileName = `assets/sounds-${folder}-${hash}.bin`;
                    this.emitFile({ type: "asset", fileName, source });
                    let start = 0;
                    files.forEach((f, i) => {
                        sounds[f] = [fileName, start, parts[i].length];
                        start += parts[i].length;
                    });
                }
            }
            return `export default JSON.parse('${JSON.stringify(sounds)}');`;
        },
    };
}
