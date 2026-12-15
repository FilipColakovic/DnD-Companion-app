const { chromium } = require("../target/web-test/node_modules/playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const server = require("./preview.cjs");
async function test() {
    const browser = await chromium.launch({
        executablePath:
            process.env.BROWSER_PATH || "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
        headless: true,
    });
    const p = await browser.newPage({
        viewport: { width: 360, height: 800 },
        hasTouch: true,
        isMobile: true,
    });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
    });
    const click = async (selector) => p.locator(selector).first().click();
    const action = (id, key) => click('[data-do="' + id + '"]' + (key ? '[data-key="' + key + '"]' : ""));
    const page = (key) => click('nav [data-key="' + key + '"]');
    const capture = (name) => p.screenshot({ path: "target/web-" + name + ".png" });
    const fits = async (label) => {
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.equal(over, 0, label + " horizontal overflow");
        if (label.endsWith("Spells") || label.endsWith("Combat")) {
            const layout = await p.locator(".spell-grid").evaluate((grid) => {
                const cards = [...grid.children];
                const [first, second, third] = cards.map((c) => c.getBoundingClientRect());
                return {
                    paired: first.top === second.top && first.right < second.left && third.top > first.bottom,
                    clipped: cards.some((c) => c.scrollWidth > c.clientWidth + 1),
                    smallButtons: [...grid.querySelectorAll("button")].some((b) => b.offsetHeight < 44),
                };
            });
            assert.deepEqual(layout, { paired: true, clipped: false, smallButtons: false }, label);
        }
    };
    const saved = () =>
        p.evaluate(() =>
            Object.keys(localStorage)
                .filter((k) => k.startsWith("dndcompanion.v1."))
                .map((k) => JSON.parse(localStorage[k])),
        );
    try {
        await p.goto("http://127.0.0.1:" + server.address().port);
        await p.waitForSelector(".welcome");
        for (const width of [320, 1280]) {
            await p.setViewportSize({ width, height: 800 });
            await p.evaluate(async () => {
                const { spellRules } = await import("./library.js");
                const spells = await (await fetch("./spells.json")).json();
                const tables = {
                    Confusion: 4, Creation: 5, "Prismatic Spray": 8, Teleport: 6,
                    "Summon Aberration": 6, "Summon Construct": 6, "Summon Dragon": 6, "Animate Objects": 6,
                };
                const dialog = document.createElement("dialog");
                document.body.append(dialog);
                dialog.showModal();
                for (const spell of spells) {
                    const { name, details } = spell;
                    dialog.innerHTML = '<div class="content">' + spellRules(spell) + "</div>";
                    if (!dialog.textContent.trim() || /[�ÃÂ|*_]|âˆ|###/.test(dialog.textContent + details.source))
                        throw Error(name + " invalid spell text");
                    if (dialog.scrollWidth > dialog.clientWidth + 1) throw Error(name + " overflow");
                    const rows = [...dialog.querySelectorAll("tbody tr")];
                    if (rows.length !== (tables[name] || 0) ||
                        rows.some((r) => r.cells.length !== dialog.querySelectorAll("thead th").length))
                        throw Error(name + " invalid table");
                    if (details.description.includes("\n### ")) {
                        const block = dialog.querySelector(".stat-block");
                        if (!block || block.previousElementSibling.textContent !== details.higherLevels ||
                            !block.textContent.includes("Actions")) throw Error(name + " stat block order");
                        if (name === "Summon Aberration" &&
                            !/Aberrant Spirit.*STR.*CHA.*Traits.*Regeneration.*Whispering Aura.*Actions.*Multiattack.*Claw.*Eye Ray.*Psychic Slam/s.test(block.textContent))
                            throw Error("Aberrant Spirit incomplete");
                    }
                }
                dialog.remove();
            });
        }
        await p.setViewportSize({ width: 360, height: 800 });
        await capture("welcome");
        await action("new");
        await p.fill("[name=label]", "Maša <test> & Ž");
        await click("#identity button");
        await p.waitForSelector(".abilities");
        const sectionOrder = await p
            .locator(".workspace .panel h2")
            .evaluateAll((nodes) =>
                nodes
                    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
                    .map((n) => n.textContent.split(" · ")[0]),
            );
        assert.deepEqual(sectionOrder.slice(2, 5), ["Ability scores", "Skills", "Combat vitals"]);
        assert.deepEqual(
            await p.locator("[name=ability]").evaluateAll((nodes) => nodes.map((n) => n.value)),
            Array(6).fill(""),
        );
        await action("array", "10");
        const strength = "[name=ability][data-key=STR]";
        await click(strength);
        assert.equal(await p.inputValue(strength), "10");
        assert.equal(await p.locator('[data-do=array][data-key="10"]').count(), 0);
        await p.fill(strength, "");
        await p.press(strength, "Tab");
        await p.waitForSelector('[data-do=array][data-key="10"]');
        await p.fill("[name=ability][data-key=CHA]", "17");
        await p.press("[name=ability][data-key=CHA]", "Tab");
        await p.waitForFunction(() => document.querySelector("aside .stats .butter b").textContent === "13");
        await capture("sheet");
        await p.fill("[name=level]", "4");
        await p.press("[name=level]", "Tab");
        await p.waitForFunction(
            () => document.querySelector("aside .heading small")?.textContent === "Level 4",
        );
        assert.equal((await saved())[0].stats.level, 4);
        await p.getByText("Feat choice available").waitFor();
        await action("choiceForm", "1");
        await p.check('[value="Arcana"]');
        await p.check('[value="Deception"]');
        await click("#choices button");
        assert.equal((await saved())[0].stats.pending, 5);
        await page("Feats");
        const cardNames = () => p.locator(".workspace .grid .panel h2").allTextContents();
        const originalFeats = await cardNames();
        await p.fill("[name=query]", "telekinetic");
        await action("featInfo", "Telekinetic");
        await click("#equip button");
        await p.fill("[name=query]", "");
        assert.equal((await cardNames())[0], "Telekinetic");
        await action("remove", "Telekinetic");
        assert.deepEqual(await cardNames(), originalFeats);
        await action("featInfo", "Telekinetic");
        await click("#equip button");
        await page("Magic");
        const originalMeta = await cardNames();
        const subtleIcon = () => p.locator('.panel:has([data-key="SUBTLE"]) .icon').getAttribute("style");
        const iconBefore = await subtleIcon();
        await action("meta", "SUBTLE");
        assert.equal((await cardNames())[0], "Subtle Spell");
        assert.equal(await subtleIcon(), iconBefore);
        await action("meta", "EXTENDED");
        assert.deepEqual((await cardNames()).slice(0, 2), ["Extended Spell", "Subtle Spell"]);
        await action("meta", "EXTENDED");
        await action("meta", "SUBTLE");
        assert.deepEqual(await cardNames(), originalMeta);
        await action("meta", "SUBTLE");
        await page("Spells");
        for (const key of ["Friends", "Fire Bolt", "Blade Ward", "Mage Armor"]) await action("learn", key);
        assert.equal(await p.locator(".spell svg").count(), 0);
        await page("Combat");
        assert.equal(await p.locator(".spell svg").count(), await p.locator(".spell").count());
        await click("details.compact summary");
        for (const [key, selector] of [
            ["gear", "[data-do=weapon]"],
            ["dice", "[data-do=die]"],
            ["log", ".log"],
        ]) {
            const option = "[name=display][value=" + key + "]";
            await p.uncheck(option);
            assert.equal(await p.locator(selector).count(), 0);
            await p.check(option);
            assert.ok(await p.locator(selector).count());
        }
        await click("details.compact summary");
        assert.equal(await p.inputValue("[name=amount]"), "");
        await action("innate");
        assert.equal(await p.locator("aside .stats .butter b").innerText(), "14");
        await action("castForm", "Friends");
        await click("#cast button");
        assert.equal(await p.locator(".effects > div").count(), 2);
        await action("castForm", "Mage Armor");
        await click("#cast button");
        assert.equal(await p.locator("aside .stats b").nth(1).innerText(), "13");
        assert.equal(await p.locator(".effects > div").count(), 3);
        await p.evaluate(() => scrollTo(0, 0));
        await capture("effects");
        await action("endArmor");
        assert.equal(await p.locator("aside .stats b").nth(1).innerText(), "10");
        assert.equal(await p.locator(".effects > div").count(), 2);
        await action("castForm", "Fire Bolt");
        assert.ok((await p.locator("dialog").innerText()).includes("+5 with advantage"));
        await action("spellAttack");
        await click("#cast button");
        assert.equal((await saved())[0].stats.focus, "Friends");
        await action("castForm", "Blade Ward");
        const prompt = p.waitForEvent("dialog");
        const casting = click("#cast button");
        await (await prompt).dismiss();
        await casting;
        await action("close");
        await p.fill("[name=amount]", "1");
        await action("hurt");
        await p.fill("#conSave [name=total]", "10");
        await click("#conSave button.yellow");
        assert.equal((await saved())[0].stats.focus, "Friends");
        await p.fill("[name=amount]", "2");
        await action("hurt");
        await p.fill("#conSave [name=total]", "9");
        await click("#conSave button.yellow");
        assert.equal((await saved())[0].stats.focus, "");
        await p.fill("[name=amount]", "3");
        await action("heal");
        await action("innate");
        await page("Spells");
        assert.equal(
            await p
                .locator("nav [data-key=Magic]")
                .textContent()
                .then((s) => s.trim()),
            "Metamagic",
        );
        assert.equal(
            await p
                .locator("nav [data-key=Spells]")
                .textContent()
                .then((s) => s.trim()),
            "Spell Library",
        );
        const spellOrder = async () => {
            const cards = await p.locator(".spell").evaluateAll((nodes) =>
                nodes.map((card) => ({
                    selected: card.matches(".learned,.automatic"),
                    name: card.querySelector(".view").dataset.key,
                    level: Number(card.querySelector(".level").textContent),
                })),
            );
            assert.deepEqual(
                cards,
                [...cards].sort(
                    (a, b) =>
                        Number(b.selected) - Number(a.selected) ||
                        a.level - b.level ||
                        a.name.localeCompare(b.name, "en"),
                ),
            );
        };
        await spellOrder();
        await action("learn", "Shield");
        await p.waitForSelector('.learned [data-key="Shield"]');
        assert.ok(await p.locator(".automatic").count());
        await spellOrder();
        await action("learn", "Shield");
        assert.equal(await p.locator('.learned [data-key="Shield"]').count(), 0);
        await spellOrder();
        await action("tiers", "Cantrip");
        await action("tiers", "Level 1");
        await action("learn", "Shield");
        await spellOrder();
        await page("Combat");
        await action("castForm", "Shield");
        await p.check("[name=mod]");
        await capture("cast");
        await click("#cast button");
        const record = (await saved())[0];
        assert.equal(record.stats.slots[0].left, 2);
        assert.equal(record.stats.resources[0].left, 3);
        await click("aside summary");
        await action("lock");
        await p.fill("[name=amount]", "1");
        await action("hurt");
        await click("#home");
        await action("open");
        assert.equal(await p.locator(".stats b").first().innerText(), "18/18");
        await click("aside summary");
        await action("lock");
        for (const width of [320, 360, 390, 768, 1024, 1440]) {
            await p.setViewportSize({ width, height: width < 500 ? 700 : 900 });
            for (const view of ["Character", "Magic", "Feats", "Spells", "Combat"]) {
                await page(view);
                await fits(width + " " + view);
                if (view === "Combat") {
                    const toggle = "details:has(.reference) summary";
                    await click(toggle);
                    await fits(width + " reference");
                    assert.equal(await p.locator(".ref-scores > div").count(), 6);
                    assert.deepEqual(
                        await p
                            .locator(".ref-skills > div")
                            .evaluateAll((cols) => cols.map((c) => c.children.length)),
                        [9, 9],
                    );
                    if ([320, 1440].includes(width))
                        await p
                            .locator(".reference")
                            .screenshot({ path: "target/web-" + width + "-reference.png" });
                    await click(toggle);
                }
                if (view === "Feats" && width === 320) {
                    const cards = p.locator(".feat-card");
                    assert.equal((await cards.nth(0).boundingBox()).y, (await cards.nth(1).boundingBox()).y);
                    await cards.first().evaluate((el) => el.scrollIntoView());
                    await capture("mobile-feats");
                }
                if ([320, 1440].includes(width)) await capture(width + "-" + view);
                if (view === "Spells" && width < 500) {
                    await p.locator(".spell-grid").evaluate((grid) => grid.scrollIntoView());
                    await capture(width + "-cards");
                }
            }
        }
        const checkColumns = async () => {
            await p.waitForFunction(() => {
                const bottom = new Map();
                return [...document.querySelectorAll(".combat-panels > .panel")].every((panel) => {
                    const box = panel.getBoundingClientRect();
                    const previous = bottom.get(box.left);
                    bottom.set(box.left, box.bottom);
                    return !previous || Math.abs(box.top - previous - 16) < 1;
                });
            });
        };
        await checkColumns();
        await click(".combat-panels details.panel summary");
        await checkColumns();
        await click(".combat-panels details.panel summary");
        await checkColumns();
        await p.setViewportSize({ width: 320, height: 640 });
        await click("#prefs");
        await p.selectOption("[name=size]", "130");
        await action("close");
        for (const view of ["Character", "Magic", "Feats", "Spells", "Combat"]) {
            await page(view);
            await fits("large text " + view);
        }
        await capture("large");
        assert.equal(
            await p
                .locator("nav button span:last-of-type")
                .first()
                .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
            true,
        );
        await click("#prefs");
        await p.selectOption("[name=size]", "100");
        await action("close");
        await p.setViewportSize({ width: 1440, height: 900 });
        await click("#home");
        await action("new");
        await p.fill("[name=label]", "Fighter");
        await p.selectOption("[name=type]", "FIGHTER");
        await click("#identity button");
        await page("Combat");
        await p.fill("[name=amount]", "1");
        await action("hurt");
        await action("classForm", "secondWind");
        await click("#action button");
        assert.equal((await saved()).find((r) => r.file.name === "Fighter").stats.resources[0].left, 1);
        await click("#home");
        await capture("roster");
        await action("manage");
        await action("copy");
        assert.equal((await saved()).length, 3);
        await action("manage");
        await action("archive");
        await action("group", "Archived");
        await action("archive");
        await action("group", "All");
        await action("manage");
        await action("delete");
        await action("confirmDelete");
        await p.reload();
        await p.waitForSelector(".character");
        assert.equal((await saved()).length, 2);
        await p.setInputFiles("#upload", "target/web-SORCERER.json");
        await p.waitForFunction(() => document.querySelectorAll(".character").length === 3);
        await action("manage");
        const downloading = p.waitForEvent("download");
        await action("export");
        const download = await downloading;
        assert.equal(
            JSON.parse(fs.readFileSync(await download.path(), "utf8")).name,
            "\u017deljka & Ma\u0161a",
        );
        assert.deepEqual(errors, []);
        console.log("Browser checks passed");
    } catch (error) {
        console.error(errors);
        console.log((await p.locator("body").innerText()).slice(-900));
        await capture("error");
        throw error;
    } finally {
        await browser.close();
    }
}
server.listen(0, "127.0.0.1", () =>
    test()
        .catch((error) => {
            console.error(error);
            process.exitCode = 1;
        })
        .finally(() => server.close()),
);
