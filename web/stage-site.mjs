// Overlay only deployable web files on an isolated ChatGPT Sites Vinext checkout.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const web = fileURLToPath(new URL(".", import.meta.url));
const root = path.resolve(process.argv[2] || "target/companion-site");
const manifestPath = path.join(root, ".openai/hosting.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (manifest.static || !fs.existsSync(path.join(root, "app/chatgpt-auth.ts")))
    throw Error("Use a Vinext starter checkout.");
if (manifest.d1 && manifest.d1 !== "DB") throw Error("Unexpected D1 binding.");
fs.writeFileSync(manifestPath, JSON.stringify({ ...manifest, d1: "DB" }, null, 2) + "\n");
for (const dir of ["app", "db", "drizzle"])
    fs.cpSync(path.join(web, "sites", dir), path.join(root, dir), { recursive: true });

const output = path.join(root, "public");
const files = JSON.parse(fs.readFileSync(path.join(web, "assets.json"), "utf8"));
for (const file of files) {
    const source = path.join(web, "dist", file);
    if (file === "index.html") {
        const html = fs
            .readFileSync(source, "utf8")
            .replace('<html lang="en">', '<html lang="en" data-sync="/api/characters">');
        if (!html.includes("data-sync=")) throw Error("Missing sync endpoint.");
        fs.writeFileSync(path.join(output, "companion.html"), html);
    } else fs.copyFileSync(source, path.join(output, file));
}
