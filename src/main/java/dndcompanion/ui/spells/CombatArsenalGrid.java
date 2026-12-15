package dndcompanion.ui.spells;

import dndcompanion.ui.common.ScrollablePanel;

import java.awt.Dimension;
import java.awt.GridLayout;

import javax.swing.JViewport;

final class CombatArsenalGrid extends ScrollablePanel {
    CombatArsenalGrid() {
        super(new GridLayout(0, 1, 6, 6), new Dimension(400, 235), 64);
        setOpaque(false);
        setName("combat-arsenal-grid");
    }

    private void columns(int width) {
        ((GridLayout) getLayout()).setColumns(width >= 490 ? 2 : 1);
    }

    @Override
    public Dimension getPreferredSize() {
        columns(getParent() instanceof JViewport viewport ? viewport.getWidth() : getWidth());
        return super.getPreferredSize();
    }

    @Override
    public void doLayout() {
        columns(getWidth());
        super.doLayout();
    }
}
