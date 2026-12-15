const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");

const server = http.createServer((req, res) => {
    const file = req.url === "/" ? "index.html" : req.url.slice(1);
    const type = {
        js: "text/javascript",
        css: "text/css",
        html: "text/html",
        json: "application/json",
        svg: "image/svg+xml",
        png: "image/png",
        md: "text/plain",
    }[path.extname(file).slice(1)];
    const location = path.join(__dirname, "dist", file);
    if (!/^[a-zA-Z0-9._-]+$/.test(file) || !type || !fs.existsSync(location)) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": type + "; charset=utf-8" });
    fs.createReadStream(location).pipe(res);
});

module.exports = server;
if (require.main === module)
    server.listen(4173, "127.0.0.1", () => console.log("DnD Companion ready at http://127.0.0.1:4173"));
