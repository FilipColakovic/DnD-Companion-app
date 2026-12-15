package dndcompanion.ui.spells;

import dndcompanion.ui.common.CardRowLayout;
import dndcompanion.ui.common.ScrollablePanel;

import java.awt.Dimension;

final class SpellCardGrid extends ScrollablePanel {
    SpellCardGrid() {
        super(new CardRowLayout(), new Dimension(650, 600), 48);
        setName("spell-card-grid");
        putClientProperty("surfaceRole", "background");
    }
}
