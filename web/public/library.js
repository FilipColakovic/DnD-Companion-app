import * as rules from "./rules.js";
import {
    esc,
    btn,
    tile,
    grid,
    panel,
    select,
    row,
    check,
    signed,
    filters,
    search,
    empty,
    icon,
} from "./ui.js";

const tier = (level) => (level ? "Level " + level : "Cantrip");
const schoolIcons = {
    Evocation: ["#b94320", "M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z"],
    Illusion: ["#7542b3", "M2 5q10 4 20 0v5q0 8-10 11Q2 18 2 10z M6 11l3 1m6 0 3-1M10 16h4"],
    Conjuration: ["#1567a8", "M12 2l10 10-10 10L2 12z M12 7v10M7 12h10"],
    Enchantment: ["#ad3267", "M12 21L3 11C-1 4 8 1 12 7c4-6 13-3 9 4z"],
    Abjuration: ["#137460", "M12 2l9 4v5q0 7-9 11Q3 18 3 11V6z"],
    Divination: ["#9b6407", "M2 12Q12 -2 22 12Q12 26 2 12z M9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0"],
    Necromancy: ["#565369", "M6 17a8 8 0 1 1 12 0v5H6z M8 11h1m6 0h1m-6 7v4m4-4v4"],
    Transmutation: ["#427529", "M3 8h18l-5-5M21 16H3l5 5"],
};
const equippedFirst = (a, b) => Number(b.active) - Number(a.active);
const featOrder = (a, b) =>
    equippedFirst(a, b) ||
    Number(b.manual) - Number(a.manual) ||
    Number(!a.active && !!a.reason) - Number(!b.active && !!b.reason) ||
    a.name.localeCompare(b.name, "en");
const within = (set, value) => !set.size || set.has(value);
const match = (str, q) => str.toLowerCase().includes(q.toLowerCase());
const prepared = (spell) => spell.selected && spell.available;
const spellOrder = (a, b) =>
    Number(prepared(b)) - Number(prepared(a)) || a.level - b.level || a.name.localeCompare(b.name, "en");

function spellCounts(lib, matches) {
    const over = lib.cantrips > lib.cantripLimit || lib.prepared > lib.preparedLimit;
    return `<div class="spell-counts" role="status">
        ${tile("Matching spells", matches, "dark")}
        ${tile("Cantrips", lib.cantrips + " / " + lib.cantripLimit, "butter")}
        ${tile("Prepared spells", lib.prepared + " / " + lib.preparedLimit, "yellow")}
        ${tile("Automatic spells", lib.automatic, "ice")}
        ${over ? '<strong class="error">Over limit — remove choices.</strong>' : ""}
    </div>`;
}

export function spells(combat, catalog, state) {
    const lib = rules.library();
    const available = lib.spells
        .map((sp) => ({ ...catalog.get(sp.name), ...sp }))
        .filter((sp) => !combat || prepared(sp));
    const tiers = [...new Set(available.map((sp) => tier(sp.level)))];
    const schools = [...new Set(available.map((sp) => sp.details.school))].sort();
    const filtered = available.filter(
        (sp) =>
            match(sp.name, state.query) &&
            within(state.tiers, tier(sp.level)) &&
            within(state.schools, sp.details.school) &&
            (!state.prepared || prepared(sp)) &&
            (!state.concentration || sp.details.concentration) &&
            (!state.ritual || sp.details.ritual) &&
            (!state.unlocked || sp.available),
    );
    const controls = `<section class="panel tools">${search(state.query, "Find a spell")}
        ${row(filters("tiers", tiers, state.tiers))}
        ${
            combat
                ? ""
                : `<details id="moreFilters"><summary>School &amp; properties</summary>
            ${row(filters("schools", schools, state.schools))}
            ${row(
                [
                    ["prepared", "Prepared"],
                    ["unlocked", "Available"],
                    ["concentration", "Concentration"],
                    ["ritual", "Ritual"],
                ]
                    .map(([key, title]) => check("filter", title, key, state[key]))
                    .join(""),
            )}
            </details>`
        }
        ${spellCounts(lib, filtered.length)}</section>`;
    const cards = filtered
        .sort(spellOrder)
        .map((sp) => {
            const d = sp.details;
            // The full reaction trigger and area remain in the spell details.
            const timing = d.castingTime.split(/[:,] which you take/)[0];
            const range = d.range.split(" (")[0].replace(" feet", " ft");
            const components = d.components.split(" (")[0].replaceAll(", ", ",");
            const label = sp.automatic
                ? "Always prepared"
                : sp.selected
                  ? "Unlearn"
                  : sp.available
                    ? "Learn"
                    : "Locked";
            const highlight = !combat && prepared(sp) ? (sp.automatic ? "automatic" : "learned") : "";
            const school = combat && schoolIcons[d.school];
            const mark = school
                ? `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${school[1]}"/></svg>`
                : "";
            return `<article class="panel spell ${sp.available ? highlight : "locked"}" ${school ? 'style="--school:' + school[0] + ';border-left:4px solid var(--school)"' : ""}>
            <button type="button" class="view" data-do="${combat ? "castForm" : "spell"}" data-key="${esc(sp.name)}">
                <b class="level ${sp.level ? "yellow" : ""}">${sp.level}</b>
                <strong>${mark}${esc(sp.name)}</strong>
                <small>${esc(d.school)}${d.concentration ? " · Concentration" : ""}${d.ritual ? " · Ritual" : ""}</small>
                <span class="strip"><span>${esc(timing)}</span><span>${esc(range)}</span><span>${esc(components)}</span></span>
            </button>
            ${combat ? "" : btn(label, "learn", sp.name, sp.selected ? "dark" : "yellow", sp.automatic || (!sp.available && !sp.selected))}
        </article>`;
        })
        .join("");
    const list = cards
        ? `<div class="spell-grid">${cards}</div>`
        : empty(available.length ? "No matching spells." : "No spells prepared yet.") +
          (combat ? btn("Spell Library", "page", "Spells", "yellow") : "");
    return controls + list;
}

export function detail(sp, s, combat, source = "", slot = sp.level, mods = []) {
    const d = sp.details;
    let info = rules.dossier(sp.name, source, slot);
    if (!source && info.sources.length) info = rules.dossier(sp.name, info.sources[0].id, slot);
    const lib = rules.library();
    const known = lib.spells.find((x) => x.name === sp.name);
    const attack = info.mod + s.pb;
    const sources = info.sources.map((o) => ({
        id: o.id,
        label:
            o.label +
            (!["Spell slot", "Cantrip"].includes(o.id) && o.left < 999 ? " · " + o.left + " left" : ""),
    }));
    const castSource = source || sources[0]?.id;
    const slots = s.slots
        .filter((t) => t.level >= sp.level)
        .map((t) => ({ id: t.level, label: "Level " + t.level + " · " + t.left + " left" }));
    const meta = rules.catalogs().meta.filter((m) => known.meta.includes(m.id) && lib.meta.includes(m.id));
    const controls =
        combat && sources.length
            ? `<form id="cast" data-id="${esc(sp.name)}">
        ${select("source", "Source", sources, castSource)}
        ${castSource === "Spell slot" ? select("castSlot", "Spell slot", slots, slot) : ""}
        ${meta.length ? row(meta.map((m) => check("mod", m.label + " · " + m.cost + " SP", m.id, mods.includes(m.id))).join("")) : ""}
        <button class="red">Cast ${esc(sp.name)}</button>
        ${sp.profile.attack ? btn("Roll spell attack", "spellAttack", sp.name) : ""}
        ${info.damage ? row(btn("Damage · " + info.damage, "damage", sp.name) + (sp.profile.attack ? check("critical", "Critical", "critical") : "")) : ""}
        ${info.heal ? btn("Roll healing", "healing", sp.name) : ""}
    </form>`
            : "";
    return `<small>${tier(sp.level)} · ${esc(d.school)}</small>
        <div class="fields">${tile("Casting", d.ritual && !d.castingTime.includes("Ritual") ? d.castingTime + " or Ritual" : d.castingTime) + tile("Range", info.range) + tile("Components", info.components) + tile("Duration", d.duration)}
        ${sp.profile.attack ? tile("Spell attack", signed(attack) + (info.innate ? " with advantage" : ""), "ice") : ""}
        ${sp.profile.saves.length ? tile(sp.profile.saves.join("/") + " save", "DC " + (8 + attack + Number(info.innate)), "butter") : ""}</div>
        ${controls}${spellRules(sp)}
        <small>${esc(d.source)}</small>`;
}

function inline(text) {
    return esc(text)
        .replace(/[*_]{2,3}([^*_]+)[*_]{2,3}/g, "<strong>$1</strong>")
        .replace(/[*_]([^*_]+)[*_]/g, "<em>$1</em>");
}

function rulesBody(text) {
    const lines = text.split("\n");
    const output = [];
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        if (line.startsWith("|") && lines[i + 1]?.startsWith("|---")) {
            const cells = (row) => row.slice(1, -1).split("|").map((cell) => inline(cell.trim()));
            const headers = cells(line);
            i++;
            const rows = [];
            while (lines[i + 1]?.startsWith("|")) {
                const [key, ...values] = cells(lines[++i]);
                rows.push(`<tr><th scope="row">${key}</th><td>${values.join("</td><td>")}</td></tr>`);
            }
            output.push(`<table><thead><tr>${headers.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead>
                <tbody>${rows.join("")}</tbody></table>`);
        } else if (line.startsWith("#### ")) {
            output.push(`<h4>${esc(line.slice(5))}</h4>`);
        } else {
            output.push(`<p>${inline(line).replace(/^([^:<]{1,40}): /, "<strong>$1:</strong> ")}</p>`);
        }
    }
    return output.join("");
}

export function spellRules({ level, details }) {
    const [description, block] = details.description.split("\n### ");
    const scaling = details.higherLevels
        ? `<h4>${level ? "At higher levels" : "Cantrip upgrade"}</h4>${rulesBody(details.higherLevels)}`
        : "";
    const [title, ...stats] = block?.split("\n") ?? [];
    const spirit = block
        ? `<section class="stat-block"><h3>${esc(title)}</h3>${rulesBody(stats.join("\n"))}</section>`
        : "";
    return `<div class="spell-rules">${rulesBody(description)}${scaling}${spirit}</div>`;
}

export function feats(catalog, state, s) {
    const statuses = rules.features().feats;
    const list = catalog.feats.map((f, i) => ({ ...f, ...statuses[i] }));
    const books = state.backgrounds;
    const tabs = row(
        btn("Feats", "book", "feats", books ? "" : "yellow") +
            btn("Backgrounds", "book", "backgrounds", books ? "yellow" : ""),
    );
    const controls = `<section class="panel tools">${tabs}${search(state.query, books ? "Find a background" : "Find a feat")}
        ${books ? "" : row(filters("categories", [...new Set(list.map((f) => f.category))], state.categories)) + row(check("filter", "Equipped", "equipped", state.equipped) + check("filter", "Available", "available", state.available))}
    </section>`;
    const cards = books
        ? catalog.backgrounds
              .filter((b) => match(b.name + " " + b.feat, state.query))
              .map((b) =>
                  panel(
                      b.name,
                      `<strong>${esc(b.feat)}</strong><p>${esc(b.skills.join(" · "))} · ${esc(b.tool)}</p><p>${esc(b.summary)}</p>
            ${btn(s.background === b.name ? "Remove" : "Select", "setBackground", b.name, "yellow")}`,
                      s.background === b.name ? "chosen" : "",
                  ),
              )
        : list
              .filter(
                  (f) =>
                      match([f.name, f.summary, f.prerequisite].join(" "), state.query) &&
                      within(state.categories, f.category) &&
                      (!state.equipped || f.active) &&
                      (!state.available || !f.reason),
              )
              .sort(featOrder)
              .map((f) =>
                  panel(
                      f.name,
                      `<small>${esc(f.category)} · ${esc(f.active ? "Equipped" : f.reason || "Available")}</small>
            <p>${esc(f.summary)}</p><strong>${esc(f.boost)}</strong>${row(
                btn("Details", "featInfo", f.name) +
                    (f.manual
                        ? btn("Remove", "remove", f.name)
                        : f.active
                          ? btn("Granted", "featInfo", f.name, "", true)
                          : btn("Equip", "featInfo", f.name, "yellow", !!f.reason)),
            )}`,
                      f.active ? "feat-card chosen" : "feat-card",
                  ),
              );
    return controls + (cards.length ? grid(cards.join("")) : empty("No matches."));
}

export function featInfo(f) {
    const status = rules.features().feats.find((a) => a.name === f.name);
    return `<small>${esc(f.category)} · ${esc(f.prerequisite || "No additional prerequisites")}</small>
        <p>${esc(f.summary)}</p><strong>${esc(f.boost)}</strong><p>${esc(status.reason)}</p>
        ${
            status.active && !status.manual
                ? `<p>Granted · ${esc(status.notes)}</p>`
                : `<form id="equip" data-id="${esc(f.name)}">
            <label>Notes<textarea name="notes" maxlength="2000">${esc(status.notes)}</textarea></label>
            ${status.confirm && !status.active ? `<label class="check"><input type="checkbox" required>I meet the prerequisites</label>` : ""}
            <button class="yellow" ${status.reason && !status.active ? "disabled" : ""}>${status.active ? "Save notes" : "Equip feat"}</button>
        </form>`
        }
        ${f.repeatable && status.active ? btn("Add another copy", "copyFeat", f.name) : ""}`;
}

export function metamagic(catalog) {
    const lib = rules.library();
    return (
        `<p>${lib.meta.length} / ${lib.limit} equipped · ${lib.limit ? "Choose options for compatible spells." : "Unlocks at level 2."}</p>` +
        grid(
            catalog.meta
                .map((m, iconIndex) => ({ ...m, iconIndex, active: lib.meta.includes(m.id) }))
                .sort((a, b) => equippedFirst(a, b) || a.label.localeCompare(b.label, "en"))
                .map((m) => {
                    const matches = lib.spells.filter(
                        (sp) => sp.selected && sp.available && sp.meta.includes(m.id),
                    );
                    return panel(
                        m.label,
                        `<div class="heading">${icon(m.iconIndex, true)}<strong>${m.cost} SP</strong></div>
                <p>${esc(m.description)}</p><small>Prepared synergies</small>
                ${row(matches.map((sp) => btn(sp.name, "spell", sp.name)).join("") || "None")}
                ${btn(m.active ? "Unequip" : "Equip", "meta", m.id, m.active ? "dark" : "yellow", !m.active && lib.meta.length >= lib.limit)}`,
                        m.active ? "chosen" : "",
                    );
                })
                .join(""),
        )
    );
}
