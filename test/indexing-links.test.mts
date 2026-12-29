import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const StatesIndex = require("../app/states/page.tsx").default;
const StatePage = require("../app/[state]/page.tsx").default;
const CityPage = require("../app/[state]/[city]/page.tsx").default;

const states = renderToStaticMarkup(StatesIndex());
assert.match(states, /href="\/california"/, "California's indexable state page should be linked");
assert.doesNotMatch(states, /href="\/virginia"/, "Virginia's noindex state page should not be linked");
const texas = renderToStaticMarkup(await StatePage({ params: Promise.resolve({ state: "texas" }) }));
assert.doesNotMatch(texas, /href="\/texas\/dallas"/, "Dallas's noindex city page should not be linked");
const dallas = renderToStaticMarkup(await CityPage({ params: Promise.resolve({ state: "texas", city: "dallas" }) }));
assert.doesNotMatch(dallas, /href="\/texas\/plano"/, "Plano's noindex city page should not be linked");
console.log("Indexability link checks passed");
