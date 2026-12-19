const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
dayjs.extend(utc);

function convertLine(line) {
  const [iso, zone] = line.split(" ");
  const d = dayjs.utc(iso);
  if (!d.isValid()) return line;
  return d.format("YYYY-MM-DD HH:mm:ss") + " (" + (zone || "UTC") + ")";
}
module.exports = { convertLine };
