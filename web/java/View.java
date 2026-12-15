package dndcompanion.web;

import org.teavm.jso.JSBody;
import org.teavm.jso.JSObject;
import org.teavm.jso.core.JSObjects;

/** Plain browser objects. No character data is ever interpreted as markup or script. */
final class View {
    private View() {}

    @JSBody(
            params = {"target", "key", "value"},
            script = "target[key] = value;")
    private static native void put(JSObject target, String key, String value);

    @JSBody(
            params = {"target", "key", "value"},
            script = "target[key] = value;")
    private static native void put(JSObject target, String key, JSObject value);

    @JSBody(
            params = {"target", "key", "value"},
            script = "target[key] = value;")
    private static native void put(JSObject target, String key, int value);

    @JSBody(
            params = {"target", "key", "value"},
            script = "target[key] = value;")
    private static native void put(JSObject target, String key, boolean value);

    static JSObject obj(Object... pairs) {
        JSObject row = JSObjects.createWithoutProto();
        for (int i = 0; i < pairs.length; i += 2) {
            String key = (String) pairs[i];
            Object value = pairs[i + 1];
            if (value instanceof Integer n) put(row, key, n.intValue());
            else if (value instanceof Boolean b) put(row, key, b.booleanValue());
            else if (value instanceof String text) put(row, key, text);
            else put(row, key, (JSObject) value);
        }
        return row;
    }

    @JSBody(script = "return [];")
    static native JSObject list();

    @JSBody(
            params = {"list", "value"},
            script = "list.push(value);")
    static native void add(JSObject list, JSObject value);

    @JSBody(
            params = {"list", "value"},
            script = "list.push(value);")
    static native void add(JSObject list, String value);

    static JSObject strings(Iterable<String> values) {
        JSObject result = list();
        for (String value : values) add(result, value);
        return result;
    }

    static JSObject options(Enum<?>[] values) {
        var items = list();
        for (var v : values) add(items, obj("id", v.name(), "label", v.toString()));
        return items;
    }
}
