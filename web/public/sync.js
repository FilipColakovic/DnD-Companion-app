import * as store from "./store.js";

export const endpoint = document.documentElement.dataset.sync;
const indicator = document.querySelector("#sync");
const interval = 12000;
let account,
    timer,
    running = false,
    queued = false,
    callbacks;

function status(text, state = "") {
    indicator.hidden = false;
    indicator.textContent = text;
    indicator.dataset.state = state;
}
async function request(path = "", body) {
    const headers = account ? { "X-Companion-Account": account } : {};
    if (body) headers["Content-Type"] = "application/json";
    const response = await fetch(endpoint + path, {
        method: body ? "PUT" : "GET",
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
        headers,
        signal: AbortSignal.timeout(12000),
        body: body ? JSON.stringify(body) : undefined,
    });
    if (response.status === 401 || response.status === 403) throw Error("Sign in again");
    if (response.status === 409) return null;
    if (response.status === 413) throw Error("Save too large");
    if (!response.ok) throw Error("Sync failed");
    const result = await response.json();
    if (!path && !body && (!/^[a-f0-9]{64}$/.test(result.account) || !Array.isArray(result.entries))) {
        throw Error("Sync failed");
    }
    if (result.account && account && result.account !== account) throw Error("Sign in again");
    return result;
}

function schedule(delay = 0) {
    clearTimeout(timer);
    timer = setTimeout(sync, delay);
}
function edited() {
    status("Pending", "pending");
    schedule(300);
}
function acknowledge(id, revision) {
    const latest = store.read(id);
    if (!latest || latest.sending !== revision) return;
    if (latest.deleted && latest.revision === revision) store.cache(id, null);
    else store.cache(id, { ...latest, base: revision, sending: undefined });
}

async function push(local) {
    const { id, revision, base, sending, deleted, ...fields } = local;
    // Keep the in-flight revision across a lost response or page close.
    store.cache(id, { ...local, sending: revision });
    const result = await request("", {
        id,
        revision,
        base,
        data: deleted ? null : { id, revision, ...fields },
    });
    if (!result) {
        queued = true;
        return;
    }
    if (result.revision !== revision) throw Error("Sync failed");
    acknowledge(id, revision);
}

async function reconcile(index) {
    const remote = new Map(index.map((row) => [row.id, row]));
    const ids = new Set([...remote.keys(), ...store.entries().map((r) => r.id)]);
    let deferred = false;
    let failed;
    for (const id of ids) {
        const row = remote.get(id);
        let local = store.read(id);
        if (row && local?.sending === row.revision) {
            acknowledge(id, row.revision);
            local = store.read(id);
        }
        if (!local && row?.deleted) continue;
        if (local && local.revision === row?.revision) continue;
        if (local && local.base === (row?.revision ?? null)) {
            try {
                await push(local);
            } catch (e) {
                if (!["Save too large", "Sync failed"].includes(e.message)) throw e;
                failed = e;
            }
            continue;
        }
        if (!row) {
            // A missing server row is not permission to discard or recreate a save.
            if (local) throw Error("Check save");
            continue;
        }
        if (!callbacks.canReplace(id)) {
            deferred = true;
            continue;
        }
        const update = row.deleted ? null : await request("?id=" + encodeURIComponent(id));
        if (update && (update.id !== id || update.revision !== row.revision)) {
            queued = true;
            continue;
        }
        if (store.read(id)?.revision !== local?.revision || !callbacks.canReplace(id)) {
            deferred = true;
            continue;
        }
        const incoming = update?.data ? { ...update.data, base: row.revision } : null;
        if (incoming && (incoming.id !== id || incoming.revision !== row.revision)) throw Error("Check save");
        let copy;
        const conflict = local && local.revision !== local.base;
        if (conflict && !local.deleted) {
            // Keep the offline version independently, even if the other device deleted the original.
            copy = {
                ...local,
                id: crypto.randomUUID(),
                revision: crypto.randomUUID(),
                base: null,
                sending: undefined,
                conflict: true,
            };
            store.cache(copy.id, copy);
            queued = true;
        }
        store.cache(id, incoming);
        callbacks.replace(id, incoming, copy, conflict);
    }
    if (failed) throw failed;
    return deferred;
}

async function sync() {
    if (running) {
        queued = true;
        return;
    }
    running = true;
    queued = false;
    try {
        const check = async () => reconcile((await request()).entries);
        // Tabs on one device share the same pending records. Serialize their network passes.
        const deferred = navigator.locks
            ? await navigator.locks.request("dnd-sync-" + account, check)
            : await check();
        const waiting = store.entries().some((r) => r.base !== r.revision);
        if (waiting || deferred || queued) status("Pending", "pending");
        else status("Synced", "ok");
    } catch (error) {
        const message = ["Sync failed", "Save too large", "Sign in again", "Check save"].includes(
            error.message,
        )
            ? error.message
            : "Offline";
        status(message, "error");
    } finally {
        running = false;
        schedule(queued ? 400 : interval);
    }
}
export async function connect(events) {
    if (!endpoint) return;
    status("Connecting");
    const index = await request();
    account = index.account;
    callbacks = events;
    store.connect(account, edited);
    indicator.onclick = () => {
        if (indicator.textContent === "Sign in again") location.assign("/");
        else schedule();
    };
    window.addEventListener("online", () => schedule());
    document.addEventListener("close", () => schedule(), true);
    document.addEventListener("focusout", (event) => {
        if (event.target.matches("input,textarea,select") && indicator.dataset.state === "pending")
            schedule(350);
    });
    window.addEventListener("focus", () => schedule());
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) schedule();
    });
    window.addEventListener("storage", (event) => {
        if (!store.belongs(event.key)) return;
        const record = JSON.parse(event.newValue || event.oldValue);
        callbacks.tab(record.id);
        schedule();
    });
    schedule();
}
