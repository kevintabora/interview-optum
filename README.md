# Interview Command Center

## Open the app

Double-click `Launch Interview App.cmd`, or open `index.html` in a browser.

The app is self-contained and works offline. No installation or build command is required.

## Fast controls

- `/` or `Ctrl+K`: focus search
- `Up` / `Down`: move through matching questions
- `Enter`: open the first search result
- `Esc`: clear search or close the mobile menu
- `Focus mode`: hide navigation and enlarge the answer

Each role's Questions map has its own search. It searches bucket names, labels,
full questions, scripts, talking points, keywords, and follow-ups, and hides
empty buckets. Enter opens the first match; Escape or Clear restores the map.
Search terms are remembered per role while the app stays open. Architect map
labels are short descriptions; answer pages keep the full interview questions.

Both searches use `search.js`: local tokenization, filler-word removal, word
variants, curated synonyms and interview phrases, prefix matching, and typo
tolerance. Matches are weighted toward the question and label, then ranked by
relevance and coverage. Search shows up to ten closest answers, with the best
bucket first. It uses no AI, network calls, or external packages. Run
`node test-search.cjs` to check paraphrases, typos, abbreviations, and ranking.

## Update the content

The app data is generated from `build_interview_guide.py`.

From the project root:

```powershell
python generate_interview_app_data.py
```

This rebuilds `interview-app/data.js` while preserving the app layout and interactions.

Role-specific content is loaded after the base data: `pdc-questions.js` and
`role-data.js` define People Development; `lsa-role.js` adds Learning Solutions
Architect (SG28) with white and warm-white surfaces, orange accents, and sky-blue
talking-point cards. The architect bank clones relevant existing
answers before adapting them, then adds questions based on the supplied Optum JD.
Edits to reused source answers carry through automatically. New role-specific
answers and guide pages live in `lsa-role.js`.

The architect path has 41 questions. Its scripts use Hook → Framework → Example
→ Tie-back, with operational milestone headers for the 90-day plan. The
prioritization foundation and Project Nucleus example are consolidated into the
strategy-versus-urgent-needs answer. Removed questions are excluded by stable ID;
the question map and numbering are generated from the retained bank.
The complex stakeholder project is merged into the enterprise strategy answer
(Q5), including the 3E story, design decisions, measurement, and stakeholder buy-in.
Q2 covers the current Optum Rx role, including curriculum improvements and wider
team responsibilities; Q3 covers motivation for the move.
