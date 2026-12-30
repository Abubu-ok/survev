import { and, desc, eq, isNotNull } from "drizzle-orm";
import { type Context, Hono } from "hono";
import { randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { checkForBadWords } from "../../../utils/badWords.ts";
import { server } from "../../apiServer.ts";
import { createSession, invalidateSession, validateSessionToken } from "../../auth/index.ts";
import { bearerToken, databaseEnabledMiddleware, rateLimitMiddleware, validateParams } from "../../auth/middleware.ts";
import { db } from "../../db/index.ts";
import { matchDataTable, usersTable } from "../../db/schema.ts";
import { replayStore } from "../../replayStore.ts";
import { createNewUser, generateId, sanitizeSlug } from "./auth/authUtils.ts";

/**
 * Accounts made in the game itself, with a name and a password (besides Discord and Google). The client keeps the
 * session token it's given and sends it as "Authorization: Bearer <token>": the site and this server are on
 * different domains, where browsers don't send cookies.
 */

const zCredentials = z.object({
    username: z
        .string()
        .trim()
        .min(3)
        .max(16)
        .regex(/^[A-Za-z0-9 _.-]+$/),
    password: z.string().min(6).max(128),
});

/** password accounts' auth ids start with this (Discord's and Google's are their own ids) */
const AUTH_PREFIX = "pw:";

function hashPassword(password: string, salt = randomBytes(16)): Promise<string> {
    return new Promise((resolve, reject) => {
        scrypt(password, salt, 32, (err, key) => {
            if (err) reject(err);
            else resolve(`${salt.toString("hex")}:${key.toString("hex")}`);
        });
    });
}

async function checkPassword(password: string, stored: string) {
    const [salt, hash] = stored.split(":");
    if (!salt || !hash) return false;
    const again = (await hashPassword(password, Buffer.from(salt, "hex"))).split(":")[1];
    const a = Buffer.from(again, "hex");
    const b = Buffer.from(hash, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
}

async function newSession(userId: string) {
    const token = randomUUID();
    await createSession(token, userId);
    return token;
}

async function userOf(c: Context) {
    const token = bearerToken(c);
    if (!token) return null;
    const { user, session } = await validateSessionToken(token);
    return user && session ? { user, session } : null;
}

export const AccountRouter = new Hono()
    .use(databaseEnabledMiddleware)
    .post("/register", rateLimitMiddleware(5, 60 * 1000), validateParams(zCredentials), async (c) => {
        const { username, password } = c.req.valid("json");
        if (checkForBadWords(username)) return c.json({ error: "That name isn't allowed" }, 400);
        const slug = sanitizeSlug(username);
        const authId = `${AUTH_PREFIX}${username.toLowerCase()}`;
        const taken = await db.query.usersTable.findFirst({
            where: eq(usersTable.authId, authId),
            columns: { id: true },
        });
        const slugTaken = await db.query.usersTable.findFirst({
            where: eq(usersTable.slug, slug),
            columns: { id: true },
        });
        if (taken || slugTaken) return c.json({ error: "That name is taken" }, 409);

        const id = generateId(15);
        await createNewUser({
            id,
            authId,
            slug,
            username,
            usernameSet: true,
            linked: true,
            passwordHash: await hashPassword(password),
        });
        server.logger.info(`New account: ${username}`);
        return c.json({ token: await newSession(id), username }, 200);
    })
    .post("/login", rateLimitMiddleware(10, 60 * 1000), validateParams(zCredentials), async (c) => {
        const { username, password } = c.req.valid("json");
        const user = await db.query.usersTable.findFirst({
            where: and(
                eq(usersTable.authId, `${AUTH_PREFIX}${username.toLowerCase()}`),
                isNotNull(usersTable.passwordHash),
            ),
        });
        if (!user || !(await checkPassword(password, user.passwordHash!))) {
            return c.json({ error: "Wrong name or password" }, 401);
        }
        if (user.banned) return c.json({ error: `Banned: ${user.banReason || "no reason given"}` }, 403);
        return c.json({ token: await newSession(user.id), username: user.username }, 200);
    })
    .post("/logout", async (c) => {
        const me = await userOf(c);
        if (me) await invalidateSession(me.session.id);
        return c.json({}, 200);
    })
    .get("/me", async (c) => {
        const me = await userOf(c);
        if (!me) return c.json({ error: "Not logged in" }, 401);
        return c.json({ username: me.user.username, slug: me.user.slug }, 200);
    })
    /** the matches they played (newest first) with everyone's stats and how they did, and the replay if it's kept */
    .get("/replays", async (c) => {
        const me = await userOf(c);
        if (!me) return c.json({ error: "Not logged in" }, 401);
        const games = await db
            .select({
                gameId: matchDataTable.gameId,
                playerId: matchDataTable.playerId,
                rank: matchDataTable.rank,
                kills: matchDataTable.kills,
                createdAt: matchDataTable.createdAt,
            })
            .from(matchDataTable)
            .where(eq(matchDataTable.userId, me.user.id))
            .orderBy(desc(matchDataTable.createdAt))
            .limit(200);
        const infos = await replayStore.infoFor(games.map((g) => g.gameId));
        const byId = new Map(infos.map((i) => [i.gameId, i]));
        return c.json(
            {
                replays: games
                    .filter((g) => byId.has(g.gameId))
                    .map((g) => ({ ...byId.get(g.gameId)!, rank: g.rank, kills: g.kills, playerId: g.playerId })),
            },
            200,
        );
    });

const GAME_ID = /^[\w-]{6,64}$/;

/** Replays are for anyone to watch: the newest are listed (see the client's Replays page), with their stats. */
export const ReplayRouter = new Hono()
    .get("/recent", async (c) => {
        const limit = Math.min(Math.max(Number(c.req.query("limit")) || 30, 1), 100);
        return c.json({ replays: await replayStore.recent(limit, c.req.query("all") !== "1") }, 200);
    })
    /** a match's stats board (kept after its replay isn't) */
    .get("/:gameId/info", async (c) => {
        const gameId = c.req.param("gameId");
        if (!GAME_ID.test(gameId)) return c.json({ error: "Bad id" }, 400);
        const [info] = await replayStore.infoFor([gameId]);
        if (!info) return c.json({ error: "not_found" }, 404);
        return c.json(info, 200);
    })
    .get("/:gameId", async (c) => {
        const gameId = c.req.param("gameId");
        if (!GAME_ID.test(gameId)) return c.json({ error: "Bad id" }, 400);
        const data = await replayStore.get(gameId);
        if (!data) return c.json({ error: "not_found" }, 404);
        return c.body(data as Uint8Array<ArrayBuffer>, 200, {
            "Content-Type": "application/octet-stream",
            "Cache-Control": "public, max-age=86400, immutable",
        });
    });
