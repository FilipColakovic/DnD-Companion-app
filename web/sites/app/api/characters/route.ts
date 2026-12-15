import { env } from "cloudflare:workers";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";

export const dynamic = "force-dynamic";
const uuid = z.string().uuid();
const level = z.number().int().min(1).max(20);
const score = z.number().int().min(1).max(30);
const character = z.object({
    id: uuid,
    revision: uuid,
    campaign: z.string().max(60),
    played: z.number().int().nonnegative(),
    locked: z.boolean(),
    archived: z.boolean(),
    conflict: z.boolean().optional(),
    file: z.object({
        format: z.literal("dndcompanion.character"),
        version: z.literal(1),
        name: z.string(),
        level,
        charisma: score,
        species: z.string(),
        subclass: z.string(),
        classes: z
            .array(z.object({ classId: z.enum(["FIGHTER", "SORCERER"]), level, subclass: z.string() }))
            .length(1),
        spells: z.array(z.string()),
        play: z.string(),
        abilities: z.object({ STR: score, DEX: score, CON: score, INT: score, WIS: score, CHA: score }),
    }),
    stats: z
        .object({
            name: z.string(),
            type: z.enum(["Sorcerer", "Fighter"]),
            level,
            hp: z.number(),
            max: z.number(),
            ac: z.number(),
            speed: z.number(),
            dc: z.number(),
            species: z.string(),
            subclass: z.string(),
            background: z.string(),
            resources: z.array(z.object({ left: z.number(), max: z.number() }).passthrough()).min(1),
        })
        .passthrough(),
});
const change = z.object({ id: uuid, revision: uuid, base: uuid.nullable(), data: character.nullable() });
function reply(body: unknown, status = 200) {
    return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function identity() {
    const user = await getChatGPTUser();
    if (!user) return null;
    // Do not expose the Sites identifier or email to the browser.
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(user.userId));
    return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, "0")).join("");
}

export async function GET(request: Request) {
    const owner = await identity();
    if (!owner) return reply({}, 401);
    if (!env.DB) return reply({}, 503);
    const id = new URL(request.url).searchParams.get("id");
    if (id !== null) {
        if (request.headers.get("X-Companion-Account") !== owner) return reply({}, 403);
        if (!uuid.safeParse(id).success) return reply({}, 400);
        const row = await env.DB.prepare("SELECT revision, payload FROM characters WHERE owner=? AND id=?")
            .bind(owner, id)
            .first<{ revision: string; payload: string | null }>();
        if (!row) return reply({}, 404);
        return reply({ id, revision: row.revision, data: row.payload ? JSON.parse(row.payload) : null });
    }
    const { results } = await env.DB.prepare(
        "SELECT id, revision, payload IS NULL AS deleted FROM characters WHERE owner=?",
    )
        .bind(owner)
        .all();
    return reply({ account: owner, entries: results });
}

export async function PUT(request: Request) {
    const owner = await identity();
    if (!owner) return reply({}, 401);
    if (request.headers.get("X-Companion-Account") !== owner) return reply({}, 403);
    if (!env.DB) return reply({}, 503);
    if (request.headers.get("content-type") !== "application/json") return reply({}, 415);
    if (Number(request.headers.get("content-length")) > 1800000) return reply({}, 413);
    const body = await request.arrayBuffer();
    if (body.byteLength > 1800000) return reply({}, 413);
    let parsed;
    try {
        parsed = change.safeParse(JSON.parse(new TextDecoder().decode(body)));
    } catch {
        return reply({}, 400);
    }
    if (!parsed.success) return reply({}, 400);
    const { id, revision, base, data } = parsed.data;
    if (
        revision === base ||
        (data &&
            (data.id !== id ||
                data.revision !== revision ||
                data.file.level !== data.file.classes[0].level ||
                data.file.abilities.CHA !== data.file.charisma))
    ) {
        return reply({}, 400);
    }
    const payload = data ? JSON.stringify(data) : null;
    // Compare and write in one SQL statement, including the first write.
    const statement =
        base === null
            ? env.DB.prepare(
                  "INSERT INTO characters(owner,id,revision,payload) VALUES(?,?,?,?) ON CONFLICT(owner,id) DO NOTHING",
              ).bind(owner, id, revision, payload)
            : env.DB.prepare(
                  "UPDATE characters SET revision=?,payload=? WHERE owner=? AND id=? AND revision=? AND payload IS NOT NULL",
              ).bind(revision, payload, owner, id, base);
    const result = await statement.run();
    return result.meta.changes === 1 ? reply({ revision }) : reply({}, 409);
}
