package dndcompanion.ui.spells;

import dndcompanion.domain.spells.SpellDetails;
import java.util.Arrays;

/** Formats catalog text for the HTML detail view and the plain-text inspector. */
final class SpellText {
    private SpellText() {}

    static String rules(SpellDetails details, boolean html) {
        String[] parts = details.description().split("\n(?=### )", 2);
        String result = format(parts[0], html);
        if (parts.length == 2) {
            if (!details.higherLevels().isBlank()) {
                result += format("#### Higher-level scaling\n" + details.higherLevels(), html);
            }
            result += format(parts[1], html);
        }
        return result.strip();
    }

    static String format(String value, boolean html) {
        StringBuilder out = new StringBuilder();
        String[] headers = null;
        for (String line : value.lines().toList()) {
            if (line.startsWith("|")) {
                if (line.startsWith("|---")) {
                    continue;
                }
                String[] cells = Arrays.stream(line.substring(1).split("\\|"))
                        .map(String::strip).toArray(String[]::new);
                boolean heading = headers == null;
                if (heading) {
                    headers = cells;
                    if (!html) {
                        continue;
                    }
                    out.append("<table width='100%' border='1' cellspacing='0' cellpadding='4'>");
                }
                String tag = heading ? "th" : "td";
                if (html) {
                    out.append("<tr>");
                }
                for (int i = 0; i < cells.length; i++) {
                    if (html) {
                        out.append("<").append(tag).append(">").append(inline(cells[i], true))
                                .append("</").append(tag).append(">");
                    } else {
                        if (i > 0) {
                            out.append("  ·  ");
                        }
                        out.append(headers[i]).append(": ").append(inline(cells[i], false));
                    }
                }
                out.append(html ? "</tr>" : "\n");
                continue;
            }
            if (headers != null && html) {
                out.append("</table>");
            }
            headers = null;
            boolean heading = line.startsWith("###");
            String text = inline(line.replaceFirst("^#{3,4} ", ""), html);
            if (!html) {
                out.append(text).append("\n");
            } else if (!line.isBlank()) {
                out.append(heading ? "<h3>" : "<p>").append(text).append(heading ? "</h3>" : "</p>");
            }
        }
        if (headers != null && html) {
            out.append("</table>");
        }
        return out.toString();
    }

    private static String inline(String text, boolean html) {
        if (!html) {
            return text.replaceAll("[*_]", "");
        }
        return text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replaceAll("[*_]{2,3}([^*_]+)[*_]{2,3}", "<b>$1</b>")
                .replaceAll("[*_]([^*_]+)[*_]", "<i>$1</i>");
    }
}
