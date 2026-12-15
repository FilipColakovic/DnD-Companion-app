export const esc = (value) =>
    String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
export const signed = (n) => (n >= 0 ? "+" + n : String(n));
export const human = (s) => s[0] + s.slice(1).toLowerCase().replaceAll("_", " ");
export const btn = (label, action, key = "", style = "", disabled = false) =>
    `<button type="button" class="${style}" data-do="${action}" data-key="${esc(key)}" ${disabled ? "disabled" : ""}>${esc(label)}</button>`;
export const tile = (key, value, style = "") =>
    `<div class="tile ${style}"><small>${esc(key)}</small><b>${esc(value)}</b></div>`;
export const select = (name, label, options, value, key = "") =>
    `<label>${esc(label)}<select name="${name}" data-key="${esc(key)}">${options
        .map((o) => {
            const id = o.id ?? o;
            return `<option value="${esc(id)}" ${id === value ? "selected" : ""}>${esc(o.label ?? o)}</option>`;
        })
        .join("")}</select></label>`;
export const field = (name, label, value, min, max, key = "") =>
    `<label>${esc(label)}<input name="${name}" data-key="${esc(key)}" type="number" ${name === "ability" ? "" : "required"} min="${min}" max="${max}" value="${value}"></label>`;
export const check = (name, label, value, on = false, disabled = false) =>
    `<label class="check"><input type="checkbox" name="${name}" value="${esc(value)}" ${on ? "checked" : ""} ${disabled ? "disabled" : ""}>${esc(label)}</label>`;
export const icon = (i, meta = false) => {
    const x = meta ? 98 + 185 * (i % 5) : 92 + 188 * i,
        y = meta ? 127 + 190 * Math.floor(i / 5) : 131;
    return `<span aria-hidden="true" class="icon" style="background-image:url(./${meta ? "metamagic" : "sidebar"}-icons.svg);background-position:${(100 * x) / 936}% ${(100 * y) / 416}%"></span>`;
};
export const filters = (action, items, selected) =>
    ["All", ...items]
        .map((item) =>
            btn(item, action, item, (item === "All" ? !selected.size : selected.has(item)) ? "yellow" : ""),
        )
        .join("");
export const panel = (title, body, style = "") =>
    `<section class="panel ${style}"><h2>${esc(title)}</h2>${body}</section>`;
export const row = (html) => `<div class="row">${html}</div>`;
export const grid = (html) => `<div class="grid">${html}</div>`;
export const search = (value, label) =>
    `<input type="search" name="query" aria-label="${esc(label)}" placeholder="${esc(label)}" value="${esc(value)}">`;
export const empty = (label) => `<p class="empty">${esc(label)}</p>`;
export const stats = (
    s,
    playing = false,
) => `<div class="stats">${tile("HP", s.hp + "/" + s.max, "pink")}${tile("AC", s.ac)}
    ${
        s.type === "Sorcerer"
            ? (playing
                  ? tile("Spell attack", signed(s.atk), "ice")
                  : tile("SP", s.resources[0].left + "/" + s.resources[0].max, "ice")) +
              tile(playing ? "Spell save DC" : "Save DC", s.dc, "butter")
            : tile("Wind", s.resources[0].left + "/" + s.resources[0].max, "ice") +
              tile("Speed", s.speed + " ft", "butter")
    }</div>`;
export const visible = (key) => localStorage.getItem("combat." + key) !== "off";
export const dice = (log) =>
    (visible("dice")
        ? panel("Dice", row([4, 6, 8, 10, 12, 20, 100].map((n) => btn("d" + n, "die", n)).join("")))
        : "") +
    (visible("log")
        ? panel(
              "Combat log",
              `<ol class="log">${log.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>` + btn("Clear", "clear"),
          )
        : "");
