package dndcompanion.web;

import static dndcompanion.web.View.add;
import static dndcompanion.web.View.list;
import static dndcompanion.web.View.obj;
import static dndcompanion.web.View.strings;

import dndcompanion.domain.character.CharacterSheet.Ability;
import dndcompanion.domain.character.CharacterState;
import dndcompanion.domain.character.ClassId;
import dndcompanion.domain.character.ClassProgression;
import dndcompanion.domain.character.PlaySession;
import dndcompanion.domain.character.PlayState;
import dndcompanion.domain.character.SorcererRules;
import dndcompanion.domain.character.Species;

import org.teavm.jso.JSObject;

import java.util.List;
import java.util.Set;

final class CharacterFiles {
    private CharacterFiles() {}

    static CharacterState read(
            String name,
            String progression,
            String species,
            String subclass,
            String[] spells,
            int[] scores,
            String data) {
        var cls = ClassProgression.decode(progression);
        var play = PlayState.decode(escapeUnicode(data));
        var sheet = play.sheet();
        if (!sheet.choice("class.progression").isEmpty()
                && !sheet.choice("class.progression").equals(List.of(progression)))
            throw new IllegalArgumentException("Conflicting class progression.");
        if (cls.classId() == ClassId.FIGHTER)
            sheet = sheet.withChoice("class.progression", List.of(progression));
        else if (!cls.subclass().equals(subclass))
            throw new IllegalArgumentException("Conflicting subclass.");
        for (Ability ability : Ability.values())
            sheet = sheet.withAbility(ability, scores[ability.ordinal()]);
        return new CharacterState(
                cls.level(),
                scores[Ability.CHA.ordinal()],
                SorcererRules.Subclass.valueOf(subclass),
                Set.of(spells),
                Species.valueOf(species),
                play.withSheet(sheet),
                name);
    }

    // TeaVM's Properties reader truncates raw UTF-16 code units to eight bits.
    // Unicode escapes retain Croatian characters and both halves of surrogate pairs.
    private static String escapeUnicode(String data) {
        StringBuilder text = new StringBuilder(data.length());
        for (int i = 0; i < data.length(); i++) {
            char c = data.charAt(i);
            if (c < 128) text.append(c);
            else text.append("\\u").append(Integer.toHexString(0x10000 | c).substring(1));
        }
        return text.toString();
    }

    // Compatible with Properties.load(Reader). TeaVM does not implement store(Writer,...).
    private static String escape(String text) {
        return text.replace("\\", "\\\\")
                .replace("\n", "\\n")
                .replace("\r", "\\r")
                .replace("\t", "\\t")
                .replace("\f", "\\f")
                .replace(" ", "\\ ")
                .replace(":", "\\:")
                .replace("=", "\\=");
    }

    static JSObject write(String name, PlaySession session) {
        var s = session.selection();
        var props = session.snapshot().properties();
        var data = new StringBuilder();
        for (String key : props.stringPropertyNames())
            data.append(escape(key))
                    .append('=')
                    .append(escape(props.getProperty(key)))
                    .append('\n');
        var sheet = session.sheet();
        var classes = list();
        add(
                classes,
                obj(
                        "classId",
                        s.classId().name(),
                        "level",
                        s.level(),
                        "subclass",
                        s.progression().subclass()));
        return obj(
                "format",
                "dndcompanion.character",
                "version",
                1,
                "name",
                name,
                "level",
                s.level(),
                "charisma",
                sheet.score(Ability.CHA, 10),
                "species",
                s.species().name(),
                "subclass",
                s.subclass().name(),
                "spells",
                strings(s.chosenSpells()),
                "classes",
                classes,
                "play",
                data.toString(),
                "abilities",
                obj(
                        "STR",
                        sheet.score(Ability.STR, 10),
                        "DEX",
                        sheet.score(Ability.DEX, 10),
                        "CON",
                        sheet.score(Ability.CON, 10),
                        "INT",
                        sheet.score(Ability.INT, 10),
                        "WIS",
                        sheet.score(Ability.WIS, 10),
                        "CHA",
                        sheet.score(Ability.CHA, 10)));
    }
}
