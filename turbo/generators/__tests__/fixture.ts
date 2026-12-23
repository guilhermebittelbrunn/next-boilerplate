import { readFileSync } from "node:fs";
import { join } from "node:path";

export const fixture = (name: "product" | "category") =>
    readFileSync(
        join(__dirname, "..", "crud", "fixtures", `${name}.json`),
        "utf8"
    );
