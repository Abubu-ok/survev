import { migrate } from "drizzle-orm/node-postgres/migrator";
import fs from "node:fs";
import path from "node:path";
import { Config } from "../../config.ts";
import { server } from "../apiServer.ts";
import { db } from "./index.ts";

/**
 * Brings the database's tables up to date when the API server starts (a new database gets them all), so turning
 * accounts on is only a matter of pointing the server at a PostgreSQL database (see docker/start.sh).
 */
export async function migrateDatabase() {
    if (!Config.database.enabled) return;
    // (run from the server folder, built or not)
    const folder = [path.resolve("src/api/db/drizzle"), path.resolve("server/src/api/db/drizzle")].find((f) =>
        fs.existsSync(path.join(f, "meta", "_journal.json"))
    );
    if (!folder) {
        server.logger.warn("Database migrations not found, skipping");
        return;
    }
    try {
        await migrate(db, { migrationsFolder: folder });
        server.logger.info("Database is up to date");
    } catch (err) {
        server.logger.error("Failed to update the database:", err);
    }
}
