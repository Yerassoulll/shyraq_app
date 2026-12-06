<!--
  Student Names: Altyngali Yerassyl, Amangelgi Bexultan, Kultas Sunggat
  Student IDs: 240116025, 240116003, 240116002
  Course: PED 379 — Web Programming
  Section: [Section number]
  Assignment: Midterm 2 Project
-->
# Instructions for AI assistants (AGENTS.md)

Project: Shyraq — a study dashboard for students (focus timer, planner, habits, flashcards, tips, stats) with topic quizzes from the Open Trivia DB API (PED 379, Midterm 2). Personal data is stored only in localStorage.

## Hard rules
- Use only standard HTML5, CSS3 and vanilla ES6+ JavaScript. No Bootstrap, Tailwind, jQuery, React or any library or CDN script.
- Files: `index.html`, `styles.css`, `app.js`, `README.md`, `AGENTS.md`, `assets/images/`. Do not rename or add source files without asking.
- Every source file starts with the header comment (names, IDs, course, section, assignment) in that file type's comment syntax.
- All styling lives in `styles.css`: no `<style>` tags, no `style=` attributes.
- No inline event attributes. Use `addEventListener`.
- Never put API keys, tokens or secrets in the repository. The Open Trivia DB API needs no key.
- Show API data with `textContent` and DOM methods, never `innerHTML`.
- Keep the four result states (loading, success, empty, error), `try/catch` around `fetch`, and `event.preventDefault()` on the form.
- Every form control needs a `<label>` linked by `for`/`id`; every meaningful image needs `alt`.

## How to work with the students
- Write simple, readable code with short comments that explain why. The students must explain every line in an oral defense.
- Change one small thing at a time and explain the change in plain words. Do not rewrite whole files unless asked.
- When asked to explain code, go line by line, as to a beginner.
- Suggest small, meaningful commit messages.
- Point out bugs and risky choices honestly, including in code you wrote earlier.
- Request questions with `encode=url3986` and decode with `decodeURIComponent`. Respect the API limit of one request per 5 seconds.
- Credit Open Trivia DB (CC BY-SA 4.0) in the footer and README.
