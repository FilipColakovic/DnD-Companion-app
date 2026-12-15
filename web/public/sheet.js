import * as rules from "./rules.js";
import { esc, btn, tile, panel, select, row, field, check, signed, human, visible } from "./ui.js";

const names = {
    STR: "Strength",
    DEX: "Dexterity",
    CON: "Constitution",
    INT: "Intelligence",
    WIS: "Wisdom",
    CHA: "Charisma",
};
const modifier = (a) => Math.floor((a.score - 10) / 2);
function skillsFor(data, ability) {
    return data.skills.filter((sk) => sk.ability === ability).sort((a, b) => a.label.localeCompare(b.label));
}
function reference(data) {
    const scores = data.abilities
        .map(
            (a) =>
                `<div><b>${a.id}</b><span>${a.blank ? "—" : a.score}</span><strong>${a.blank ? "—" : signed(modifier(a))}</strong></div>`,
        )
        .join("");
    const skills = data.abilities.flatMap((a) =>
        skillsFor(data, a.id).map(
            (sk) =>
                `<div><small>${a.id}</small><span>${esc(sk.label)}</span>
        ${sk.tier ? `<b class="${sk.tier === 2 ? "blue" : "yellow"}">${sk.tier === 2 ? "Exp" : "Prof"}</b>` : ""}
        <strong>${a.blank ? "—" : signed(sk.bonus)}</strong></div>`,
        ),
    );
    const split = Math.ceil(skills.length / 2);
    return `<div class="ref-scores">${scores}</div><div class="ref-skills"><div>${skills.slice(0, split).join("")}</div><div>${skills.slice(split).join("")}</div></div>`;
}
function groups(data) {
    return data.abilities
        .map((a) => {
            const skills = skillsFor(data, a.id);
            if (!skills.length) return "";
            return `<div class="skill-group"><strong>${names[a.id]}</strong>${skills
                .map((sk) => {
                    const rank = ["—", "Prof", "Exp"][sk.tier],
                        bonus = a.blank ? "—" : signed(sk.bonus);
                    return `<div class="skill tier${sk.tier}">${btn(rank, "skill", sk.id, "", sk.fixed)}<span>${esc(sk.label)}</span>${btn(bonus, "skillRoll", sk.id, "", a.blank)}</div>`;
                })
                .join("")}</div>`;
        })
        .join("");
}
export function effects(s) {
    if (!s.focus && !s.innate && !s.mageArmor) return "";
    return `<div class="effects">
        ${s.innate ? '<div class="ice"><b>⚡ Innate Sorcery</b> (Sorcerer spell attacks: advantage)</div>' : ""}
        ${s.mageArmor ? `<div class="armor-effect"><b>Mage Armor</b><br>${s.acOverride ? "Manual AC override" : "13 + DEX"}${btn("End Mage Armor", "endArmor")}</div>` : ""}
        ${s.focus ? `<div class="butter"><b>Concentration</b><br>${esc(s.focus)}</div>` : ""}
    </div>`;
}

export function sheet(s, file, catalog) {
    const data = rules.sheetView();
    const identity = panel(
        "Identity",
        `<div class="fields">
        <label>Name<input name="name" maxlength="60" required value="${esc(s.name)}"></label>
        ${field("level", "Level", s.level, 1, 20)}
        ${select("species", "Species", catalog.species, file.species)}
        ${s.type === "Sorcerer" ? select("subclass", "Subclass", catalog.subclasses, file.subclass) : ""}
        ${select("background", "Background", [{ id: "", label: "None" }, ...catalog.backgrounds.map((b) => b.name)], s.background)}
    </div>`,
    );
    const choices = data.choices
        .map((c, i) => btn((c.complete ? "✓ " : "") + c.title, "choiceForm", i, c.complete ? "" : "yellow"))
        .join("");
    const decisions = panel(
        "Character choices · " + s.pending + " pending",
        `<div class="stack" id="decisions">${s.featChoices ? btn("Feat choice available" + (s.featChoices > 1 ? " × " + s.featChoices : ""), "page", "Feats", "yellow") : ""}${choices}</div>`,
    );
    const abilities = panel(
        "Ability scores",
        `<p>Enter base scores or tap a Standard Array value, then an ability. Clear a score to return it.</p>
        ${row(
            [15, 14, 13, 12, 10, 8]
                .filter((n) => !data.abilities.some((a) => !a.blank && file.abilities[a.id] === n))
                .map((n) => btn(n, "array", n))
                .join(""),
        )}
        ${data.abilities.some((a) => a.blank) ? "<small>Unassigned scores use 10 for provisional calculations.</small>" : ""}
        <div class="abilities">${data.abilities
            .map((a) => {
                const mod = modifier(a);
                return `<div data-ability="${a.id}">${field("ability", names[a.id], a.blank ? "" : file.abilities[a.id], 1, 30, a.id)}${a.blank ? "" : `<strong>${a.score} (${signed(mod)})</strong><small>Save ${signed(mod + (a.save ? s.pb : 0))}</small>`}</div>`;
            })
            .join("")}</div>`,
    );
    const vitals = panel(
        "Combat vitals",
        `<div class="fields">
        ${field("hp", "Current HP", s.hp, 0, s.max)}
        ${data.auto ? tile("Max HP", s.max) : field("max", "Max HP", s.max, 1, 9999)}
        ${data.fields.map((f) => field("field", human(f.id), f.value, 0, f.max, f.id)).join("")}
    </div><p>${data.auto ? esc(data.formula) : "Manual maximum HP"}</p>
    ${btn(data.auto ? "Use manual maximum" : "Calculate HP from class", "auto")}`,
    );
    const gear = panel(
        "Training & gear",
        `<div class="fields">${data.gear.map((g) => select("gear", g.title, g.options, g.value, g.id)).join("")}</div>
        <p class="error">${esc(data.error)}</p><p>Languages · ${esc(data.languages.join(", "))}</p>
        ${data.tools.length ? `<p>Tools · ${esc(data.tools.join(", "))}</p>` : ""}
        ${data.notes.map((n) => `<label>${n.id === "LANGUAGES" ? "Additional languages" : human(n.id)}<textarea name="note" data-key="${n.id}" maxlength="2000">${esc(n.value)}</textarea></label>`).join("")}
        <p class="prose">${esc(data.passives)}</p>`,
    );
    const skills = panel(
        "Skills · Prof +" + s.pb + " / Exp +" + 2 * s.pb,
        `<p>Tap the rank to change proficiency. Tap the bonus to roll.</p>
        ${data.actor ? check("circumstance", "Disguised impersonation", "actor") : ""}${data.skulker ? check("circumstance", "Hide during combat", "hiding") : ""}${groups(data)}`,
    );
    return `<div class="grid sheet-layout"><div class="stack">${identity + decisions + abilities}<div class="vitals">${vitals}</div></div><div class="stack">${skills}<div class="gear">${gear}</div></div></div>`;
}

export function choiceForm(choice) {
    return `<form id="choices" data-id="${esc(choice.id)}" data-count="${choice.count}">
        <p>${esc(choice.desc)}</p>
        <div class="options">${choice.options
            .map((value) =>
                check(
                    "choice",
                    value,
                    value,
                    choice.selected.includes(value) && !choice.disabled.includes(value),
                    choice.disabled.includes(value),
                ),
            )
            .join("")}</div>
        <button class="yellow" disabled>Select</button>
    </form>`;
}

export function updateChoices(form) {
    const count = Number(form.dataset.count);
    const size = form.querySelectorAll(":checked").length;
    form.querySelector("button").disabled = size !== count;
    form.querySelector("button").textContent = "Select · " + size + " / " + count;
}

export function actions(s, log) {
    const f = rules.features();
    const canRest = s.hp > 0 || !s.max;
    const health = panel(
        "Hit points · " + s.hp + "/" + s.max + (s.temp ? " + " + s.temp + " temp" : ""),
        `<div class="row"><label>Amount<input name="amount" type="number" min="1" max="9999" required></label>${btn("Damage", "hurt", "", "red") + btn("Heal", "heal", "", "yellow")}</div>` +
            row(
                btn("Short rest", "short", "", "", !canRest) +
                    btn("Hit die", "hitDie") +
                    btn("Long rest", "long", "", "", !canRest),
            ),
    );
    const pools = s.resources
        .filter((r) => r.max)
        .map((r) => tile(r.label, r.left + "/" + r.max))
        .join("");
    const sorc = s.type === "Sorcerer";
    const resources = panel(
        "Class resources",
        `<div class="fields">${pools}</div>` +
            row(
                btn("Initiative", "initiative", "", "yellow") +
                    (sorc
                        ? btn(
                              s.innate ? "End Innate Sorcery" : "Innate Sorcery",
                              "innate",
                              "",
                              s.innate ? "red" : "blue",
                          )
                        : ""),
            ) +
            (sorc
                ? `<details><summary>Adjust spell resources</summary><div class="fields">${field("points", "SP", s.resources[0].left, 0, s.resources[0].max) + s.slots.map((t) => field("slot", "Level " + t.level, t.left, 0, t.max, t.level)).join("")}</div></details>`
                : `<details><summary>Fighter features</summary><p class="prose">${esc(f.features)}</p></details>`) +
            (s.focus ? btn("End concentration · " + s.focus, "end") : ""),
    );
    const features =
        f.actions.map((a) => btn(a.label, "classForm", a.id)).join("") +
        f.uses
            .map((a) =>
                btn(a.label + (a.left < 999 ? " · " + a.left : ""), "featForm", a.id, "", !a.available),
            )
            .join("");
    const weapon = visible("gear")
        ? `<details class="panel"><summary>Equipment · ${esc(f.weapon)}</summary>
        ${[
            ["critical", "Critical hit"],
            ["attack", "Attack action"],
            ["two", "Two-handed"],
            ["extra", "Light extra attack"],
            ["thrown", "Thrown"],
            ["unarmed", "Unarmed"],
        ]
            .map(([key, title]) => check("flag", title, key, key === "attack"))
            .join("")}${btn("Roll damage", "weapon")}</details>`
        : "";
    const preferences = [
        ["gear", "Equipment"],
        ["dice", "Dice"],
        ["log", "Combat log"],
    ]
        .map(([key, title]) => check("display", title, key, visible(key)))
        .join("");
    return (
        `<details class="panel compact"><summary>Combat display</summary>${row(preferences)}</details>
    <details class="panel compact"><summary>Quick reference</summary><div class="reference">${reference(rules.sheetView())}</div></details>` +
        `<div class="combat-panels">${health}${resources}${features ? panel("Feature actions", row(features)) : ""}${weapon}${log}</div>`
    );
}

export function featureForm(a, isClass, items) {
    return `<form id="action" data-action="${isClass ? "class" : "feat"}" data-key="${a.id}">
        <p>${esc(a.trigger)}</p>
        ${a.id === "tacticalMind" ? field("total", "Failed check", 8, -100, 100) + field("dc", "DC", 12, 1, 100) : ""}
        ${a.id === "indomitable" ? field("total", "Save modifier", 0, -100, 100) : ""}
        ${!isClass && a.code === "reroll" ? select("sides", "Die", [4, 6, 8, 10, 12], 6) : ""}
        ${!isClass && a.code === "craft" ? select("item", "Crafted item", items, items[0]) : ""}
        <button class="yellow">Use ${esc(a.label)}</button>
    </form>`;
}
