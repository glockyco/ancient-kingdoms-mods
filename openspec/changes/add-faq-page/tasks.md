# Tasks

## 1. Answers

- [ ] 1.1 Check every question in the proposal against the linked section and the game code. List per question the answer, its source and whether the linked section holds the details. Drop a question whose answer cannot be settled and say so in the proposal.
- [ ] 1.2 Settle the two open questions: Steam Cloud from the store page and the app's settings, and characters in other worlds from the network code.
- [ ] 1.3 Add a missing fact to the page that owns it when an answer needs one, with its source comment. `pnpm check:citations` passes.

## 2. Look

- [ ] 2.1 Show two or three layouts with real questions, at desktop and phone width, beside how large game wikis present an FAQ. Continue with the chosen one.

## 3. Page

- [ ] 3.1 Add the questions and answers as one data file, and the page at `/faq` with an anchor per question. A test checks that every link opens an existing page and section.
- [ ] 3.2 Link the page from the footer, and add one search entry per question. A search test finds the right answer for the players' own words, such as "do timers run offline" and "where is my save".
- [ ] 3.3 Add the page to the sitemap manifest, so its date changes with an answer.
- [ ] 3.4 Look at the page in a browser at desktop and phone width, in light and dark. Open three answers by their links and check that each lands on its question.

## 4. Upkeep

- [ ] 4.1 Add the FAQ to the game update skill, so an update checks the answers whose sources changed.
