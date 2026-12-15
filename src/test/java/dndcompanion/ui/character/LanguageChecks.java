package dndcompanion.ui.character;

import dndcompanion.application.CharacterController;
import dndcompanion.domain.character.CharacterSheet;
import dndcompanion.domain.character.CharacterState;
import dndcompanion.domain.character.ChoiceIds;
import dndcompanion.domain.character.ClassId;
import dndcompanion.domain.character.LanguageRules;
import dndcompanion.domain.character.PlayState;
import dndcompanion.domain.character.SorcererRules;
import dndcompanion.domain.character.Species;
import dndcompanion.persistence.CharacterJson;
import dndcompanion.persistence.SQLiteCharacterRepository;
import dndcompanion.ui.GrimoirePanel;

import java.awt.Component;
import java.awt.Container;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Set;

import javax.swing.JButton;
import javax.swing.JCheckBox;
import javax.swing.JFrame;
import javax.swing.JTextArea;
import javax.swing.SwingUtilities;

public final class LanguageChecks {
    public static void main(String[] args) throws Exception {
        check(
                LanguageRules.STANDARD.size() == 9
                        && !LanguageRules.STANDARD.contains("Common")
                        && !LanguageRules.STANDARD.contains("Deep Speech"),
                "Two choices use the PHB standard table, excluding automatic Common and rare"
                    + " languages");
        for (var invalid :
                List.of(
                        List.of("Elvish"),
                        List.of("Elvish", "Elvish"),
                        List.of("Common", "Elvish"),
                        List.of("Deep Speech", "Elvish"))) {
            try {
                CharacterSheet.defaults().withChoice(ChoiceIds.STARTING_LANGUAGES, invalid);
                throw new AssertionError("Invalid language choice accepted: " + invalid);
            } catch (IllegalArgumentException expected) {
            }
        }
        for (ClassId id : List.of(ClassId.SORCERER, ClassId.FIGHTER)) {
            try (var editor = new CharacterController(CharacterState.create("Languages", id))) {
                var session = editor.playSession();
                check(
                        session.languages().equals(List.of("Common")),
                        "Common is automatic for " + id);
                session.setSheet(
                        session.sheet()
                                .withChoice(
                                        ChoiceIds.STARTING_LANGUAGES,
                                        List.of("Elvish", "Draconic")));
                for (Species species : Species.values()) {
                    editor.selectSpecies(species);
                    check(
                            session.languages().equals(List.of("Common", "Elvish", "Draconic")),
                            "Origin languages survive species changes: " + species);
                }
                session.setSheet(session.sheet().withChoice(ChoiceIds.BACKGROUND, List.of("Sage")));
                check(
                        session.languages().size() == 3,
                        "Background does not invent extra PHB 2024 languages");
                String notes =
                        "Common; ELVISH, Deep Speech\n"
                            + "Thieves\u2019 Cant\n"
                            + "Custom village language; Thieves' Tools";
                session.setSheet(session.sheet().withNote(CharacterSheet.Note.LANGUAGES, notes));
                check(
                        session.languages()
                                .equals(
                                        List.of(
                                                "Common",
                                                "Elvish",
                                                "Draconic",
                                                "Deep Speech",
                                                "Thieves' Cant")),
                        "Manual languages merge without duplicates or treating tools as languages");
                var snapshot = editor.snapshot();
                check(
                        PlayState.decode(snapshot.play().encode())
                                .sheet()
                                .equals(snapshot.play().sheet()),
                        "Language selections and notes survive play encoding");
                var codec = new CharacterJson();
                check(
                        codec.decode(codec.encode(snapshot)).equals(snapshot),
                        "Language data survives character JSON");
                Path directory = Files.createTempDirectory(Path.of("target"), "language-check-");
                var repository = new SQLiteCharacterRepository(directory.resolve("characters.db"));
                var uuid = repository.create(snapshot);
                repository.save(uuid, snapshot, true);
                var reopened =
                        new SQLiteCharacterRepository(directory.resolve("characters.db"))
                                .load(uuid);
                check(
                        reopened.locked() && reopened.state().equals(snapshot),
                        "Language data and protection survive SQLite reopen");
                editor.restore(reopened.state());
                check(
                        LanguageRules.notes(session.sheet()).equals(notes),
                        "Original mixed/custom notes remain unchanged");
            }
        }
        SwingUtilities.invokeAndWait(LanguageChecks::characterControls);
        System.out.println(
                "Passed: PHB language choices, automatic Common, species/background independence,"
                    + " manual-note preservation, JSON/SQLite round trips and actual Character"
                    + " controls.");
    }

    private static void characterControls() {
        var workspace =
                new GrimoirePanel(
                        new CharacterState(
                                3, 17, SorcererRules.Subclass.WILD_MAGIC, Set.of(), Species.ORC));
        JFrame frame = new JFrame();
        frame.setContentPane(workspace);
        frame.setSize(1480, 960);
        frame.setVisible(true);
        try {
            var session = workspace.playSession();
            session.setSheet(
                    session.sheet()
                            .withChoice(ChoiceIds.SORCERER_SKILLS, List.of("Arcana", "Deception")));
            workspace.showPage(GrimoirePanel.CHARACTER);
            check(
                    session.pendingDecisions() == 1,
                    "Missing languages trigger the Character reminder");
            JButton confirm =
                    accessible(workspace, JButton.class, "Confirm " + ChoiceIds.STARTING_LANGUAGES);
            check(!confirm.isEnabled(), "Cannot confirm zero languages");
            accessible(workspace, JCheckBox.class, ChoiceIds.STARTING_LANGUAGES + " option Elvish")
                    .doClick(0);
            check(!confirm.isEnabled(), "Cannot confirm only one language");
            accessible(
                            workspace,
                            JCheckBox.class,
                            ChoiceIds.STARTING_LANGUAGES + " option Draconic")
                    .doClick(0);
            check(
                    !accessible(
                                    workspace,
                                    JCheckBox.class,
                                    ChoiceIds.STARTING_LANGUAGES + " option Dwarvish")
                            .isEnabled(),
                    "Cannot choose a third starting language");
            confirm.doClick(0);
            check(
                    session.pendingDecisions() == 0,
                    "Language confirmation clears the pending reminder");
            JTextArea summary = accessible(workspace, JTextArea.class, "Known languages");
            check(
                    summary.getText().equals("Common, Draconic, Elvish"),
                    "Confirmed languages immediately appear under Training & Gear");
            JTextArea notes =
                    accessible(workspace, JTextArea.class, "Additional languages and notes");
            notes.setText("Deep Speech");
            check(
                    summary.getText().contains("Deep Speech"),
                    "Editing additional languages updates the effective display");
            session.setRemainingPoints(2);
            check(
                    notes.getText().equals("Deep Speech") && summary.getText().contains("Draconic"),
                    "Resource refresh preserves language input and grants");
            session.setSheet(session.sheet().withChoice(ChoiceIds.STARTING_LANGUAGES, List.of()));
            check(
                    session.languages().equals(List.of("Common", "Deep Speech"))
                            && session.pendingDecisions() == 1,
                    "Clearing starting choices removes only their grants and restores the"
                        + " reminder");
        } finally {
            workspace.dispose();
            frame.dispose();
        }
    }

    private static <T extends Component> T accessible(Container root, Class<T> type, String name) {
        for (Component child : root.getComponents()) {
            if (type.isInstance(child)
                    && child.getAccessibleContext() != null
                    && name.equals(child.getAccessibleContext().getAccessibleName()))
                return type.cast(child);
            if (child instanceof Container nested) {
                T result = accessible(nested, type, name);
                if (result != null) return result;
            }
        }
        return null;
    }

    private static void check(boolean condition, String message) {
        if (!condition) throw new AssertionError(message);
    }
}
