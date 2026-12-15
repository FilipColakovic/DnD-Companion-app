package dndcompanion.ui.common;

import java.awt.Component;
import java.awt.Container;
import java.awt.Dimension;
import java.awt.GridLayout;
import java.util.Arrays;

/** Responsive library rows: equal column widths, with each row measured independently. */
public final class CardRowLayout extends GridLayout {
    public CardRowLayout() {
        super(0, 2, 8, 8);
    }

    private int columns(Container parent) {
        return parent.getWidth() >= 580 + Math.max(0, AppStyle.textSize() - 14) * 30 ? 2 : 1;
    }

    private int[] heights(Container parent, int width) {
        Component[] children = parent.getComponents();
        int columns = getColumns();
        int[] heights = new int[(children.length + columns - 1) / columns];
        for (int index = 0; index < children.length; index++) {
            Component child = children[index];
            child.setSize(width, Math.max(1, child.getPreferredSize().height));
            layoutChildren(child);
            heights[index / columns] =
                    Math.max(heights[index / columns], child.getPreferredSize().height);
        }
        return heights;
    }

    private static void layoutChildren(Component child) {
        if (child instanceof Container container) {
            container.doLayout();
            for (Component nested : container.getComponents()) layoutChildren(nested);
        }
    }

    @Override
    public Dimension minimumLayoutSize(Container parent) {
        return new Dimension(0, 0);
    }

    @Override
    public Dimension preferredLayoutSize(Container parent) {
        setColumns(columns(parent));
        int width = parent.getWidth() > 0 ? parent.getWidth() : 650;
        int columnWidth = Math.max(1, (width - (getColumns() - 1) * getHgap()) / getColumns());
        int[] heights = heights(parent, columnWidth);
        return new Dimension(
                width, Arrays.stream(heights).sum() + Math.max(0, heights.length - 1) * getVgap());
    }

    @Override
    public void layoutContainer(Container parent) {
        setColumns(columns(parent));
        int columns = getColumns();
        int width = Math.max(1, (parent.getWidth() - (columns - 1) * getHgap()) / columns);
        int[] heights = heights(parent, width);
        int y = 0;
        Component[] children = parent.getComponents();
        for (int row = 0; row < heights.length; row++) {
            for (int column = 0; column < columns; column++) {
                int index = row * columns + column;
                if (index < children.length)
                    children[index].setBounds(column * (width + getHgap()), y, width, heights[row]);
            }
            y += heights[row] + getVgap();
        }
    }
}
