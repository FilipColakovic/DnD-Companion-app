import * as rules from "./rules.js";
import * as store from "./store.js";
import * as sync from "./sync.js";
import { roster, identityForm } from "./roster.js";
import { sheet, actions, choiceForm, updateChoices, featureForm, effects } from "./sheet.js";
import { spells, detail, feats, featInfo, metamagic } from "./library.js";
import { esc, btn, stats, row, icon, dice, select } from "./ui.js";

const $ = (s) => document.querySelector(s);
const app = $("#app"),
    modal = $("dialog"),
    status = $("#status"),
    upload = $("#upload");
const pages = ["Combat", "Magic", "Feats", "Spells", "Character"];
const titles = ["Cast & Combat", "Metamagic", "Feats", "Spell Library", "Character"];
const records = store.records;
const get = (id) => records().find((r) => r.id === id);
const reset = () => ({ query: "", tiers: new Set(), schools: new Set(), categories: new Set() });
let current,
    page,
    catalog,
    book,
    managing,
    timer,
    filters = reset(),
    log = [];
let group = "All",
    tag = "",
    dirty = false;

function notify(message, error = false) {
    clearTimeout(timer);
    const target = modal.open ? $("#feedback") : status;
    target.textContent = message;
    target.className = error ? "error" : "";
    target.hidden = false;
    timer = setTimeout(() => (target.hidden = true), 4500);
}
function report(error) {
    console.error(error);
    notify(error.message || "Unable to complete that action.", true);
}
function dialog(title, html) {
    status.hidden = true;
    modal.innerHTML = `<div class="heading"><h2 id="modalTitle">${esc(title)}</h2>${btn("Close", "close")}</div>
        <div class="content">${html}</div><div role="status" id="feedback" hidden></div>`;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
}
// Span just the measured height so each next panel takes the shorter column.
const panelSizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
        target.style.gridRowEnd = "span " + (target.offsetHeight + 16);
    }
});
function render() {
    const body = () => {
        if (!current) return roster(records(), group, filters.query, tag);
        const s = rules.summary();
        const title = titles[pages.indexOf(page)];
        const nav = pages
            .map((p, i) =>
                p === "Magic" && s.type !== "Sorcerer"
                    ? ""
                    : `
            <button type="button" class="${p === page ? "yellow" : ""}" data-do="page" data-key="${p}" aria-label="${titles[i]}" ${p === page ? 'aria-current="page"' : ""}>
                ${icon(i)}<span>${p === "Character" ? "Sheet" : p === "Combat" ? p : titles[i]}</span>${p === "Character" && s.pending ? '<b class="alert">!</b>' : ""}
            </button>`,
            )
            .join("");
        const view = () => {
            switch (page) {
                case "Character":
                    return sheet(s, rules.saveCharacter(), catalog);
                case "Feats":
                    return feats(catalog, filters, s);
                case "Spells":
                    return spells(false, book, filters);
                case "Magic":
                    return metamagic(catalog);
                case "Combat":
                    return (
                        actions(s, dice(log)) +
                        (s.type === "Sorcerer" || rules.library().spells.length
                            ? "<h2>Prepared spells</h2>" + spells(true, book, filters)
                            : "")
                    );
            }
        };
        return `<div class="dashboard"><aside>
            <div class="heading"><h2>${esc(s.name)}</h2><small>Level ${s.level}</small></div><p>${esc(s.species)} · ${esc(s.type)}</p>
            ${stats(s, true)}
            ${s.slots.length ? `<div class="slots">${s.slots.map((t) => `<span>L${t.level} <b>${t.left}/${t.max}</b></span>`).join("")}</div>` : ""}
            ${effects(s)}<nav>${nav}</nav>
            <details class="saves"><summary>${current.locked ? "Protected save" : "Save options"}</summary>
            ${row(btn("Characters", "home") + btn(current.locked ? "Unlock" : "Lock save", "lock", "", current.locked ? "yellow" : "") + btn("Export", "download"))}
            <small>${current.locked ? "Protected · changes discarded on exit" : dirty ? "Unsaved · export a backup" : store.cloud() ? "Auto-sync enabled" : "Saved in this browser"}</small>
            ${current.locked ? btn("Restore saved", "restore") : ""}</details>
        </aside><div class="workspace"><div class="heading"><h1>${title}</h1>
            ${s.pending ? btn(s.pending + " pending", "pending", "Character", "yellow") : ""}</div>${view()}</div></div>`;
    };
    const expanded = new Set(
        [...document.querySelectorAll("main details[open]")].map(
            (d) => d.querySelector("summary").textContent,
        ),
    );
    const y = scrollY;
    const toggles = new Map(
        [...document.querySelectorAll("main [name=flag],main [name=circumstance]")].map((el) => [
            el.value,
            el.checked,
        ]),
    );
    const amount = $("[name=amount]")?.value;
    const active = document.activeElement;
    const focusIndex = Array.from(app.querySelectorAll("button,input,textarea,select")).indexOf(active);
    const offset = app.querySelector("aside")?.scrollTop || 0;
    panelSizes.disconnect();
    app.innerHTML = body();
    app.querySelectorAll(".combat-panels > .panel").forEach((panel) => {
        panel.style.gridRowEnd = "span " + (panel.offsetHeight + 16);
        panelSizes.observe(panel, { box: "border-box" });
    });
    document.title = "DnD Companion · " + (current ? titles[pages.indexOf(page)] : "Characters");
    document.body.classList.toggle("playing", !!current);
    document
        .querySelectorAll("main details")
        .forEach((d, i) => (d.open = expanded.has(d.querySelector("summary").textContent)));
    if (current) app.querySelector("aside").scrollTop = offset;
    if (amount && $("[name=amount]")) $("[name=amount]").value = amount;
    app.querySelectorAll("[name=flag],[name=circumstance]").forEach((el) => {
        if (toggles.has(el.value)) el.checked = toggles.get(el.value);
    });
    const target = app.querySelectorAll("button,input,textarea,select")[focusIndex];
    if (
        target &&
        target.name === active.name &&
        target.dataset.do === active.dataset.do &&
        target.dataset.key === active.dataset.key
    )
        target.focus({ preventScroll: true });
    scrollTo(0, y);
}
function navigate(next) {
    status.hidden = true;
    page = next;
    filters = reset();
    render();
    app.querySelector("h1")?.setAttribute("tabindex", "-1");
    app.querySelector("h1")?.focus({ preventScroll: true });
    scrollTo(0, 0);
}
function openCharacter(record, fresh = false) {
    store.load(record.file);
    current = store.opened(record);
    log = [];
    dirty = false;
    navigate(fresh ? "Character" : "Combat");
}
function home() {
    if (dirty) current = store.save(current);
    current = null;
    group = "All";
    tag = "";
    navigate("");
}
function remember(line) {
    if (!line) return;
    log = [line, ...log].slice(0, 50);
    notify(line);
}
function run(action, key = "", value = "", options = [], defer = false) {
    const result = rules.run(action, String(key), String(value), options);
    if (!current.locked) {
        dirty = true;
        try {
            current = store.save(current);
            dirty = false;
        } catch (error) {
            render();
            throw error;
        }
    }
    modal.close();
    remember(result);
    if (defer) {
        const previous = app.firstElementChild;
        setTimeout(() => {
            if (previous.isConnected) render();
        }, 0);
    } else render();
}
function spellWindow(id, combat, source, slot, mods) {
    dialog(id, detail(book.get(id), rules.summary(), combat, source, slot, mods));
}
function manage(id) {
    managing = id;
    dialog(id ? "Manage character" : "Create character", identityForm(id ? get(id) : null));
}
function d20(bonus, advantage) {
    const rolls = Array.from({ length: advantage ? 2 : 1 }, () => 1 + Math.floor(Math.random() * 20));
    const total = Math.max(...rolls) + bonus;
    return { total, text: `[${rolls.join(", ")}] ${bonus >= 0 ? "+" : ""}${bonus} = ${total}` };
}
function damage(action, value) {
    const s = rules.summary();
    const amount = action === "hp" ? s.hp - Number(value) : Number(value);
    if (!s.focus || amount <= 0) return run(action, "", value);
    const con = rules.sheetView().abilities.find((a) => a.id === "CON");
    const bonus = Math.floor((con.score - 10) / 2) + (con.save ? s.pb : 0);
    const dc = Math.min(30, Math.max(10, Math.floor(amount / 2)));
    const advantage = rules.features().feats.some((f) => f.active && f.name === "War Caster");
    dialog(
        "Constitution saving throw",
        `<form id="conSave"><p>${esc(s.focus)} · ${amount} damage · DC ${dc}</p>
        <p>Save modifier ${bonus >= 0 ? "+" : ""}${bonus}. Enter your total or roll here. Cancelling leaves HP unchanged.</p>
        <label>Save total<input name="total" type="number" required></label>
        <label class="check"><input name="advantage" type="checkbox" ${advantage ? "checked" : ""}>Advantage</label>
        ${btn("Roll save", "rollSave")}<output></output><button class="yellow">Apply damage</button></form>`,
    );
    Object.assign($("#conSave").dataset, { action, value, bonus, dc });
}
function handle(action, key) {
    switch (action) {
        case "array": {
            const button = $('[data-do="array"][data-key="' + key + '"]');
            const chosen = button.classList.contains("yellow");
            document
                .querySelectorAll('[data-do="array"]')
                .forEach((el) => el.classList.toggle("yellow", !chosen && el === button));
            return;
        }
        case "rollSave": {
            const form = $("#conSave");
            const roll = d20(Number(form.dataset.bonus), form.elements.advantage.checked);
            form.elements.total.value = roll.total;
            form.querySelector("output").value = roll.text;
            return;
        }
        case "spellAttack": {
            const source = $("#cast").elements.source.value;
            const info = rules.dossier(key, source, book.get(key).level);
            const roll = d20(info.mod + rules.summary().pb, info.innate);
            return remember(key + " attack " + (info.innate ? "with advantage " : "") + roll.text);
        }
        case "close":
            return modal.close();
        case "home":
            return home();
        case "new":
            return manage();
        case "manage":
            return manage(key);
        case "open":
            return openCharacter(get(key));
        case "import":
            upload.value = "";
            return upload.click();
        case "export":
            return store.download(get(key).file);
        case "download":
            return store.download(rules.saveCharacter());
        case "delete":
            return dialog(
                "Delete permanently?",
                `<p>Delete ${esc(get(key).file.name)} from ${store.cloud() ? "all synced devices" : "this browser"}? This cannot be undone.</p>${btn("Delete permanently", "confirmDelete", key, "red")}`,
            );
        case "confirmDelete":
            store.remove(get(key));
            modal.close();
            tag = "";
            break;
        case "copy": {
            const r = get(key);
            store.load(r.file);
            rules.run("name", "", r.file.name.slice(0, 55) + " Copy", []);
            store.insert(r.campaign);
            modal.close();
            return home();
        }
        case "archive": {
            const r = get(key);
            store.write(r, { archived: !r.archived });
            modal.close();
            tag = "";
            break;
        }
        case "group":
            group = key;
            break;
        case "page":
            return navigate(key);
        case "pending":
            navigate("Character");
            $("#decisions").scrollIntoView();
            return;
        case "lock":
            current = store.write(current, {
                locked: !current.locked,
                file: rules.saveCharacter(),
                stats: rules.summary(),
            });
            dirty = false;
            break;
        case "restore":
            store.load(current.file);
            log = [];
            break;
        case "book":
            filters = reset();
            filters.backgrounds = key === "backgrounds";
            break;
        case "categories":
        case "tiers":
        case "schools": {
            const chosen = filters[action];
            if (key === "All") chosen.clear();
            else if (!chosen.delete(key)) chosen.add(key);
            break;
        }
        case "setBackground":
            return run("background", "", rules.summary().background === key ? "" : key);
        case "choiceForm": {
            const choice = rules.sheetView().choices[key];
            dialog(choice.title, choiceForm(choice));
            return updateChoices($("#choices"));
        }
        case "featInfo":
            return dialog(key, featInfo(catalog.feats.find((f) => f.name === key)));
        case "classForm":
        case "featForm": {
            const features = rules.features();
            const isClass = action === "classForm";
            const a = (isClass ? features.actions : features.uses).find((a) => String(a.id) === key);
            return dialog(a.label, featureForm(a, isClass, features.items));
        }
        case "spell":
        case "castForm":
            return spellWindow(key, action === "castForm");
        case "damage":
        case "healing": {
            const data = new FormData($("#cast"));
            const slot = data.get("castSlot") || book.get(key).level;
            const result = rules.run(action, key, String(slot), [
                data.get("source"),
                data.get("critical") || "",
            ]);
            remember(result);
            break;
        }
        case "clear":
            log = [];
            break;
        case "skillRoll":
            return remember(
                rules.run(
                    action,
                    key,
                    "",
                    [...document.querySelectorAll("[name=circumstance]:checked")].map((c) => c.value),
                ),
            );
        case "die":
            remember("d" + key + " · " + (Math.floor(Math.random() * Number(key)) + 1));
            break;
        case "weapon":
            return run(
                "weapon",
                "",
                "",
                [...document.querySelectorAll("[name=flag]:checked")].map((c) => c.value),
            );
        case "hurt":
        case "heal": {
            const amount = $("[name=amount]");
            if (amount.reportValidity()) {
                const value = amount.value;
                amount.value = "";
                if (action === "hurt") damage(action, value);
                else run(action, "", value);
            }
            return;
        }
        default:
            return run(action, key);
    }
    render();
}

function submit(form) {
    const data = new FormData(form);
    const id = form.dataset.id;
    switch (form.id) {
        case "conSave": {
            const { action, value, dc } = form.dataset;
            const failed = Number(data.get("total")) < Number(dc);
            return run("conDamage", action, value, [failed ? "fail" : "pass"]);
        }
        case "identity": {
            const label = data.get("label").trim(),
                campaign = data.get("tag").trim();
            if (managing) {
                const record = get(managing);
                store.load(record.file);
                rules.run("name", "", label, []);
                store.save({ ...record, campaign, conflict: false });
                tag = "";
                render();
            } else {
                rules.create(label, data.get("type"));
                openCharacter(store.insert(campaign), true);
            }
            modal.close();
            return;
        }
        case "choices":
            return run("choice", id, "", data.getAll("choice"));
        case "equip":
            return run("equip", id, data.get("notes"));
        case "action":
            return run(
                form.dataset.action,
                form.dataset.key,
                data.get("total") || data.get("sides") || (form.dataset.action === "class" ? "0" : "6"),
                [data.get("dc") || data.get("item") || (form.dataset.action === "class" ? "0" : "")],
            );
        case "cast":
            if (
                book.get(id).details.concentration &&
                rules.summary().focus &&
                !confirm(
                    "Casting " + id + " will end concentration on " + rules.summary().focus + ". Continue?",
                )
            )
                return;
            return run("cast", id, data.get("castSlot") || book.get(id).level, [
                data.get("source"),
                ...data.getAll("mod"),
            ]);
    }
}

function change(el) {
    const { name, value } = el;
    if (name === "display") {
        localStorage.setItem("combat." + value, el.checked ? "on" : "off");
        return render();
    }
    if (name === "hp" && el.reportValidity() && Number(value) < rules.summary().hp && rules.summary().focus) {
        el.value = rules.summary().hp;
        return damage("hp", value);
    }
    if (name === "choice") return updateChoices(el.form);
    if (name === "source" || name === "castSlot") {
        const data = new FormData(el.form),
            id = el.form.dataset.id;
        const pos = modal.scrollTop;
        spellWindow(
            id,
            true,
            data.get("source"),
            Number((data.get("source") === "Spell slot" && data.get("castSlot")) || book.get(id).level),
            data.getAll("mod"),
        );
        modal.scrollTop = pos;
        return;
    }
    if (name === "size") {
        localStorage.setItem("dnd-size", value);
        return resize();
    }
    if (el.closest("dialog")) return;
    if (name === "campaign") tag = value;
    else if (name === "filter") filters[value] = el.checked;
    else if (
        [
            "name",
            "level",
            "species",
            "subclass",
            "background",
            "ability",
            "hp",
            "max",
            "field",
            "gear",
            "note",
            "points",
            "slot",
        ].includes(name)
    ) {
        if (!el.reportValidity()) return;
        return run(name, el.dataset.key, value, [], el.matches("input,textarea"));
    } else return;
    render();
}

function resize() {
    const size = Number(localStorage.getItem("dnd-size"));
    document.documentElement.style.fontSize =
        { 90: "90%", 100: "100%", 115: "115%", 130: "130%" }[size] || "100%";
}

function canReplace(id) {
    if (modal.open || dirty || document.activeElement?.matches("input,textarea,select")) return false;
    return current?.id !== id || !current.locked;
}
function replace(id, incoming, copy, conflict) {
    if (current?.id === id) {
        const next = copy || incoming;
        if (!next) {
            home();
            notify("Character deleted on another device.");
            return;
        }
        store.load(next.file);
        current = next;
        render();
        notify(copy ? "Both edits saved. You are using the conflict copy." : "Updated from another device.");
    } else if (!current) render();
    if (conflict && !copy && incoming) notify("Deletion cancelled. Another device changed this character.");
    else if (copy && !current) notify("Both edits saved. Review the conflict copy.");
}
function refreshTab(id) {
    const saved = get(id);
    if (current?.id === id && current.revision === saved?.revision) return;
    if (canReplace(id)) replace(id, saved);
}

async function start() {
    const response = await fetch("./spells.json");
    if (!response.ok) throw new Error("Cannot load spell catalog.");
    const spells = await response.json();
    spells.forEach(rules.registerSpell);
    book = new Map(spells.map((sp) => [sp.name, sp]));
    catalog = rules.catalogs();
    resize();
    if (sync.endpoint) {
        $("#storage").textContent = "Private ChatGPT sync";
        try {
            await sync.connect({ canReplace, replace, tab: refreshTab });
        } catch {
            app.innerHTML =
                '<section class="panel"><h2>Cannot verify your account</h2><p>Check your connection and sign in to access your characters.</p><a target="_top" href="/">Reconnect</a></section>';
            $("#sync").hidden = true;
            return;
        }
    }
    render();
    $("#home").onclick = () => {
        try {
            home();
        } catch (e) {
            report(e);
        }
    };
    $("#prefs").onclick = () =>
        dialog(
            "Display settings",
            select(
                "size",
                "Text size",
                [90, 100, 115, 130].map((n) => ({ id: String(n), label: n + "%" })),
                localStorage.getItem("dnd-size") || "100",
            ) +
                (store.cloud()
                    ? "<p>Saves sync to your ChatGPT account on this site. Pending edits retry automatically. Wait for Synced before switching devices. Protected experiments stay on this device. If two edits overlap, review the conflict copy in Characters.</p>"
                    : "<p>Saves stay in this browser on this device. Use Export to keep a backup.</p>"),
        );
    document.addEventListener("click", (event) => {
        const ability = event.target.closest("[data-ability]");
        const selected = $('[data-do="array"].yellow');
        if (ability && selected) {
            event.preventDefault();
            return run("ability", ability.dataset.ability, selected.dataset.key);
        }
        const target = event.target.closest("[data-do]");
        if (target)
            try {
                handle(target.dataset.do, target.dataset.key);
            } catch (e) {
                report(e);
            }
    });
    document.addEventListener("submit", (event) => {
        event.preventDefault();
        try {
            submit(event.target);
        } catch (e) {
            report(e);
        }
    });
    document.addEventListener("change", (event) => {
        try {
            change(event.target);
        } catch (e) {
            report(e);
        }
    });
    document.addEventListener("input", (event) => {
        if (event.target.name !== "query") return;
        filters.query = event.target.value;
        const pos = event.target.selectionStart;
        render();
        const el = $("[name=query]");
        el.focus({ preventScroll: true });
        el.setSelectionRange(pos, pos);
    });
    upload.onchange = async () => {
        const file = upload.files[0];
        if (!file) return;
        try {
            if (file.size > 4000000) throw new Error("File exceeds 4 MB.");
            const parsed = JSON.parse(await file.text());
            if (current) throw new Error("Return to Characters before importing.");
            store.load(parsed);
            store.insert();
            home();
            notify("Character imported.");
        } catch (e) {
            report(e);
        }
    };
    window.addEventListener("beforeunload", (event) => {
        if (dirty) {
            event.preventDefault();
            event.returnValue = true;
        }
    });
}
start().catch((e) => {
    app.textContent = "Unable to open the roster. Allow browser storage and reload.";
    report(e);
});
