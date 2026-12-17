import { execSync } from "node:child_process";

export let GIT_VERSION = process.env.VERCEL_GIT_COMMIT_SHA
    || process.env.WORKERS_CI_COMMIT_SHA
    || "Unknown";
if (GIT_VERSION === "Unknown") {
    try {
        GIT_VERSION = execSync("git rev-parse HEAD").toString().trim();
    } catch (error) {
        console.error(`Failed to parse git revision: `, error);
    }
}
