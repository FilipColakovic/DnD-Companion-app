package dndcompanion.ui;

import dndcompanion.application.CharacterController;
import dndcompanion.domain.character.CharacterState;
import dndcompanion.domain.character.PlaySession;
import dndcompanion.ui.character.CharacterSheetPanel;
import dndcompanion.ui.character.FeatsPanel;
import dndcompanion.ui.character.MetamagicPanel;
import dndcompanion.ui.common.AppStyle;
import dndcompanion.ui.common.ArcaneIcon;
import dndcompanion.ui.common.CharacterSummary;
import dndcompanion.ui.common.LiveView;
import dndcompanion.ui.common.ScrollPositions;
import dndcompanion.ui.common.SidebarIcon;
import dndcompanion.ui.spells.CastingPanel;
import dndcompanion.ui.spells.SpellLibraryPanel;

import java.awt.BorderLayout;
import java.awt.CardLayout;
import java.awt.Cursor;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.GridBagConstraints;
import java.awt.GridBagLayout;
import java.awt.Insets;
import java.awt.Rectangle;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Consumer;

import javax.swing.BorderFactory;
import javax.swing.JButton;
import javax.swing.JCheckBox;
import javax.swing.JComboBox;
import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JPanel;
import javax.swing.JScrollPane;
import javax.swing.Scrollable;
import javax.swing.SwingUtilities;
import javax.swing.border.EmptyBorder;

/** Desktop shell: every page uses the same character, selection, resource model and checkpoint. */
public final class GrimoirePanel extends JPanel implements LiveView {
    public static final String COMBAT = "Cast & Combat",
            METAMAGIC = "Metamagic",
            FEATS = "Feats",
            LIBRARY = "Spell Library",
            CHARACTER = "Character";
    private final CharacterController character;
    private final CastingPanel combat;
    private final SpellLibraryPanel library;
    private final MetamagicPanel metamagic;
    private final FeatsPanel feats;
    private final CharacterSheetPanel sheetEditor;
    private Consumer<CharacterState> saveAction;
    private boolean restoreConfigured;
    private final CardLayout pageLayout = new CardLayout();
    private final JPanel pages = AppStyle.section(pageLayout);
    private final JScrollPane sidebarScroll;
    private final Map<String, JButton> navigation = new LinkedHashMap<>();
    private final JLabel pendingDecisions = AppStyle.label("!", 17, true);

    private final CharacterSummary summary;
    private final JCheckBox lock = new JCheckBox("Lock saved character");
    private final JComboBox<Integer> size = new JComboBox<>(new Integer[] {12, 14, 16, 18});
    private final JButton restore;
    private final java.beans.PropertyChangeListener stateListener = event -> refresh();
    private boolean updating, disposed;
    private String currentPage = COMBAT;

    public GrimoirePanel(CharacterState state) {
        super(new BorderLayout());
        character = new CharacterController(state);
        combat = new CastingPanel(playSession(), () -> snapshot().charisma());
        combat.setSpellbookAction(() -> showPage(LIBRARY));
        library = new SpellLibraryPanel(playSession(), this::snapshot);
        metamagic = new MetamagicPanel(playSession());
        feats = new FeatsPanel(playSession(), this::snapshot);
        feats.setCharacterAction(() -> showPage(CHARACTER));
        JPanel sidebar = new Sidebar();
        sidebar.setBorder(
                BorderFactory.createCompoundBorder(
                        BorderFactory.createMatteBorder(0, 0, 2, 2, AppStyle.LINE),
                        new EmptyBorder(18, 16, 18, 16)));
        JPanel sideTop = AppStyle.section(new BorderLayout(0, 16));
        summary = new CharacterSummary(this::snapshot, playSession());
        sideTop.add(summary, BorderLayout.NORTH);
        JPanel nav = AppStyle.section(new GridBagLayout());
        addNavigation(
                nav,
                COMBAT,
                ArcaneIcon.Kind.BOLT,
                "Cast prepared spells, roll dice and track resources");
        addNavigation(
                nav,
                METAMAGIC,
                ArcaneIcon.Kind.SPARK,
                "Choose 2024 Metamagic options and inspect compatible spells");
        addNavigation(
                nav,
                FEATS,
                ArcaneIcon.Kind.SHIELD,
                "Browse PHB 2024 feats, record choices and preview milestones");
        addNavigation(
                nav,
                LIBRARY,
                ArcaneIcon.Kind.LIBRARY,
                "Search the Sorcerer spell list and choose spells");
        addNavigation(
                nav,
                CHARACTER,
                ArcaneIcon.Kind.PERSON,
                "Edit name, level, Charisma, subclass and species");
        pendingDecisions.setName("pending-character-decisions");
        pendingDecisions.getAccessibleContext().setAccessibleName("Pending character decisions");
        AppStyle.setColorRole(pendingDecisions, "error");
        pendingDecisions.setBorder(new EmptyBorder(0, 8, 0, 0));
        pendingDecisions.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
        pendingDecisions.addMouseListener(
                new java.awt.event.MouseAdapter() {
                    @Override
                    public void mouseClicked(java.awt.event.MouseEvent event) {
                        if (SwingUtilities.isLeftMouseButton(event)) showPage(CHARACTER);
                    }
                });
        JButton characterNavigation = navigation.get(CHARACTER);
        JPanel characterRow =
                new JPanel(null) {
                    @Override
                    public Dimension getPreferredSize() {
                        return characterNavigation.getPreferredSize();
                    }

                    @Override
                    public void doLayout() {
                        characterNavigation.setBounds(0, 0, getWidth(), getHeight());
                        Dimension alert = pendingDecisions.getPreferredSize();
                        pendingDecisions.setBounds(
                                getWidth() - alert.width - 16,
                                (getHeight() - alert.height) / 2,
                                alert.width,
                                alert.height);
                    }
                };
        characterRow.setOpaque(false);
        GridBagConstraints characterConstraints =
                ((GridBagLayout) nav.getLayout()).getConstraints(characterNavigation);
        nav.remove(characterNavigation);
        characterRow.add(pendingDecisions);
        characterRow.add(characterNavigation);
        nav.add(characterRow, characterConstraints);
        nav.setBorder(
                BorderFactory.createCompoundBorder(
                        BorderFactory.createMatteBorder(2, 0, 0, 0, AppStyle.LINE),
                        new EmptyBorder(14, 0, 0, 0)));
        sideTop.add(nav, BorderLayout.CENTER);
        sidebar.add(sideTop, BorderLayout.NORTH);

        JPanel bottom = AppStyle.section(new BorderLayout(0, 18));
        JButton rosterButton =
                AppStyle.compactButton("← Back to characters", () -> rosterAction.run());
        rosterButton.setName("back-to-characters");
        bottom.add(rosterButton, BorderLayout.NORTH);
        JPanel preferences = AppStyle.section(new GridBagLayout());
        AppStyle.roundButton(lock);
        lock.setName("save-lock");
        lock.setFont(new Font("SansSerif", Font.PLAIN, 13));
        lock.setToolTipText("Save the current character and protect it while experimenting");
        lock.addActionListener(
                e -> {
                    if (!updating) {
                        character.requestSaveLock(lock.isSelected());
                        refresh();
                    }
                });
        preferenceRow(preferences, lock);
        restore = AppStyle.button("Restore saved", () -> character.restoreSaved());
        restore.setName("restore-saved");
        restore.setToolTipText(
                "Return inputs, spell choices and resources to the protected checkpoint");
        preferenceRow(preferences, restore);
        JPanel fontRow = AppStyle.section(new BorderLayout(10, 0));
        fontRow.add(AppStyle.label("Text size", 12, false), BorderLayout.CENTER);
        size.setName("text-size");
        size.setToolTipText("Set the base text size across all windows");
        fontRow.add(size, BorderLayout.EAST);
        size.setPreferredSize(new Dimension(88, 36));
        size.addActionListener(
                e -> {
                    if (!updating) {
                        playSession().appearance((Integer) size.getSelectedItem());
                    }
                });
        preferenceRow(preferences, fontRow);
        bottom.add(preferences, BorderLayout.CENTER);
        sidebar.add(bottom, BorderLayout.SOUTH);
        sidebarScroll = new JScrollPane(sidebar);
        AppStyle.scrollPane(sidebarScroll);
        sidebarScroll.setPreferredSize(new Dimension(248, 0));
        sidebarScroll.setMinimumSize(new Dimension(248, 0));
        add(sidebarScroll, BorderLayout.WEST);

        JPanel workspace = AppStyle.section(new BorderLayout());
        sheetEditor = new CharacterSheetPanel(this);
        pages.add(combat, COMBAT);
        pages.add(metamagic, METAMAGIC);
        pages.add(feats, FEATS);
        pages.add(library, LIBRARY);
        pages.add(sheetEditor, CHARACTER);
        workspace.add(pages, BorderLayout.CENTER);
        add(workspace, BorderLayout.CENTER);
        character.addPropertyChangeListener("characterState", stateListener);
        showPage(COMBAT);
        refresh();
    }

    private void addNavigation(JPanel panel, String page, ArcaneIcon.Kind icon, String tooltip) {
        JButton button =
                AppStyle.navigationButton(page, new SidebarIcon(icon, 36), () -> showPage(page));
        button.setName("nav-" + page);
        button.setFont(new Font("SansSerif", Font.PLAIN, 14));
        button.setToolTipText(tooltip);
        navigation.put(page, button);
        GridBagConstraints constraints = new GridBagConstraints();
        constraints.gridx = 0;
        constraints.gridy = panel.getComponentCount();
        constraints.weightx = 1;
        constraints.fill = GridBagConstraints.HORIZONTAL;
        constraints.insets = new Insets(0, 0, 7, 0);
        panel.add(button, constraints);
    }

    public void showPage(String page) {
        if (!navigation.containsKey(page)) {
            throw new IllegalArgumentException("Unknown page: " + page);
        }
        currentPage = page;
        pageLayout.show(pages, page);
        if (COMBAT.equals(page)) ScrollPositions.openAtTop(combat);
        if (LIBRARY.equals(page)) library.scrollToTop();
        if (FEATS.equals(page)) ScrollPositions.openAtTop(feats);
        if (METAMAGIC.equals(page)) ScrollPositions.openAtTop(metamagic);
        if (CHARACTER.equals(page)) ScrollPositions.openAtTop(sheetEditor);
        navigation.forEach((title, button) -> button.setSelected(title.equals(page)));
        AppStyle.applyAppearance(this);
        revalidate();
        repaint();
    }

    private Runnable rosterAction = () -> {};

    public void setRosterAction(Runnable action) {
        rosterAction = java.util.Objects.requireNonNull(action);
    }

    public void refresh() {
        if (updating || disposed) {
            return;
        }
        updating = true;
        try {
            CharacterState state = snapshot();
            AppStyle.appearance(state.play().textSize());
            int remaining = playSession().pendingDecisions();
            pendingDecisions.setVisible(remaining > 0);
            pendingDecisions.setToolTipText(
                    remaining + " pending character decision" + (remaining == 1 ? "" : "s"));
            pendingDecisions
                    .getAccessibleContext()
                    .setAccessibleDescription(pendingDecisions.getToolTipText());
            summary.refresh();
            navigation.get(METAMAGIC).setVisible(playSession().sorcerer());
            lock.setSelected(character.isSaveLocked());
            restore.setEnabled(character.isSaveLocked());
            size.setSelectedItem(state.play().textSize());
            sheetEditor.refresh();
            AppStyle.applyAppearance(this);
            int sidebarWidth = 280 + Math.max(0, state.play().textSize() - 14) * 11;
            sidebarScroll.setPreferredSize(new Dimension(sidebarWidth, 0));
            revalidate();
        } finally {
            updating = false;
        }
    }

    public void showPreparedSpells() {
        library.showPreparedOnly();
        showPage(LIBRARY);
    }

    public void showBackgrounds() {
        showPage(FEATS);
        feats.showBackgrounds();
    }

    public String currentPage() {
        return currentPage;
    }

    public void inspectFeat(String name) {
        showPage(FEATS);
        feats.inspect(name);
    }

    public boolean canSaveNow() {
        return saveAction != null && !isSaveLocked();
    }

    public boolean canRestoreSaved() {
        return restoreConfigured;
    }

    public void saveNow() {
        if (canSaveNow()) saveAction.accept(snapshot());
    }

    public void setSaveAction(Consumer<CharacterState> action) {
        saveAction = java.util.Objects.requireNonNull(action);
        sheetEditor.refresh();
    }

    public CharacterController characterPanel() {
        return character;
    }

    public CharacterController characterController() {
        return character;
    }

    public SpellLibraryPanel libraryPanel() {
        return library;
    }

    public CastingPanel combatPanel() {
        return combat;
    }

    public PlaySession playSession() {
        return character.playSession();
    }

    public CharacterState snapshot() {
        return character.snapshot();
    }

    public void restore(CharacterState state) {
        character.restore(state);
        refresh();
        combat.recordEvent("Saved character restored.");
    }

    public boolean isSaveLocked() {
        return character.isSaveLocked();
    }

    public void setSaveLocked(boolean locked) {
        character.setSaveLocked(locked);
        refresh();
    }

    public void markSaved() {
        character.markSaved();
        refresh();
    }

    public void setSaveActions(Consumer<Boolean> onLock, Runnable onRestore) {
        restoreConfigured = true;
        character.setSaveActions(
                locked -> {
                    onLock.accept(locked);
                    refresh();
                },
                () -> {
                    onRestore.run();
                    refresh();
                });
        sheetEditor.refresh();
    }

    @Override
    public void dispose() {
        if (disposed) {
            return;
        }
        disposed = true;
        character.removePropertyChangeListener("characterState", stateListener);
        combat.dispose();
        library.dispose();
        metamagic.dispose();
        feats.dispose();
        sheetEditor.dispose();
        character.close();
    }

    private static void preferenceRow(JPanel panel, JComponent component) {
        GridBagConstraints c = new GridBagConstraints();
        c.gridx = 0;
        c.gridy = panel.getComponentCount();
        c.weightx = 1;
        c.fill = GridBagConstraints.HORIZONTAL;
        c.insets = new Insets(0, 0, 10, 0);
        panel.add(component, c);
    }

    private static final class Sidebar extends JPanel implements Scrollable {
        Sidebar() {
            super(new BorderLayout(0, 24));
            putClientProperty("surfaceRole", "low");
        }

        @Override
        public Dimension getPreferredScrollableViewportSize() {
            return getPreferredSize();
        }

        @Override
        public boolean getScrollableTracksViewportWidth() {
            return true;
        }

        @Override
        public boolean getScrollableTracksViewportHeight() {
            return getParent() != null && getParent().getHeight() >= getPreferredSize().height;
        }

        @Override
        public int getScrollableUnitIncrement(Rectangle visible, int orientation, int direction) {
            return 24;
        }

        @Override
        public int getScrollableBlockIncrement(Rectangle visible, int orientation, int direction) {
            return Math.max(24, visible.height - 24);
        }
    }
}
