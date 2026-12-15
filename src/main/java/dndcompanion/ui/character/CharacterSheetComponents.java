package dndcompanion.ui.character;

import dndcompanion.ui.common.AppStyle;
import dndcompanion.ui.common.TextUpdates;

import java.awt.BorderLayout;
import java.awt.Component;
import java.awt.Container;
import java.awt.GridBagLayout;
import java.awt.Rectangle;

import javax.swing.BorderFactory;
import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.border.EmptyBorder;
import javax.swing.text.DefaultCaret;
import javax.swing.text.JTextComponent;

final class CharacterSheetComponents {
    private CharacterSheetComponents() {}

    static JPanel column() {
        return AppStyle.section(new GridBagLayout());
    }

    static JPanel card(String title) {
        JPanel card = FeatComponents.card(new GridBagLayout());
        FeatComponents.row(card, AppStyle.label(title, 15, true));
        return card;
    }

    static JPanel labelled(String title, JComponent component) {
        JPanel panel = AppStyle.section(new BorderLayout(0, 5));
        panel.add(AppStyle.mono(title, 10), BorderLayout.NORTH);
        panel.add(component, BorderLayout.CENTER);
        return panel;
    }

    static JPanel metric(String title, JLabel value) {
        JPanel panel = AppStyle.surfacePanel(new BorderLayout(0, 5), "low");
        panel.setBorder(
                BorderFactory.createCompoundBorder(
                        BorderFactory.createLineBorder(AppStyle.LINE),
                        new EmptyBorder(7, 7, 7, 7)));
        panel.add(AppStyle.mono(title, 9), BorderLayout.NORTH);
        panel.add(value, BorderLayout.CENTER);
        return panel;
    }

    static String signed(int number) {
        return String.format("%+d", number);
    }

    static void text(JTextComponent component, String value) {
        TextUpdates.set(component, value, true);
    }

    /** Derived field updates must not pull the page away from the field being edited. */
    static void preventUnfocusedScrolling(Container root) {
        if (root instanceof JTextComponent text
                && text.getCaret() instanceof DefaultCaret previous
                && !(previous instanceof FieldCaret)) {
            int dot = previous.getDot(), mark = previous.getMark();
            boolean visible = previous.isVisible(), selected = previous.isSelectionVisible();
            FieldCaret caret = new FieldCaret();
            caret.setBlinkRate(previous.getBlinkRate());
            caret.setUpdatePolicy(previous.getUpdatePolicy());
            text.setCaret(caret);
            caret.setDot(mark);
            caret.moveDot(dot);
            caret.setVisible(visible);
            caret.setSelectionVisible(selected);
        }
        for (Component child : root.getComponents())
            if (child instanceof Container nested) preventUnfocusedScrolling(nested);
    }

    private static final class FieldCaret extends DefaultCaret {
        @Override
        protected void adjustVisibility(Rectangle location) {
            if (getComponent() != null && getComponent().isFocusOwner())
                super.adjustVisibility(location);
        }
    }
}
