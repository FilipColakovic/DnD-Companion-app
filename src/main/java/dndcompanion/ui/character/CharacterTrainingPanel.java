package dndcompanion.ui.character;

import static dndcompanion.ui.character.CharacterSheetComponents.card;
import static dndcompanion.ui.character.CharacterSheetComponents.labelled;
import static dndcompanion.ui.character.CharacterSheetComponents.text;

import dndcompanion.domain.character.CharacterSheet;
import dndcompanion.domain.character.CharacterSheet.Note;
import dndcompanion.domain.character.CharacterState;
import dndcompanion.domain.character.EquipmentRules;
import dndcompanion.domain.character.LanguageRules;
import dndcompanion.domain.character.PlaySession;
import dndcompanion.ui.common.AppStyle;

import java.awt.BorderLayout;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import javax.swing.BorderFactory;
import javax.swing.JComboBox;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JTextArea;

final class CharacterTrainingPanel extends JPanel {
    private final PlaySession session;
    private final Map<String, JComboBox<String>> equipment = new HashMap<>();
    private final javax.swing.JLabel equipmentSummary = AppStyle.label("", 12, false);
    private final JTextArea languages = new JTextArea(2, 16),
            knownLanguages = FeatComponents.text("", 12),
            training = new JTextArea(3, 16),
            grantedTools = FeatComponents.text("", 12);

    CharacterTrainingPanel(CharacterFormBindings bindings) {
        super(new BorderLayout());
        setOpaque(false);
        session = bindings.session;
        JPanel gear = card("TRAINING & GEAR");
        for (var choice : EquipmentRules.choices()) {
            JComboBox<String> selector = new JComboBox<>(choice.options().toArray(String[]::new));
            selector.getAccessibleContext().setAccessibleName(choice.title());
            selector.addActionListener(
                    event -> {
                        if (!bindings.updating.getAsBoolean())
                            session.setSheet(
                                    session.sheet()
                                            .withChoice(
                                                    choice.id(),
                                                    List.of((String) selector.getSelectedItem())));
                    });
            equipment.put(choice.id(), selector);
            FeatComponents.row(
                    gear, labelled(choice.title().toUpperCase(java.util.Locale.ROOT), selector));
        }
        FeatComponents.row(gear, equipmentSummary);
        FeatComponents.row(
                gear,
                labelled(
                        "HEALER'S KIT USES",
                        bindings.field(CharacterSheet.Field.HEALER_KIT_USES, "Healer's Kit uses")));
        training.setLineWrap(true);
        training.setWrapStyleWord(true);
        languages.setLineWrap(true);
        languages.setWrapStyleWord(true);
        training.getAccessibleContext().setAccessibleName("Training and equipment notes");
        languages.getAccessibleContext().setAccessibleName("Additional languages and notes");
        knownLanguages.setName("known-character-languages");
        knownLanguages.getAccessibleContext().setAccessibleName("Known languages");
        bindings.bindText(
                training,
                value -> session.setSheet(session.sheet().withNote(Note.TRAINING, value)));
        bindings.bindText(
                languages,
                value -> session.setSheet(session.sheet().withNote(Note.LANGUAGES, value)));
        JScrollPane trainingInput = FeatComponents.scroll(training),
                languageInput = FeatComponents.scroll(languages);
        trainingInput.setBorder(BorderFactory.createLineBorder(AppStyle.LINE));
        languageInput.setBorder(BorderFactory.createLineBorder(AppStyle.LINE));
        FeatComponents.row(gear, labelled("WEAPON / ARMOR TRAINING & EQUIPMENT", trainingInput));
        grantedTools.getAccessibleContext().setAccessibleName("Granted tool proficiencies");
        FeatComponents.row(gear, grantedTools);
        FeatComponents.row(gear, labelled("LANGUAGES", knownLanguages));
        FeatComponents.row(gear, labelled("ADDITIONAL LANGUAGES & NOTES", languageInput));
        add(gear);
    }

    void refresh(CharacterState state, CharacterSheet sheet) {
        text(training, session.trainingNotes());
        text(languages, LanguageRules.notes(sheet));
        text(knownLanguages, String.join(", ", session.languages()));
        equipment.forEach(
                (id, selector) ->
                        selector.setSelectedItem(
                                sheet.choice(id).stream()
                                        .findFirst()
                                        .orElse(
                                                id.equals("equipment.armor")
                                                        ? "Unarmored"
                                                        : id.equals("equipment.weapon")
                                                                ? "Quarterstaff"
                                                                : id.equals("equipment.offhand")
                                                                        ? "None"
                                                                        : "No shield")));
        var weapon = EquipmentRules.weapon(sheet);
        equipmentSummary.setText(
                "AC "
                        + session.armorClass(state.charisma())
                        + " · Speed "
                        + session.speed()
                        + " ft · "
                        + weapon.damage()
                        + " / "
                        + weapon.mastery());
        equipmentSummary.setToolTipText(session.equipmentCastingError());
        if (!sheet.note(Note.CRAFTED_ITEM).isBlank())
            equipmentSummary.setToolTipText(
                    "Temporary crafted gear: "
                            + sheet.note(Note.CRAFTED_ITEM)
                            + " (expires at next Long Rest)");
        List<String> tools = session.grantedTools();
        text(
                grantedTools,
                "Granted tools: "
                        + String.join(", ", tools)
                        + "\n"
                        + dndcompanion.domain.character.FeatEffects.passives(
                                sheet, session.feats().keySet()));
        grantedTools.setVisible(!grantedTools.getText().isBlank());
    }
}
