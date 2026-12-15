package dndcompanion.persistence;

import dndcompanion.domain.spells.SpellRepository;

/** Desktop binding. The web build supplies the same entries from a static catalog. */
public final class BundledSpells {
    private BundledSpells() {}

    public static SpellRepository bundled() {
        return SQLiteSpellRepository.bundled();
    }
}
