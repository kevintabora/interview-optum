(function (root) {
  "use strict";
  const stop = new Set("a an the i me my we our you your they their it its is are was were be been being do does did have has had to of in on at for from with as by and or but if then that this these those what which who how why when where can could would should will about tell describe give example time situation experience please ever really actually question someone something work role use using used handle deal learn learned learnt".split(" "));
  const families = [
    "conflict disagreement resistance pushback disagree opposed objections opposition",
    "measure measurement metrics effectiveness impact evaluation results success roi",
    "prioritize prioritization priority competing deadlines deadline urgency urgent juggling balance",
    "coach coaching mentor mentoring develop development growth",
    "failure failed fail mistake mistakes unsuccessful wrong",
    "onboarding onboard induction orientation newhire",
    "retention retain attrition turnover leaving quit engagement",
    "adoption adopt usage uptake unused engagement",
    "accessibility accessible inclusive inclusion equitable equity disability disabilities keyboard",
    "stakeholder stakeholders partner partnership collaborate collaboration crossfunctional",
    "simulation simulations simulator replica sandbox practice",
    "innovation innovate innovative creativity creative experiment experimentation",
    "ai artificial intelligence automation automate generated code",
    "lms learningmanagement mylearning oracle scorm deployment deploy publish publishing",
    "feedback criticism critique criticized unexpected difficult",
    "autonomy autonomous independent independently guidance escalation escalate",
    "ambiguity ambiguous vague unclear uncertain uncertainty",
    "facilitate facilitation workshop workshops ilt instructor classroom",
    "customer customers client clients external",
    "selfservice searchable resources library jobaid jobaids knowledgebase",
  ].map((line) => line.split(" "));
  const hints = [
    [/tell me about yourself/i, "introduce introduction background career journey personal story"],
    [/current responsibilities/i, "current role currently doing now day daily responsibilities senior instructional designer Optum Rx"],
    [/why.*(choose|ready)|readiness|ready.*sg28/i, "hire hiring strengths fit promotion step up next level qualified qualification"],
    [/why.*role.*now|why do you want/i, "motivation interest interested apply applying opportunity"],
    [/prioritiz|balance.*urgent/i, "multiple requests everything urgent competing deadlines workload juggling tasks"],
    [/resistance|disagreement/i, "stakeholder pushback conflict buy in convince persuade objections"],
    [/not the real solution/i, "training not answer not training problem root cause process issue diagnose"],
    [/diagnose.*needs/i, "needs analysis assessment performance gap identify requirements root cause"],
    [/failed|time you failed/i, "went wrong failure mistake unsuccessful lesson learned"],
    [/innovation.*optum/i, "creative problem solving ai simulation replica sandbox missing training environment"],
    [/biggest weakness/i, "weakness weakness improvement development area shortcoming"],
    [/first.*90 days/i, "ninety days 30 60 90 plan first months start roadmap"],
    [/measure.*proficien/i, "productive productivity independent ready faster ramp up readiness time proficiency"],
    [/measure.*(engagement|effectiveness)|program.*impact/i, "measure training effectiveness worked benefit value learning success"],
    [/coached someone/i, "help colleague mentor junior develop designer coaching growth"],
    [/formal authority/i, "lead without title delegation allocate assign team coordination delivery people management project management progress accountability"],
    [/enterprise enablement strategy|design and manage employee and customer enablement/i, "complex project stakeholder project leadership buy in enterprise enablement strategy"],
    [/passport|visa/i, "travel travelling traveling overseas documents passport visa"],
  ];
  function normalize(value) {
    return String(value || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/\bai\b/g, " ai ").replace(/self[ -]service/g, "selfservice")
      .replace(/job[ -]aids?/g, "jobaid").replace(/cross[ -]functional/g, "crossfunctional")
      .replace(/new[ -]hire/g, "newhire").replace(/[^a-z0-9]+/g, " ").trim();
  }
  function stem(word) {
    if (word.length < 5) return word;
    let result = word.replace(/ies$/, "y").replace(/(ing|ed)$/, "").replace(/s$/, "");
    if (/(.)\1$/.test(result)) result = result.slice(0, -1);
    return result;
  }
  const related = new Map();
  families.forEach((family) => family.forEach((word) => {
    const key = stem(word);
    if (!related.has(key)) related.set(key, new Set());
    family.forEach((other) => related.get(key).add(stem(other)));
  }));
  function tokens(value) { return normalize(value).split(/\s+/).filter((word) => word && !stop.has(word)); }
  function distance(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
    for (let i = 1; i <= a.length; i += 1) {
      const row = [i];
      for (let j = 1; j <= b.length; j += 1) {
        row[j] = Math.min(rows[i - 1][j] + 1, row[j - 1] + 1, rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], rows[i - 2][j - 2] + 1);
      }
      rows.push(row);
    }
    return rows[a.length][b.length];
  }
  function affinity(term, word, prefix) {
    if (term === word || stem(term) === stem(word)) return 1;
    if (related.get(stem(term))?.has(stem(word))) return 0.86;
    if (prefix && term.length >= 3 && word.startsWith(term)) return 0.82;
    if (term.length < 4 || word.length < 4) return 0;
    const edits = distance(term, word);
    return edits === 1 ? 0.73 : edits === 2 && term.length >= 7 && word.length >= 7 ? 0.56 : 0;
  }
  const cache = new WeakMap();
  function documentFor(item) {
    if (cache.has(item)) return cache.get(item);
    const aliases = hints.filter(([pattern]) => pattern.test(item.question || "")).map(([, words]) => words).join(" ");
    const fields = [
      [tokens([item.question, item.mapLabel, aliases].join(" ")), 3],
      [tokens([item.competency, ...(item.keywords || [])].join(" ")), 1.5],
      [tokens([item.script, ...(item.points || []), ...(item.followUps || []).map((f) => f.question + " " + f.points.join(" "))].join(" ")), 0.55],
    ].map(([words, weight]) => [Array.from(new Set(words)), weight]);
    cache.set(item, fields);
    return fields;
  }
  function rank(items, query, groupLabels = {}) {
    if (!normalize(query)) return items.map((item) => ({ item, score: 0 }));
    const phrasing = normalize(query)
      .replace(/push(?:es|ed|ing)? back/g, "pushback")
      .replace(/(?:know|tell|check) (?:if|whether) (?:the )?(?:training|learning|program) (?:worked|works|helped|is effective)/g, "measure training effectiveness")
      .replace(/(?:too much|lots of|many) (?:things|tasks|requests) (?:at once|simultaneously)/g, "competing priorities");
    const terms = Array.from(new Set(tokens(phrasing)));
    if (!terms.length) return [];
    const results = items.filter((item) => item.type === "question").map((item) => {
      const fields = [...documentFor(item), [tokens(groupLabels[item.group] || ""), 0.7]];
      let total = 0, covered = 0, primary = 0, denominator = 0;
      terms.forEach((term, index) => {
        const importance = /^(training|learning|program|people|team|skill|skills)$/.test(term) ? 0.35 : 1;
        let best = 0, matched = 0, titleMatch = 0;
        fields.forEach(([words, weight]) => {
          let quality = 0;
          for (const word of words) {
            quality = Math.max(quality, affinity(term, word, index === terms.length - 1));
            if (quality === 1) break;
          }
          best = Math.max(best, quality * weight);
          matched = Math.max(matched, quality);
          if (weight === 3) titleMatch = quality;
        });
        total += best * importance;
        covered += matched * importance;
        primary += titleMatch * importance;
        denominator += importance;
      });
      const coverage = covered / denominator;
      const exact = normalize(item.question) === normalize(query) || normalize(item.mapLabel) === normalize(query);
      const score = (total / denominator) * (0.5 + coverage * 0.5) + (exact ? 4 : 0);
      return { item, score, coverage, primary };
    }).filter((result) => result.coverage >= 0.43 && result.score >= 0.55);
    results.sort((a, b) => b.score - a.score || a.item.number - b.item.number);
    const floor = results.length ? Math.max(0.55, results[0].score * 0.5) : 0;
    return results.filter((result) => result.score >= floor).slice(0, 10);
  }
  const api = { rank };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.InterviewSearch = api;
})(typeof window !== "undefined" ? window : globalThis);
