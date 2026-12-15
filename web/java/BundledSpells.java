package dndcompanion.persistence;

import dndcompanion.domain.character.CharacterSheet.Ability;
import dndcompanion.domain.character.ClassId;
import dndcompanion.domain.spells.SpellDetails;
import dndcompanion.domain.spells.SpellProfile;
import dndcompanion.domain.spells.SpellRepository;

import org.teavm.jso.JSBody;
import org.teavm.jso.JSObject;

import java.net.URI;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

public final class BundledSpells {
    private static final Map<String, SpellRepository.Entry> entries = new LinkedHashMap<>();
    private static final SpellRepository repository = () -> entries;

    public static SpellRepository bundled() {
        return repository;
    }

    @JSBody(
            params = {"entry", "key"},
            script =
                    "return String(key in entry ? entry[key] : key in entry.details ?"
                            + " entry.details[key] : entry.profile[key]);")
    private static native String get(JSObject entry, String key);

    public static void add(JSObject row) {
        var details =
                new SpellDetails(
                        get(row, "school"),
                        get(row, "castingTime"),
                        get(row, "range"),
                        get(row, "components"),
                        get(row, "duration"),
                        Boolean.parseBoolean(get(row, "concentration")),
                        Boolean.parseBoolean(get(row, "ritual")),
                        get(row, "description"),
                        get(row, "higherLevels"),
                        get(row, "source"));
        var classes =
                Arrays.stream(get(row, "classes").split(","))
                        .map(ClassId::valueOf)
                        .collect(Collectors.toSet());
        var saves =
                Arrays.stream(get(row, "saves").split(","))
                        .filter(s -> !s.isEmpty())
                        .map(Ability::valueOf)
                        .collect(Collectors.toSet());
        var profile = new SpellProfile(classes, Boolean.parseBoolean(get(row, "attack")), saves);
        String name = get(row, "name");
        entries.put(
                name,
                new SpellRepository.Entry(
                        name,
                        Integer.parseInt(get(row, "level")),
                        classes.contains(ClassId.SORCERER),
                        details,
                        URI.create(get(row, "reference")),
                        profile));
    }
}
