import dndcompanion.domain.character.CharacterSheet;
import dndcompanion.domain.character.CharacterState;
import dndcompanion.domain.character.ClassId;
import dndcompanion.persistence.CharacterJson;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;

public final class CheckTransfer {
    public static void main(String[] args) throws Exception {
        var json = new CharacterJson();
        for (ClassId type : new ClassId[] {ClassId.SORCERER, ClassId.FIGHTER}) {
            var original = CharacterState.create("Željka & Maša", type);
            var sheet =
                    original.play()
                            .sheet()
                            .withNote(
                                    CharacterSheet.Note.LANGUAGES,
                                    "  Draconic: = čarolija\nDrugi \ud83e\uddd9 redak\\A")
                            .withChoice(
                                    "languages.standard", java.util.List.of("Elvish", "Dwarvish"));
            var state =
                    new CharacterState(
                            1,
                            original.charisma(),
                            original.subclass(),
                            type == ClassId.SORCERER ? Set.of("Shield", "Fire Bolt") : Set.of(),
                            original.species(),
                            original.play().withSheet(sheet),
                            original.name());
            if (args[0].equals("write")) {
                Files.writeString(Path.of("target/web-" + type + ".json"), json.encode(state));
            } else {
                var result =
                        json.decode(
                                Files.readString(Path.of("target/roundtrip-" + type + ".json")));
                if (!result.equals(state))
                    throw new AssertionError("Round trip mismatch: " + type + " " + result);
                System.out.println(
                        "Desktop / browser / desktop JSON round trip passed for " + type);
            }
        }
    }
}
