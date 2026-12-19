#!/usr/bin/env node
const { convertLine } = require("./convert");
const fs = require("node:fs");
const input = process.argv[2];
if (!input) { console.error("usage: timezone-cli <file>"); process.exit(1); }
for (const line of fs.readFileSync(input, "utf8").split("\n")) {
  if (line.trim()) console.log(convertLine(line));
}
