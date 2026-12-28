// Run node scripts/build-locations.mjs <directory> with the extracted GeoNames
// countryInfo, admin1CodesASCII and cities1000 text files. See public/locations/credits.txt.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const source = process.argv[2];
if (!source) throw new Error("Provide the GeoNames input directory");
function rows(name) {
  return readFileSync(join(source, name + ".txt"), "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => line.split("\t"));
}
const sort = (a, b) => a.localeCompare(b, "en");
const countries = new Map();
const regions = new Map();
for (const [code, , , , name] of rows("countryInfo")) {
  if (["AN", "CS"].includes(code)) continue; // Retired codes
  countries.set(code, name);
  regions.set(code, new Map());
}
for (const [id, region] of rows("admin1CodesASCII")) {
  const [code, key] = id.split(".");
  regions.get(code)?.set(key, { region: region.trim(), cities: new Set() });
}
for (const [code, states] of regions) {
  if (!states.size)
    states.set("", { region: countries.get(code), cities: new Set() });
}
for (const row of rows("cities1000")) {
  const code = row[8],
    states = regions.get(code);
  if (!states) continue;
  const state =
    states.get(row[10]) ??
    (states.size === 1 ? states.values().next().value : undefined);
  if (!state) continue;
  const city = (code === "IN" ? row[2] || row[1] : row[1]).trim();
  if (city) state.cities.add(city);
}
mkdirSync("public/locations", { recursive: true });
let count = 0;
for (const [code, states] of regions) {
  const byName = new Map();
  for (const { region, cities } of states.values()) {
    byName.set(
      region,
      Array.from(new Set([...(byName.get(region) ?? []), ...cities])).sort(
        sort,
      ),
    );
  }
  const output = Object.fromEntries([...byName].sort(([a], [b]) => sort(a, b)));
  count += Object.values(output).flat().length;
  writeFileSync(
    "public/locations/" + code + ".json",
    JSON.stringify(output) + "\n",
  );
}
writeFileSync(
  "app/countries.json",
  JSON.stringify(
    Object.fromEntries([...countries].sort((a, b) => sort(a[1], b[1]))),
    null,
    2,
  ) + "\n",
);
console.log(
  countries.size,
  "countries and territories,",
  count,
  "city entries",
);
