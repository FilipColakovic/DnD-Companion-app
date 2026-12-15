// Use only a local production Worker with a disposable D1 database.
const { chromium } = require("../target/web-test/node_modules/playwright-core");
const assert = require("node:assert/strict");
const origin = "http://127.0.0.1:8793";
const url = origin + "/api/characters";
const user = crypto.randomUUID();
const headers = (id) => ({
    "oai-authenticated-user-id": id,
    "oai-authenticated-user-email": "local@sites.test",
});
const list = async (id) => (await fetch(url, { headers: headers(id) })).json();

async function test() {
    assert.equal((await fetch(url)).status, 401);
    const browser = await chromium.launch({
        executablePath:
            process.env.BROWSER_PATH || "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
        headless: true,
    });
    const errors = [];
    async function device(width) {
        const p = await browser.newPage({
            viewport: { width, height: 800 },
            extraHTTPHeaders: headers(user),
        });
        p.setDefaultTimeout(15000);
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("response", (r) => {
            if (r.status() >= 400) console.log(r.status(), r.url());
        });
        await p.goto(origin);
        await synced(p);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        return p;
    }
    const synced = (p) => p.waitForSelector("#sync[data-state=ok]");
    const action = (p, id) =>
        p
            .locator('[data-do="' + id + '"]')
            .first()
            .click();
    const refresh = async (p) => {
        await p.click("#sync");
    };
    const name = (p) => p.locator("aside h2").first().innerText();
    const rename = async (p, value) => {
        await p.fill("[name=name]", value);
        await p.press("[name=name]", "Tab");
        await p.click("h1");
    };
    try {
        const a = await device(1280);
        await action(a, "new");
        await a.fill("[name=label]", "Mage");
        await a.click("#identity button");
        await synced(a);
        const first = await list(user);
        assert.equal(first.entries.length, 1);
        const b = await device(320);
        await action(b, "open");
        await action(b, "page");
        assert.equal(await name(b), "MAGE");
        await b.click("nav [data-key=Character]");
        await rename(a, "Luna");
        await synced(a);
        await refresh(b);
        await b.waitForFunction(() => document.querySelector("aside h2").textContent === "Luna");
        await b.context().setOffline(true);
        await rename(b, "Offline");
        await b.waitForSelector("#sync[data-state=error]");
        await rename(a, "Online");
        await synced(a);
        await b.context().setOffline(false);
        await synced(b);
        assert.equal(await name(b), "OFFLINE");
        await b.click("#home");
        await b.waitForSelector(".character .badge");
        assert.equal(await b.locator(".character").count(), 2);
        await a.click("#home");
        await refresh(a);
        await a.waitForSelector(".character .badge");
        const other = crypto.randomUUID();
        const separate = await list(other);
        assert.equal(separate.entries.length, 0);
        const id = first.entries[0].id;
        assert.equal(
            (
                await fetch(url + "?id=" + id, {
                    headers: { ...headers(other), "X-Companion-Account": separate.account },
                })
            ).status,
            404,
        );
        const put = (who, account, base) =>
            fetch(url, {
                method: "PUT",
                headers: {
                    ...headers(who),
                    "Content-Type": "application/json",
                    "X-Companion-Account": account,
                },
                body: JSON.stringify({ id, revision: crypto.randomUUID(), base, data: null }),
            });
        assert.equal((await put(other, first.account, null)).status, 403);
        assert.equal((await put(user, first.account, first.entries[0].revision)).status, 409);
        await action(a, "manage");
        await action(a, "delete");
        await action(a, "confirmDelete");
        await synced(a);
        await refresh(b);
        await b.waitForFunction(() => document.querySelectorAll(".character").length === 1);
        await b.reload({ waitUntil: "commit" });
        await synced(b);
        assert.equal(await b.locator(".character").count(), 1);
        await action(a, "open");
        await a.click("aside summary");
        await action(a, "lock");
        await synced(a);
        await a.fill("[name=amount]", "1");
        await action(a, "hurt");
        await refresh(b);
        await b.waitForFunction(() => document.querySelector(".stripe").textContent.includes("Protected"));
        await action(b, "open");
        assert.notEqual(
            await a.locator(".stats b").first().innerText(),
            await b.locator(".stats b").first().innerText(),
        );
        assert.deepEqual(errors, []);
        console.log(
            "Sync checks passed: account isolation, two devices, offline conflicts, stale writes, deletion, protected saves.",
        );
    } finally {
        await browser.close();
    }
}
test().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
