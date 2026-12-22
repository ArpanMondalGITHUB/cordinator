import { expect, it } from "vitest";
import { openDb, seedIfEmpty } from "@/lib/db";

it("loads the seed data only once", () => {
    const db = openDb(":memory:");

    seedIfEmpty(db);
    seedIfEmpty(db); 

    expect(db.prepare("SELECT * FROM agents").all()).toHaveLength(3);
    expect(db.prepare("SELECT * FROM requests").all()).toHaveLength(9);

    db.close();
});