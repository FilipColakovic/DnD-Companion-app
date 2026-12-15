package dndcompanion.ui.common;

import java.awt.Dimension;
import java.awt.LayoutManager;
import java.awt.Rectangle;

import javax.swing.JPanel;
import javax.swing.Scrollable;

/** Shared vertical scrolling for content that always fits the viewport width. */
public class ScrollablePanel extends JPanel implements Scrollable {
    private final Dimension viewportSize;
    private final int scrollIncrement;

    public ScrollablePanel(LayoutManager layout, Dimension viewportSize, int scrollIncrement) {
        super(layout);
        this.viewportSize = viewportSize == null ? null : new Dimension(viewportSize);
        this.scrollIncrement = scrollIncrement;
    }

    @Override
    public Dimension getPreferredScrollableViewportSize() {
        return viewportSize == null ? getPreferredSize() : new Dimension(viewportSize);
    }

    @Override
    public int getScrollableUnitIncrement(Rectangle visible, int orientation, int direction) {
        return scrollIncrement;
    }

    @Override
    public int getScrollableBlockIncrement(Rectangle visible, int orientation, int direction) {
        return Math.max(scrollIncrement, visible.height - scrollIncrement);
    }

    @Override
    public boolean getScrollableTracksViewportWidth() {
        return true;
    }

    @Override
    public boolean getScrollableTracksViewportHeight() {
        return false;
    }
}
