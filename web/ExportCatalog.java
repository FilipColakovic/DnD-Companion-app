import dndcompanion.persistence.SQLiteSpellRepository;

import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Path;

public final class ExportCatalog {
    public static void main(String[] args) throws Exception {
        var entries = new SQLiteSpellRepository(Path.of(args[0])).all().values();
        JsonMapper.builder().build().writeValue(Path.of(args[1]).toFile(), entries);
    }
}
