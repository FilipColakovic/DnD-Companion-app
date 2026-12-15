package dndcompanion.ui.character;

import dndcompanion.domain.character.CharacterState;
import dndcompanion.domain.character.SorcererRules;
import dndcompanion.domain.character.Species;
import dndcompanion.ui.GrimoirePanel;

import java.awt.Component;
import java.awt.Container;
import java.awt.Point;
import java.util.List;
import java.util.Set;

import javax.swing.JButton;
import javax.swing.JComboBox;
import javax.swing.JFrame;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.JSpinner;
import javax.swing.SwingUtilities;
import javax.swing.text.JTextComponent;

/** Real focused edits must not reveal another field while its derived values refresh. */
public final class CharacterScrollChecks {
    private static GrimoirePanel workspace;
    private static JFrame frame;
    private static JScrollPane page;

    public static void main(String[] args) throws Exception {
        for (int size : new int[] {12, 14, 18}) {
            for (int width : new int[] {1000, 1480}) {
                SwingUtilities.invokeAndWait(() -> open(size, width));
                try {
                    settle();
                    editText("Character name", "x");
                    editSpinner("STR score", 2);
                    editSpinner("CON score", 2);
                    editText("Training and equipment notes", "x");
                    editText("Additional languages and notes", "Deep Speech");
                    editSpinner("Current hit points", -1);
                    JComboBox<?>[] armor = {null};
                    SwingUtilities.invokeAndWait(
                            () -> armor[0] = accessible(workspace, JComboBox.class, "Worn armor"));
                    stableEdit(armor[0], () -> armor[0].setSelectedItem("Plate"));
                    JButton[] skill = {null};
                    SwingUtilities.invokeAndWait(
                            () ->
                                    skill[0] =
                                            accessible(
                                                    workspace,
                                                    JButton.class,
                                                    "Proficiency for Perception"));
                    stableEdit(skill[0], () -> skill[0].doClick(0));
                    SwingUtilities.invokeAndWait(
                            () -> {
                                workspace.showPage(GrimoirePanel.COMBAT);
                                workspace.showPage(GrimoirePanel.CHARACTER);
                            });
                    settle();
                    SwingUtilities.invokeAndWait(
                            () ->
                                    check(
                                            page.getViewport().getViewPosition().y == 0,
                                            "Explicit navigation still opens Character at the"
                                                    + " top"));
                } finally {
                    SwingUtilities.invokeAndWait(
                            () -> {
                                workspace.dispose();
                                frame.dispose();
                            });
                }
            }
        }
        System.out.println(
                "Passed: focused typing, ability/HP edits, equipment and skill changes preserve"
                    + " scroll and focus at normal/narrow widths and text sizes 12/14/18; explicit"
                    + " navigation still opens at the top.");
    }

    private static void open(int size, int width) {
        workspace =
                new GrimoirePanel(
                        new CharacterState(
                                3, 17, SorcererRules.Subclass.WILD_MAGIC, Set.of(), Species.ORC));
        workspace
                .playSession()
                .setSheet(
                        workspace
                                .playSession()
                                .sheet()
                                .withChoice("sorcerer.skills", List.of("Arcana", "Deception"))
                                .withChoice("languages.standard", List.of("Elvish", "Draconic")));
        workspace.playSession().appearance(size);
        frame = new JFrame();
        frame.setContentPane(workspace);
        frame.setSize(width, 900);
        frame.setVisible(true);
        workspace.showPage(GrimoirePanel.CHARACTER);
    }

    private static void editText(String name, String value) throws Exception {
        JTextComponent[] input = {null};
        SwingUtilities.invokeAndWait(
                () -> input[0] = accessible(workspace, JTextComponent.class, name));
        stableEdit(input[0], () -> input[0].replaceSelection(value));
        SwingUtilities.invokeAndWait(
                () -> check(input[0].getText().endsWith(value), "Typed text remains: " + name));
        int[] dot = {0}, mark = {0};
        SwingUtilities.invokeAndWait(
                () -> {
                    input[0].select(0, Math.min(3, input[0].getDocument().getLength()));
                    dot[0] = input[0].getCaret().getDot();
                    mark[0] = input[0].getCaret().getMark();
                });
        settle();
        Point[] position = {null};
        SwingUtilities.invokeAndWait(
                () -> {
                    position[0] = page.getViewport().getViewPosition();
                    workspace.playSession().setRemainingPoints(2);
                });
        settle();
        SwingUtilities.invokeAndWait(
                () -> {
                    check(
                            page.getViewport().getViewPosition().equals(position[0]),
                            "Resource refresh preserves edit position");
                    check(
                            input[0].getCaret().getDot() == dot[0]
                                    && input[0].getCaret().getMark() == mark[0],
                            "Resource refresh preserves text selection");
                });
    }

    private static void editSpinner(String name, int difference) throws Exception {
        JSpinner[] spinner = {null};
        SwingUtilities.invokeAndWait(
                () -> spinner[0] = accessible(workspace, JSpinner.class, name));
        JTextComponent editor = ((JSpinner.DefaultEditor) spinner[0].getEditor()).getTextField();
        stableEdit(
                editor,
                () ->
                        spinner[0].setValue(
                                ((Number) spinner[0].getValue()).intValue() + difference));
    }

    private static void stableEdit(Component field, Runnable edit) throws Exception {
        SwingUtilities.invokeAndWait(
                () -> {
                    page = mainScroll(field);
                    Point target =
                            SwingUtilities.convertPoint(field, 0, 0, page.getViewport().getView());
                    int maximum =
                            Math.max(
                                    0,
                                    page.getViewport().getViewSize().height
                                            - page.getViewport().getExtentSize().height
                                            - 80);
                    page.getViewport()
                            .setViewPosition(
                                    new Point(0, Math.min(maximum, Math.max(0, target.y - 160))));
                });
        settle();
        SwingUtilities.invokeAndWait(
                () -> {
                    field.requestFocusInWindow();
                    if (field instanceof JTextComponent text)
                        text.setCaretPosition(text.getDocument().getLength());
                });
        settle();
        Point[] before = {null};
        SwingUtilities.invokeAndWait(
                () -> {
                    check(field.isFocusOwner(), "Input acquired focus before edit");
                    before[0] = page.getViewport().getViewPosition();
                    edit.run();
                });
        settle();
        SwingUtilities.invokeAndWait(
                () -> {
                    check(
                            page.getViewport().getViewPosition().equals(before[0]),
                            "Editing moved the page: "
                                    + before[0]
                                    + " -> "
                                    + page.getViewport().getViewPosition());
                    check(field.isFocusOwner(), "Input retains focus after edit");
                });
    }

    private static JScrollPane mainScroll(Component child) {
        for (Component current = child; current != null; current = current.getParent())
            if (current instanceof JScrollPane scroll
                    && scroll.getViewport().getView() instanceof JPanel) return scroll;
        throw new AssertionError("Character page scroll pane is missing");
    }

    private static void settle() throws Exception {
        Thread.sleep(30);
        for (int tick = 0; tick < 3; tick++)
            SwingUtilities.invokeAndWait(
                    () -> {
                        frame.validate();
                        layout(workspace);
                    });
    }

    private static void layout(Container root) {
        root.doLayout();
        for (Component child : root.getComponents())
            if (child instanceof Container nested) layout(nested);
    }

    private static <T extends Component> T accessible(Container root, Class<T> type, String name) {
        for (Component child : root.getComponents()) {
            if (type.isInstance(child)
                    && child.getAccessibleContext() != null
                    && name.equals(child.getAccessibleContext().getAccessibleName()))
                return type.cast(child);
            if (child instanceof Container nested) {
                T found = accessible(nested, type, name);
                if (found != null) return found;
            }
        }
        return null;
    }

    private static void check(boolean success, String message) {
        if (!success) throw new AssertionError(message);
    }
}
