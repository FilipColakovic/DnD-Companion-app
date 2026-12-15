import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import * as rules from "./dist/rules.js";
import { load } from "./dist/store.js";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const all = read("web/dist/spells.json");
assert.equal(all.length, 219);
all.forEach(rules.registerSpell);
const catalog = rules.catalogs();
assert.equal(catalog.feats.length, 75);
assert.equal(catalog.backgrounds.length, 16);
assert.equal(catalog.meta.length, 10);
const run = (action, key = "", value = "", options = []) => rules.run(action, key, String(value), options);
for (const type of ["SORCERER", "FIGHTER"]) {
    const fixture = read("target/web-" + type + ".json");
    assert.throws(() => load({ ...fixture, version: 2 }));
    assert.throws(() => load({ ...fixture, spells: ["Not a spell"] }));
    load(fixture);
    writeFileSync("target/roundtrip-" + type + ".json", JSON.stringify(rules.saveCharacter()));
    for (let i = 1; i <= 20; i++) {
        run("level", "", i);
        const s = rules.summary();
        assert.equal(s.level, i);
        assert.equal(s.max, type === "SORCERER" ? 6 + 4 * (i - 1) : 12 + 8 * (i - 1));
        assert.equal(s.pb, 2 + Math.floor((i - 1) / 4));
        assert.equal(rules.sheetView().skills.length, 18);
        load(rules.saveCharacter());
    }
    for (const species of catalog.species) {
        run("species", "", species.id);
        rules.sheetView();
        rules.library();
    }
    for (const b of catalog.backgrounds) {
        run("background", "", b.name);
        rules.sheetView();
        load(rules.saveCharacter());
        assert.equal(rules.summary().background, b.name);
    }
}
for (const type of ["SORCERER", "FIGHTER"]) {
    rules.create("Milestones", type);
    run("level", "", 6);
    assert.equal(rules.summary().featChoices, type === "FIGHTER" ? 2 : 1);
    run("equip", "Ability Score Improvement");
    load(rules.saveCharacter());
    assert.equal(rules.summary().featChoices, type === "FIGHTER" ? 1 : 0);
    assert.ok(rules.sheetView().abilities.every((a) => a.blank));
    if (type === "FIGHTER") {
        run("copyFeat", "Ability Score Improvement");
        assert.equal(rules.summary().featChoices, 0);
    }
}
rules.create("Test", "SORCERER");
assert.ok(rules.sheetView().abilities.every((a) => a.blank));
run("ability", "CHA", 17);
run("level", "", 4);
assert.equal(rules.summary().featChoices, 1);
assert.equal(rules.summary().dc, 13);
run("innate");
assert.equal(rules.summary().dc, 14);
assert.equal(rules.summary().atk, 5);
run("innate");
assert.equal(rules.summary().dc, 13);
assert.throws(() => run("learn", "Fireball"));
run("equip", "Telekinetic", "\nMage Hand: ž");
run("choice", "feat.Telekinetic.ability", "", ["CHA"]);
assert.equal(rules.sheetView().abilities[5].score, 18);
assert.equal(rules.summary().featChoices, 0);
assert.equal(rules.features().uses[0].available, false);
run("cast", "Mage Hand", 0, ["Cantrip"]);
assert.equal(rules.features().uses[0].available, true);
load(rules.saveCharacter());
run("remove", "Telekinetic");
assert.equal(rules.sheetView().abilities[5].score, 17);
assert.equal(rules.library().spells.find((x) => x.name === "Mage Hand").selected, false);
run("learn", "Shield");
run("slot", "1", 0);
const before = rules.saveCharacter();
assert.throws(() => run("cast", "Shield", 1, ["Spell slot"]));
assert.deepEqual(rules.saveCharacter(), before);
run("long");
run("cast", "Shield", 1, ["Spell slot"]);
assert.equal(rules.summary().slots[0].left, 3);
run("learn", "Mage Armor");
run("ability", "DEX", 14);
const armor = () => run("cast", "Mage Armor", 1, ["Spell slot"]);
assert.equal(rules.summary().ac, 12);
armor();
assert.equal(rules.summary().ac, 15);
run("short");
load(rules.saveCharacter());
assert.equal(rules.summary().mageArmor, true);
armor();
assert.equal(rules.summary().ac, 15);
run("ability", "DEX", 16);
assert.equal(rules.summary().ac, 16);
run("field", "AC_OVERRIDE", 19);
assert.equal(rules.summary().ac, 19);
run("field", "AC_OVERRIDE", 0);
run("gear", "equipment.armor", "Leather");
assert.equal(rules.summary().mageArmor, false);
assert.throws(armor);
assert.equal(rules.summary().slots[0].left, 1);
run("gear", "equipment.armor", "Unarmored");
assert.equal(rules.summary().ac, 13);
armor();
run("long");
assert.equal(rules.summary().mageArmor, false);
run("level", "", 20);
for (const spell of all) rules.dossier(spell.name, "", spell.level);
for (const feat of catalog.feats) {
    rules.create("Test", "FIGHTER");
    run("level", "", 20);
    run("ability", "CHA", 17);
    run("equip", feat.name);
    rules.sheetView();
    load(rules.saveCharacter());
    run("remove", feat.name);
    assert.ok(!rules.features().feats.find((f) => f.name === feat.name).active);
}
console.log("Web rules passed · levels 1–20, species, backgrounds, feats, casting and catalog.");
