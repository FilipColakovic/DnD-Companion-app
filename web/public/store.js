import * as rules from "./rules.js";

let prefix = "dndcompanion.v1.";
let changed;
export function connect(account, onChange) {
    prefix = "dndcompanion.cloud." + account + ".";
    changed = onChange;
}
export const cloud = () => !!changed;
export const belongs = (key) => key?.startsWith(prefix);
export const read = (id) => JSON.parse(localStorage.getItem(prefix + id));
export function cache(id, record) {
    if (record) localStorage.setItem(prefix + id, JSON.stringify(record));
    else localStorage.removeItem(prefix + id);
}
const abilities = ["STR", "DEX", "CON", "INT", "WIS", "CHA"];

export function load(file) {
    const cls = file?.classes?.[0];
    const scores = abilities.map((key) => file?.abilities?.[key]);
    if (
        file?.format !== "dndcompanion.character" ||
        file.version !== 1 ||
        !Array.isArray(file.classes) ||
        file.classes.length !== 1 ||
        !["SORCERER", "FIGHTER"].includes(cls?.classId) ||
        cls.level !== file.level ||
        !Number.isInteger(file.level) ||
        !Array.isArray(file.spells) ||
        !file.spells.every((s) => typeof s === "string") ||
        new Set(file.spells).size !== file.spells.length ||
        !scores.every((n) => Number.isInteger(n) && n >= 1 && n <= 30) ||
        file.charisma !== scores[5] ||
        ![file.name, file.species, file.subclass, file.play, cls.subclass].every((s) => typeof s === "string")
    ) {
        throw new Error("Choose a version 1 DnD Companion character JSON file.");
    }
    rules.loadCharacter(
        file.name,
        [cls.classId, cls.level, cls.subclass].join(":"),
        file.species,
        file.subclass,
        file.spells,
        scores,
        file.play,
    );
}

export function entries() {
    return Object.keys(localStorage)
        .filter(belongs)
        .map((k) => JSON.parse(localStorage.getItem(k)));
}

export function records() {
    return entries()
        .filter((r) => !r.deleted)
        .sort((a, b) => b.played - a.played);
}

export function write(record, changes) {
    const latest = read(record.id);
    if (latest?.revision !== record.revision) {
        throw new Error("This character changed in another tab. Export your work and reload.");
    }
    const next = { ...record, ...changes, revision: crypto.randomUUID() };
    if (changed) {
        next.base = latest?.base ?? null;
        next.sending = latest?.sending;
    }
    cache(record.id, next);
    changed?.();
    return next;
}

export function opened(record) {
    if (!changed) return write(record, { played: Date.now() });
    // Opening the same save on two devices must not cause an edit conflict.
    const latest = read(record.id);
    if (latest?.revision !== record.revision) throw Error("Character changed. Reopen it.");
    const next = { ...latest, played: Date.now() };
    cache(record.id, next);
    return next;
}

export function save(record) {
    return write(record, { file: rules.saveCharacter(), stats: rules.summary() });
}

export function insert(campaign = "") {
    return save({ id: crypto.randomUUID(), campaign, played: Date.now(), locked: false, archived: false });
}

export function remove(record) {
    if (read(record.id)?.revision !== record.revision) {
        throw new Error("The character changed. Reload before deleting.");
    }
    if (changed) write(record, { deleted: true, file: undefined, stats: undefined, campaign: undefined });
    else cache(record.id, null);
}

export function download(file) {
    const link = document.createElement("a");
    link.download = file.name.replace(/[^\p{L}\p{N} _-]/gu, "_") + ".json";
    link.href = URL.createObjectURL(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
