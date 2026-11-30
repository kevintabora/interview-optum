const assert = require("node:assert/strict");
global.window = {};
require("./data.js");
require("./pdc-questions.js");
require("./role-data.js");
require("./lsa-role.js");
const { rank } = require("./search.js");
const role = window.INTERVIEW_ROLES.find((role) => role.id === "learning-solutions-architect");
const labels = Object.fromEntries(role.data.groups.map((group) => [group.id, group.label]));
const cases = [
  ["how do you handle a stakeholder who pushes back", "Handling resistance"],
  ["stakehlder disagrement", "Handling resistance"],
  ["juggle deadlines", "Strategy versus urgent work"],
  ["how do you know if training worked", "Measuring program impact"],
  ["what went wrong and what did you learn", "Failure and lessons"],
  ["how did you coach a junior colleague", "Coaching a designer"],
  ["what would you do in your first three months", "First 90 days"],
  ["introduce yourself", "Career story"],
  ["onbordng", "Employee development journey"],
  ["MFA", "Customer enablement experience"],
  ["priorit", "Strategy versus urgent work"],
  ["complex project", "Enterprise enablement strategy"],
  ["what are you doing now", "Current Optum Rx role"],
  ["project people management", "Project and people leadership"],
  ["PreRx", "Engagement and retention"],
];
for (const [query, expected] of cases) {
  const results = rank(role.data.items, query, labels);
  assert.equal(results[0]?.item.mapLabel, expected, query);
  assert(results.length <= 10);
  assert(results.every((result) => result.item.type === "question"));
}
assert.equal(rank(role.data.items, "zzzz-no-match").length, 0);
assert.equal(rank(role.data.items, "how would you").length, 0);
assert.equal(rank(role.data.items, "").length, role.data.items.length);
for (const current of window.INTERVIEW_ROLES) {
  for (const item of current.data.items.filter((item) => item.type === "question")) {
    assert.equal(rank(current.data.items, item.question)[0]?.item.id, item.id, item.question);
  }
}
console.log("Passed paraphrases, typos, prefixes, abbreviations, empty/no-match queries, ranking limits, and exact questions across all roles.");
