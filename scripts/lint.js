// Cross-platform syntax check: runs `node --check` on index.js and every .js file under lib/.
// (Replaces the old `node --check lib/**/*.js`, which only works when the shell expands globs.)
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const root = path.join(__dirname, "..");

function collect(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collect(full);
    return entry.name.endsWith(".js") ? [full] : [];
  });
}

const files = [path.join(root, "index.js"), ...collect(path.join(root, "lib"))];
let failed = 0;

for (const file of files) {
  const res = spawnSync(process.execPath, ["--check", file], { encoding: "utf-8" });
  if (res.status !== 0) {
    failed++;
    console.error(`FAIL ${path.relative(root, file)}\n${res.stderr}`);
  }
}

console.log(`${files.length - failed}/${files.length} files OK`);
process.exit(failed ? 1 : 0);
