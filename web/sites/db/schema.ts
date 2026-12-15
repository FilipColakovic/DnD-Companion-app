import { primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const characters = sqliteTable(
    "characters",
    {
        owner: text("owner").notNull(),
        id: text("id").notNull(),
        revision: text("revision").notNull(),
        // A null payload records a deletion so a stale browser cannot recreate it.
        payload: text("payload"),
    },
    (table) => [primaryKey({ columns: [table.owner, table.id] })],
);
