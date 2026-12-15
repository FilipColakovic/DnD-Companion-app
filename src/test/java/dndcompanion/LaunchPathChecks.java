package dndcompanion;

import java.nio.file.Path;

/** Packaged save locations must work independently of the shortcut's working directory. */
public final class LaunchPathChecks {
    public static void main(String[] args) {
        String previous = System.getProperty("dndcompanion.dataDir");
        try {
            System.clearProperty("dndcompanion.dataDir");
            check(
                    Main.dataDirectory().equals(Path.of("data")),
                    "IDE keeps the existing save folder");
            Path packaged = Path.of("target", "launch path checks", "user data").toAbsolutePath();
            System.setProperty("dndcompanion.dataDir", packaged.toString());
            check(
                    Main.dataDirectory().equals(packaged),
                    "Packaged save path preserves spaces and overrides the working directory");
        } finally {
            if (previous == null) System.clearProperty("dndcompanion.dataDir");
            else System.setProperty("dndcompanion.dataDir", previous);
        }
        System.out.println(
                "Passed: IDE save-path compatibility and explicit packaged save directories.");
    }

    private static void check(boolean valid, String message) {
        if (!valid) throw new AssertionError(message);
    }
}
