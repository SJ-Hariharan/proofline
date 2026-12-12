const fs = require("node:fs");
const labels = ["Paid", "Objection", "Interest", "Unclear"];
function dataset(filename) {
  let k = -1;
  const rows = [];
  for (const line of fs.readFileSync(filename, "utf8").trim().split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("[")) {
      k = labels.indexOf(line.slice(1, -1));
      if (k < 0) throw Error("Unknown class " + line);
    } else {
      if (k < 0) throw Error("Missing class");
      rows.push({ text: line, k });
    }
  }
  return rows;
}
module.exports = { dataset, labels };
