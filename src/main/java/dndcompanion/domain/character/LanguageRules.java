package dndcompanion.domain.character;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;

/** PHB 2024 origin languages, independent of species and background. */
public final class LanguageRules {
    private LanguageRules() {}

    public static final List<String> STANDARD =
            List.of(
                    "Common Sign Language",
                    "Draconic",
                    "Dwarvish",
                    "Elvish",
                    "Giant",
                    "Gnomish",
                    "Goblin",
                    "Halfling",
                    "Orc");

    public static final CharacterChoices.Choice STARTING =
            new CharacterChoices.Choice(
                    ChoiceIds.STARTING_LANGUAGES,
                    "Languages · Two standard languages",
                    "Common is automatic. Choose two different standard languages. Record"
                        + " additional languages from your DM under Training & Gear.",
                    2,
                    STANDARD);

    private static final List<String> RECOGNIZED;

    static {
        var languages = new ArrayList<>(List.of("Common"));
        languages.addAll(STANDARD);
        languages.addAll(
                List.of(
                        "Abyssal",
                        "Celestial",
                        "Deep Speech",
                        "Druidic",
                        "Infernal",
                        "Primordial",
                        "Sylvan",
                        "Thieves' Cant",
                        "Undercommon",
                        "Aquan",
                        "Auran",
                        "Ignan",
                        "Terran"));
        RECOGNIZED = List.copyOf(languages);
    }

    /**
     * Preserve the original mixed language/tool notes; never replace them with calculated grants.
     */
    public static String notes(CharacterSheet sheet) {
        return sheet.values().getOrDefault("note." + CharacterSheet.Note.LANGUAGES, "");
    }

    public static List<String> known(CharacterSheet sheet) {
        var known = new LinkedHashSet<>(List.of("Common"));
        if (STARTING.complete(sheet)) known.addAll(sheet.choice(ChoiceIds.STARTING_LANGUAGES));
        for (String entry : notes(sheet).split("[,;\\r\\n|/]+")) {
            String normalized = normalize(entry);
            RECOGNIZED.stream()
                    .filter(name -> normalize(name).equals(normalized))
                    .findFirst()
                    .ifPresent(known::add);
        }
        return List.copyOf(known);
    }

    private static String normalize(String value) {
        return value.strip().replace('\u2019', '\'').toLowerCase(Locale.ROOT);
    }
}
