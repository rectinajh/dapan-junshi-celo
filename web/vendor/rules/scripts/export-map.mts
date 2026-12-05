import { SANREN_MAP } from "../src/sanrenMap.ts";
import { writeFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const out = join(root, "server/internal/rules/sanren_map.json");
writeFileSync(out, JSON.stringify(SANREN_MAP));
console.log("wrote", out, "nodes", SANREN_MAP.nodes.length);
