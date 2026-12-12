// Parse a local two-column CSV/TSV into the same visible, editable notes as pasted input.
(function (root) {
  "use strict";
  function readNotes(input, ext = "txt") {
    const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    if (text.includes("\0")) throw Error("Choose a UTF-8 text or CSV file.");
    if (!["csv", "tsv"].includes(ext)) return text;
    const sep = ext === "tsv" ? "\t" : ",";
    const rows = [];
    let cell = "",
      row = [],
      quoted = false,
      closed = false;
    const fail = () => {
      throw Error(
        "Check the quotation marks in row " + (rows.length + 1) + ".",
      );
    };
    for (let i = 0; i <= text.length; i++) {
      const c = text[i] ?? "\n";
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (c === sep || c === "\n") {
        row.push(cell.trim());
        cell = "";
        closed = false;
        if (c === "\n") {
          if (row.length > 1 || row[0]) rows.push(row);
          row = [];
        }
      } else if (c === '"') {
        if (cell.trim() || closed) fail();
        cell = "";
        quoted = true;
      } else if (closed && c.trim()) fail();
      else cell += c;
    }
    if (quoted) fail();
    const headers = rows.shift()?.map((s) => s.toLowerCase()) || [];
    const id = headers.findIndex((s) =>
      ["speaker", "speaker id", "id", "name"].includes(s),
    );
    const quote = headers.findIndex((s) =>
      ["quote", "text", "statement"].includes(s),
    );
    if (id === -1 || quote === -1)
      throw Error("Add a header with speaker and quote columns.");
    return rows
      .map((r, i) => {
        if (
          r.length !== headers.length ||
          !r[id] ||
          /[:\n]/.test(r[id]) ||
          !r[quote]
        )
          throw Error(
            "Check the ID, quote and number of columns on row " + (i + 2) + ".",
          );
        return r[id] + ": " + r[quote].replace(/\n/g, " ");
      })
      .join("\n");
  }
  if (typeof module !== "undefined") module.exports = { readNotes };
  else root.readNotes = readNotes;
})(globalThis);
