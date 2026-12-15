import { btn, esc, row, grid, stats, select, search, empty } from "./ui.js";
import { cloud } from "./store.js";

export function roster(records, filter, query, tag) {
    const live = records.filter((r) => !r.archived);
    const groups = {
        All: live,
        "Last played": live.slice(0, 1),
        Archived: records.filter((r) => r.archived),
    };
    const matches = groups[filter].filter(
        ({ stats: s, campaign }) =>
            (!tag || campaign === tag) &&
            [s.name, s.type, s.subclass, s.species, s.background, campaign]
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase()),
    );
    const campaigns = [...new Set(records.map((r) => r.campaign).filter(Boolean))].sort();
    return `<div class="roster">
        <div class="heading"><h1>Characters</h1><span class="badge">${records.length} saved</span></div>
        <div class="launch">
            <button type="button" class="create" data-do="new"><b>+</b>Create character</button>
            <button type="button" class="blue" data-do="import">Import JSON</button>
        </div>
        ${
            records.length
                ? `<section class="panel tools">${search(query, "Search characters")}
            ${campaigns.length ? select("campaign", "Campaign", [{ id: "", label: "All campaigns" }, ...campaigns], tag) : ""}
            ${row(
                Object.entries(groups)
                    .map(([k, v]) => btn(k + " (" + v.length + ")", "group", k, k === filter ? "yellow" : ""))
                    .join(""),
            )}</section>
            ${
                matches.length
                    ? grid(
                          matches
                              .map((r, i) => {
                                  const s = r.stats;
                                  return `<article class="panel character">
                    <div class="stripe color${i % 4}"><span>${esc(s.type)} · Level ${s.level}</span><span>${r.archived ? "Archived" : r.locked ? "Protected" : r.id === live[0]?.id ? "Last played" : ""}</span></div>
                    <h2>${esc(s.name)}</h2>
                    ${r.conflict ? '<p class="badge yellow">Conflict copy</p>' : ""}
                    <p>${esc([s.species, s.subclass === s.type ? "" : s.subclass, s.background, r.campaign].filter(Boolean).join(" · "))}</p>
                    ${stats(s)}
                    ${row(btn("Manage", "manage", r.id) + btn(r.archived ? "Restore" : "Open", r.archived ? "archive" : "open", r.id, "yellow"))}
                </article>`;
                              })
                              .join(""),
                      )
                    : empty("No characters match this filter.")
            }`
                : `<section class="welcome panel"><img src="app-icon.png" alt="">
            <div><small>Player’s Handbook · 2024</small><h2>Start your party</h2>
            <p>Create a Sorcerer or Fighter, or import a character exported from the desktop app.</p>
            <p>${cloud() ? "Your roster syncs automatically on devices signed in to this site with the same ChatGPT account." : "Characters stay in this browser. Export a JSON backup before changing devices or clearing site data."}</p></div></section>`
        }
    </div>`;
}

export function identityForm(record) {
    return `<form id="identity"><label>Name<input name="label" placeholder="Character name" required maxlength="60" value="${esc(record?.file.name ?? "")}" autofocus></label>
        ${
            record
                ? ""
                : select(
                      "type",
                      "Class",
                      [
                          { id: "SORCERER", label: "Sorcerer" },
                          { id: "FIGHTER", label: "Fighter · Champion" },
                      ],
                      "SORCERER",
                  )
        }
        <label>Campaign<input name="tag" placeholder="Optional" maxlength="60" value="${esc(record?.campaign ?? "")}"></label>
        <button class="yellow">${record ? "Save changes" : "Create character"}</button></form>
        ${record ? row(btn("Export JSON", "export", record.id) + btn("Copy", "copy", record.id) + btn(record.archived ? "Restore" : "Archive", "archive", record.id) + btn("Delete", "delete", record.id, "red")) : ""}`;
}
