package dndcompanion.web;

import static dndcompanion.web.View.add;
import static dndcompanion.web.View.list;
import static dndcompanion.web.View.obj;
import static dndcompanion.web.View.options;
import static dndcompanion.web.View.strings;

import dndcompanion.domain.character.BackgroundCatalog;
import dndcompanion.domain.character.CharacterSheet;
import dndcompanion.domain.character.CharacterSheet.Ability;
import dndcompanion.domain.character.CharacterSheet.Field;
import dndcompanion.domain.character.CharacterSheet.Note;
import dndcompanion.domain.character.CharacterSheet.Skill;
import dndcompanion.domain.character.CharacterState;
import dndcompanion.domain.character.ClassActions;
import dndcompanion.domain.character.ClassId;
import dndcompanion.domain.character.ClassProgression;
import dndcompanion.domain.character.EquipmentRules;
import dndcompanion.domain.character.FeatActions;
import dndcompanion.domain.character.FeatCatalog;
import dndcompanion.domain.character.FeatCombatRules;
import dndcompanion.domain.character.FeatEffects;
import dndcompanion.domain.character.FighterRules;
import dndcompanion.domain.character.LanguageRules;
import dndcompanion.domain.character.Metamagic;
import dndcompanion.domain.character.PlaySession;
import dndcompanion.domain.character.Proficiency;
import dndcompanion.domain.character.SorcererRules;
import dndcompanion.domain.character.Species;
import dndcompanion.domain.spells.DamageDice;
import dndcompanion.domain.spells.HealingDice;
import dndcompanion.domain.spells.SpellCatalog;
import dndcompanion.domain.spells.SpellSelection;
import dndcompanion.persistence.BundledSpells;

import org.teavm.jso.JSExport;
import org.teavm.jso.JSObject;

import java.util.EnumSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

public final class WebRules {
    private static PlaySession session;
    private static String name;
    private static final Random random = new Random();

    @JSExport
    public static void registerSpell(JSObject row) {
        BundledSpells.add(row);
    }

    private static void restore(CharacterState state) {
        var selection = new SpellSelection();
        selection.setCharacter(state.classes().getFirst(), state.species());
        selection.restoreChoices(state.chosenSpells());
        var next = new PlaySession(selection);
        next.restore(state.play());
        session = next;
        name = state.name();
    }

    @JSExport
    public static void create(String label, String type) {
        restore(CharacterState.create(label, ClassId.valueOf(type)));
        var sheet = session.sheet();
        for (var a : Ability.values())
            sheet = sheet.withAbility(a, 10).withChoice("unassigned." + a, List.of("yes"));
        session.setSheet(sheet);
    }

    @JSExport
    public static void loadCharacter(
            String label,
            String progression,
            String species,
            String subclass,
            String[] spells,
            int[] scores,
            String data) {
        restore(CharacterFiles.read(label, progression, species, subclass, spells, scores, data));
    }

    @JSExport
    public static JSObject saveCharacter() {
        return CharacterFiles.write(name, session);
    }

    private static int charisma() {
        return session.sheet().score(Ability.CHA, 10);
    }

    private static String result(PlaySession.FeatResult action) {
        check(action.error());
        return action.event();
    }

    private static void check(String error) {
        if (!error.isEmpty()) throw new IllegalArgumentException(error);
    }

    @JSExport
    public static String run(String action, String key, String value, String[] options) {
        var p = session;
        var s = p.selection();
        int cha = charisma();
        var sheet = p.sheet();
        switch (action) {
            case "name" -> {
                if (value.isBlank() || value.strip().length() > 60)
                    throw new IllegalArgumentException("Enter a name of 1-60 characters.");
                name = value.strip();
            }
            case "level" -> {
                var cls =
                        new ClassProgression(
                                s.classId(), Integer.parseInt(value), s.progression().subclass());
                if (!sheet.choice("class.progression").isEmpty())
                    p.setSheet(sheet.withChoice("class.progression", List.of(cls.encode())));
                s.setCharacter(cls, s.species());
            }
            case "subclass" ->
                    s.setCharacter(s.level(), SorcererRules.Subclass.valueOf(value), s.species());
            case "species" -> s.setCharacter(s.level(), s.subclass(), Species.valueOf(value));
            case "ability" -> {
                var ability = Ability.valueOf(key);
                p.setSheet(sheet.withAbility(ability, value.isEmpty() ? 10 : Integer.parseInt(value))
                        .withChoice("unassigned." + ability, value.isEmpty() ? List.of("yes") : List.of()));
            }
            case "field" ->
                    p.setSheet(sheet.withField(Field.valueOf(key), Integer.parseInt(value)));
            case "note" -> p.setSheet(sheet.withNote(Note.valueOf(key), value));
            case "skill" -> {
                var skill = Skill.valueOf(key);
                p.setSkillTier(
                        skill,
                        Proficiency.fromStoredValue(p.skillTier(skill)).next().storedValue());
            }
            case "gear" -> p.setSheet(sheet.withChoice(key, List.of(value)));
            case "choice" -> check(p.confirmChoice(key, List.of(options)));
            case "background" ->
                    p.selectBackground(value.isEmpty() ? null : BackgroundCatalog.named(value));
            case "equip" -> check(p.equipFeat(FeatCatalog.named(key), value, cha, true));
            case "remove" -> p.removeFeat(key);
            case "copyFeat" -> check(p.acquireFeatCopy(FeatCatalog.named(key), cha));
            case "hp" -> p.setCurrentHitPoints(Integer.parseInt(value));
            case "max" -> {
                int max = Integer.parseInt(value);
                p.setHitPoints(Math.min(max, p.hitPoints()), max);
            }
            case "auto" -> p.setAutomaticHp(!p.automaticHp());
            case "hurt" -> p.takeDamage(Integer.parseInt(value));
            case "conDamage" -> {
                if (key.equals("hp")) p.setCurrentHitPoints(Integer.parseInt(value));
                else p.takeDamage(Integer.parseInt(value));
                if (options[0].equals("fail") || p.hitPoints() == 0) {
                    p.endConcentration();
                    return "Concentration ended.";
                }
                return "Concentration maintained.";
            }
            case "heal" ->
                    p.setCurrentHitPoints(
                            Math.min(p.maxHitPoints(), p.hitPoints() + Integer.parseInt(value)));
            case "class" -> {
                return result(
                        p.useClassAction(
                                ClassActions.fighter().stream()
                                        .filter(a -> a.id().equals(key))
                                        .findFirst()
                                        .orElseThrow(),
                                cha,
                                random,
                                Integer.parseInt(value),
                                Integer.parseInt(options[0])));
            }
            case "feat" -> {
                return result(
                        p.useFeatAction(
                                FeatActions.all().get(Integer.parseInt(key)),
                                cha,
                                random,
                                Integer.parseInt(value),
                                options[0]));
            }
            case "hitDie" -> {
                return result(p.spendHitDie(cha, random));
            }
            case "skillRoll" -> {
                return p.rollSkill(
                        Skill.valueOf(key),
                        List.of(options).contains("actor"),
                        List.of(options).contains("hiding"),
                        random);
            }
            case "initiative" -> {
                return p.rollInitiative(cha, random);
            }
            case "short" -> {
                String log = p.shortRest();
                return p.sorcerer() ? log : "Short rest completed.";
            }
            case "long" -> {
                p.longRest();
                return "Long rest completed.";
            }
            case "innate" -> check(p.toggleInnate());
            case "end" -> p.endConcentration();
            case "endArmor" -> p.endMageArmor();
            case "points" -> p.setRemainingPoints(Integer.parseInt(value));
            case "slot" -> p.setRemainingSlots(Integer.parseInt(key), Integer.parseInt(value));
            case "meta" ->
                    check(
                            p.choose(
                                    Metamagic.valueOf(key),
                                    !p.metamagic().contains(Metamagic.valueOf(key))));
            case "learn" -> check(s.choose(spell(key), !s.selected(spell(key))));
            case "cast" -> {
                Set<Metamagic> mods = EnumSet.noneOf(Metamagic.class);
                for (int i = 1; i < options.length; i++) mods.add(Metamagic.valueOf(options[i]));
                check(p.castFromSource(spell(key), Integer.parseInt(value), options[0], mods));
                return "Cast "
                        + key
                        + " \u00b7 "
                        + PlaySession.castSourceLabel(options[0])
                        + " "
                        + p.lastCastDetails();
            }
            case "weapon" -> {
                var flags = List.of(options);
                var ctx =
                        new FeatCombatRules.Context(
                                flags.contains("critical"),
                                flags.contains("attack"),
                                flags.contains("two"),
                                flags.contains("extra"),
                                flags.contains("thrown"),
                                flags.contains("unarmed"));
                var roll = FeatCombatRules.weapon(p, cha, ctx, random);
                return "Attack bonus "
                        + roll.attackBonus()
                        + " \u00b7 Damage "
                        + roll.dice()
                        + " = "
                        + roll.total()
                        + " "
                        + roll.notes();
            }
            case "damage" -> {
                var f =
                        DamageDice.profile(spell(key), Integer.parseInt(value), s.level())
                                .orElseThrow();
                var roll =
                        f.roll(
                                random,
                                List.of(options).contains("critical"),
                                Math.max(
                                        0,
                                        CharacterSheet.modifier(
                                                p.effectiveScore(Ability.CHA, cha))));
                return key
                        + " \u00b7 "
                        + roll.formula()
                        + " "
                        + roll.dice()
                        + " = "
                        + roll.total()
                        + " "
                        + f.type()
                        + " ("
                        + f.scope()
                        + ")";
            }
            case "healing" -> {
                var f =
                        HealingDice.profile(spell(key), Integer.parseInt(value), s.level())
                                .orElseThrow();
                var roll =
                        HealingDice.roll(
                                f,
                                p.spellcastingModifier(spell(key), cha, options[0]),
                                p.feats().containsKey("Healer"),
                                random);
                return key
                        + " \u00b7 "
                        + roll.dice()
                        + " = "
                        + roll.total()
                        + " HP "
                        + roll.notes();
            }
            default -> throw new IllegalArgumentException("Unknown action.");
        }
        return "";
    }

    private static SpellCatalog.Spell spell(String key) {
        return SpellCatalog.all().stream()
                .filter(x -> x.name().equals(key))
                .findFirst()
                .orElseThrow();
    }

    @JSExport
    public static JSObject catalogs() {
        var feats = list();
        for (var f : FeatCatalog.all())
            add(
                    feats,
                    obj(
                            "name",
                            f.name(),
                            "category",
                            f.category().toString(),
                            "summary",
                            f.summary(),
                            "prerequisite",
                            f.prerequisite(),
                            "boost",
                            f.abilityIncrease(),
                            "repeatable",
                            f.repeatable()));
        var backgrounds = list();
        for (var b : BackgroundCatalog.all())
            add(
                    backgrounds,
                    obj(
                            "name",
                            b.name(),
                            "feat",
                            b.featLabel(),
                            "summary",
                            b.summary(),
                            "skills",
                            strings(b.skills().stream().map(skill -> skill.label).toList()),
                            "tool",
                            b.tool()));
        var meta = list();
        for (var m : Metamagic.values())
            add(
                    meta,
                    obj(
                            "id",
                            m.name(),
                            "label",
                            m.toString(),
                            "description",
                            m.description(),
                            "cost",
                            m.cost()));
        return obj(
                "feats",
                feats,
                "backgrounds",
                backgrounds,
                "meta",
                meta,
                "species",
                options(Species.values()),
                "subclasses",
                options(SorcererRules.Subclass.values()));
    }

    private static int featChoices() {
        var cls = session.selection().progression();
        var levels = FeatCatalog.featLevels(cls.classId());
        int remaining = 0;
        for (int level : levels) if (level <= cls.level()) remaining++;
        for (String feat : session.snapshot().feats().keySet()) {
            var definition = FeatCatalog.named(feat);
            if (definition.minimumLevel() <= cls.level())
                remaining -= FeatEffects.copies(session.sheet(), feat);
        }
        return Math.max(0, remaining);
    }

    @JSExport
    public static JSObject summary() {
        var p = session;
        var s = p.selection();
        int cha = charisma();
        var stats = p.stats(p.effectiveScore(Ability.CHA, cha));
        int choices = featChoices();
        var pools = list();
        for (var r : p.resources())
            add(pools, obj("label", r.label(), "left", r.remaining(), "max", r.maximum()));
        var slots = list();
        for (int i = 1; i <= 9; i++)
            if (p.maxSlots(i) > 0)
                add(slots, obj("level", i, "left", p.remainingSlots(i), "max", p.maxSlots(i)));
        return obj(
                "name",
                name,
                "level",
                s.level(),
                "type",
                s.classId().label(),
                "subclass",
                s.progression().subclassLabel(),
                "species",
                s.species().toString(),
                "background",
                BackgroundCatalog.selected(p.sheet()).map(b -> b.name()).orElse(""),
                "hp",
                p.hitPoints(),
                "max",
                p.maxHitPoints(),
                "temp",
                p.sheet().field(Field.TEMP_HP),
                "ac",
                p.armorClass(cha),
                "speed",
                p.speed(),
                "pb",
                stats.proficiencyBonus(),
                "dc",
                stats.spellSaveDc() + (p.sorcerer() && p.innateActive() ? 1 : 0),
                "atk",
                stats.spellAttack(),
                "pending",
                p.pendingDecisions() + choices,
                "featChoices",
                choices,
                "resources",
                pools,
                "slots",
                slots,
                "innate",
                p.innateActive(),
                "mageArmor",
                p.mageArmorActive(),
                "acOverride",
                p.sheet().field(Field.AC_OVERRIDE),
                "focus",
                p.concentration());
    }

    @JSExport
    public static JSObject sheetView() {
        var p = session;
        var sheet = p.sheet();
        int cha = charisma();
        var skills = list();
        var fixed = p.expertiseSkills();
        for (var sk : Skill.values())
            add(
                    skills,
                    obj(
                            "id",
                            sk.name(),
                            "label",
                            sk.label,
                            "ability",
                            sk.ability.name(),
                            "fixed",
                            fixed.contains(sk),
                            "tier",
                            p.skillTier(sk),
                            "bonus",
                            p.skillBonus(sk, cha)));
        var abilities = list();
        for (var a : Ability.values())
            add(
                    abilities,
                    obj(
                            "id",
                            a.name(),
                            "blank",
                            !sheet.choice("unassigned." + a).isEmpty(),
                            "score",
                            p.effectiveScore(a, cha),
                            "save",
                            p.saveProficiency(a)));
        var choices = list();
        var gear = list();
        for (var c : p.requiredChoices()) {
            var disabled =
                    c.options().stream()
                            .filter(o -> !p.proficiencyOptionAvailable(c.id(), o))
                            .toList();
            add(
                    choices,
                    obj(
                            "id",
                            c.id(),
                            "title",
                            c.title(),
                            "desc",
                            c.explanation(),
                            "count",
                            c.count(),
                            "options",
                            strings(c.options()),
                            "disabled",
                            strings(disabled),
                            "selected",
                            strings(sheet.choice(c.id())),
                            "complete",
                            c.complete(sheet),
                            "enabled",
                            c.prerequisitesMet()));
        }
        for (var c : EquipmentRules.choices())
            add(
                    gear,
                    obj(
                            "id",
                            c.id(),
                            "title",
                            c.title(),
                            "options",
                            strings(c.options()),
                            "value",
                            sheet.choice(c.id()).stream()
                                    .findFirst()
                                    .orElse(
                                            c.id().equals("equipment.weapon")
                                                    ? EquipmentRules.weapon(sheet).name()
                                                    : c.options().getFirst())));
        var fields = list();
        for (var f :
                List.of(
                        Field.TEMP_HP,
                        Field.SPEED,
                        Field.AC_OVERRIDE,
                        Field.INSPIRATION,
                        Field.SPENT_HIT_DICE,
                        Field.HEALER_KIT_USES,
                        Field.DEATH_SUCCESSES,
                        Field.DEATH_FAILURES))
            add(fields, obj("id", f.name(), "value", sheet.field(f), "max", f.maximum));
        var notes = list();
        if (BackgroundCatalog.selected(sheet).isEmpty())
            add(notes, obj("id", "BACKGROUND", "value", sheet.note(Note.BACKGROUND)));
        for (var n : List.of(Note.ALIGNMENT, Note.LANGUAGES, Note.TRAINING))
            add(
                    notes,
                    obj(
                            "id",
                            n.name(),
                            "value",
                            n == Note.TRAINING
                                    ? p.trainingNotes()
                                    : n == Note.LANGUAGES
                                            ? LanguageRules.notes(sheet)
                                            : sheet.note(n)));
        return obj(
                "actor",
                p.feats().containsKey("Actor"),
                "skulker",
                p.feats().containsKey("Skulker"),
                "skills",
                skills,
                "abilities",
                abilities,
                "choices",
                choices,
                "gear",
                gear,
                "fields",
                fields,
                "notes",
                notes,
                "languages",
                strings(p.languages()),
                "tools",
                strings(p.grantedTools()),
                "auto",
                p.automaticHp(),
                "formula",
                p.hpCalculation().explanation(),
                "passives",
                FeatEffects.passives(sheet, p.feats().keySet()),
                "error",
                p.equipmentCastingError());
    }

    @JSExport
    public static JSObject features() {
        var p = session;
        var s = p.selection();
        var active = p.feats();
        var manual = p.snapshot().feats();
        var feats = list();
        for (var f : FeatCatalog.all())
            add(
                    feats,
                    obj(
                            "name",
                            f.name(),
                            "active",
                            active.containsKey(f.name()),
                            "manual",
                            manual.containsKey(f.name()),
                            "notes",
                            active.getOrDefault(f.name(), ""),
                            "reason",
                            f.requirements(s.level(), charisma(), s.classId()),
                            "confirm",
                            f.needsConfirmation(charisma())));
        var actions = list();
        if (!p.sorcerer())
            for (var a : ClassActions.fighter())
                if (s.level() >= a.level())
                    add(actions, obj("id", a.id(), "label", a.label(), "trigger", a.trigger()));
        var uses = list();
        var all = FeatActions.all();
        for (int i = 0; i < all.size(); i++) {
            var a = all.get(i);
            if (active.containsKey(a.feat()))
                add(
                        uses,
                        obj(
                                "id",
                                i,
                                "label",
                                a.label(),
                                "code",
                                a.id(),
                                "trigger",
                                a.trigger(),
                                "available",
                                p.featActionAvailable(a),
                                "left",
                                p.remainingFeatUses(a)));
        }
        return obj(
                "feats",
                feats,
                "actions",
                actions,
                "uses",
                uses,
                "items",
                strings(FeatActions.craftingItems(p.grantedTools())),
                "weapon",
                EquipmentRules.weapon(p.sheet()).name(),
                "features",
                p.sorcerer() ? "" : FighterRules.features(s.level()));
    }

    @JSExport
    public static JSObject library() {
        var p = session;
        var s = p.selection();
        var spells = list();
        for (var sp : s.catalog()) {
            var meta = list();
            if (s.selected(sp))
                for (var m : Metamagic.values()) if (m.applies(sp)) add(meta, m.name());
            add(
                    spells,
                    obj(
                            "name",
                            sp.name(),
                            "selected",
                            s.selected(sp),
                            "available",
                            s.available(sp),
                            "automatic",
                            s.automatic(sp),
                            "meta",
                            meta));
        }
        return obj(
                "spells",
                spells,
                "cantrips",
                s.chosenCount(true),
                "cantripLimit",
                s.limit(true),
                "prepared",
                s.chosenCount(false),
                "preparedLimit",
                s.limit(false),
                "automatic",
                s.automaticCount(),
                "meta",
                strings(p.metamagic().stream().map(Enum::name).toList()),
                "limit",
                Metamagic.limit(s.level()));
    }

    @JSExport
    public static JSObject dossier(String key, String source, int slot) {
        var p = session;
        var sp = spell(key);
        var sources = list();
        for (String src : p.castSources(sp))
            add(
                    sources,
                    obj(
                            "id",
                            src,
                            "label",
                            PlaySession.castSourceLabel(src),
                            "left",
                            p.freeCasts(sp, src)));
        var dmg = DamageDice.profile(sp, slot, p.selection().level());
        return obj(
                "range",
                p.spellRange(sp),
                "components",
                p.spellComponents(sp, source),
                "sources",
                sources,
                "mod",
                p.spellcastingModifier(sp, charisma(), source),
                "innate",
                p.innateActive() && p.sorcererSpell(sp)
                        && (source.isEmpty() || source.equals("Cantrip") || source.equals("Spell slot")),
                "damage",
                dmg.map(f -> f.notation()).orElse(""),
                "heal",
                HealingDice.profile(sp, slot, p.selection().level()).isPresent());
    }
}
