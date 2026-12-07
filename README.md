<!--
  Student Names: Altyngali Yerassyl, Amangelgi Bexultan, Kultas Sunggat
  Student IDs: 240116025, 240116003, 240116002
  Course: PED 379 — Web Programming
  Section: 3
  Assignment: Midterm 2 Project
-->
# Shyraq

## Project links
- **GitHub repository:** [Yerassoulll/shyraq_app](https://github.com/Yerassoulll/shyraq_app)
- **Live application:** [https://yerassoulll.github.io/shyraq_app/](https://yerassoulll.github.io/shyraq_app/)

## 1. Concept and target users
A study dashboard for university students. In one place, students can plan deadlines, run focus sessions, track daily habits, review flashcards, read study tips, monitor progress, and take topic quizzes. All personal data stays in the student's own browser (localStorage).

## Technology
- HTML5, CSS3, and vanilla JavaScript (no frameworks or external UI libraries).
- `localStorage` for saving personal data in the browser.
- Open Trivia DB for quiz questions.

## 2. Features
- **Design-to-code:** layout, palette and components follow our design: ([https://www.figma.com/design/TpCMLh2K3GVQHYNChdlwFa/Untitled?node-id=0-1&t=JARsIhaTAsd3mwM4-1](https://www.figma.com/design/l4fL1aL4LEHu6MjvNuKcjB/Shyraq-Study-Dashboard?node-id=0-1&p=f&t=zxNWISXDNnuOFd8c-0))
- **Tabs:** Today, Quiz, Planner, Habits, Knowledge, Stats (one page, sections shown and hidden with JavaScript).
- **Profile:** name, study area and daily focus goal (form with validation and a success message).
- **Themes:** Light, Night, Ocean, Forest, Sunset (CSS variables switched by `data-theme`), choice is remembered. The default palette pairs a soft lavender-tinted background with deep ink and a vivid violet accent.
- **Focus timer:** Focus 25 / Break 5 / Long break 15 minutes, start, pause, reset; finished focus sessions are saved.
- **Planner:** tasks with subject, due date and priority; done checkbox, delete, filter (All / In progress / Done), progress bar.
- **Habits:** add habits, tick them for today, count of days done.
- **Flashcards:** create cards (subject, question, answer), review round with "Show answer", "I knew it" and "Review again".
- **Study tips:** tips with topic filters and a "Thought for today".
- **Stats:** total focus time, sessions, tasks, habit check-ins, learned cards, quizzes played, best score, and a 7-day focus bar chart.
- **Quiz (REST API):** `fetch`, `async/await`, `try/catch`, JSON parsing, questions shown through DOM methods; loading, success, empty and error states; a "Demo error" button shows the error state during the defense.
- **Form validation (all forms):** labels linked with `for`/`id`, `preventDefault()`, custom messages under each field, invalid data is never saved or sent.
- **Responsive layout:** CSS Grid and Flexbox, media query at 700 px.

## 3. API
Open Trivia DB, `https://opentdb.com/api.php`. No API key, so no secrets are in this repository. Example request:
`https://opentdb.com/api.php?amount=10&category=18&difficulty=easy&type=multiple&encode=url3986`
Fields used: `response_code` (0 ok, 1 no results, 2 bad parameter, 5 rate limit), `results[].question`, `correct_answer`, `incorrect_answers`, `type`. The API allows one request every 5 seconds, so the start button pauses for 5 seconds after each request. Questions are licensed CC BY-SA 4.0 and credited in the footer.

## 4. Setup
1. Clone the repository.
2. Open `index.html` with Live Server in VS Code (or open the file in a browser).
3. Create your profile on the Today tab, then try the other tabs. The Quiz tab needs an internet connection.

## 5. Group members and roles
Every member took part in design, coding, testing, documentation and defense preparation. Main focus areas:

| Name | ID | Main focus |
|---|---|---|
| Altyngali Yerassyl | 240116025 | API integration, loading/empty/error states, error messages |
| Amangelgi Bexultan | 240116003 | Form validation, quiz logic (score, answers, review) |
| Kultas Sunggat | 240116002 | figma design, HTML structure, CSS and responsive layout |

## 6. Individual contributions (from GitHub commit history)
[Short list per member, with commit examples]

## 7. AI disclosure
- **Tool:** [Claude / GitHub Copilot / other]
- **Planning:** AI helped compare project ideas and choose the Open Trivia DB API and the quiz concept.
- **Code:** AI generated the first draft of `index.html`, `styles.css`, `app.js`, `AGENTS.md` and this README.
- **Design:** [what we designed in Canva and what AI suggested]
- **Our work:** [what we reviewed, tested, changed and rewrote]
- **Understanding:** every member reviewed the whole codebase and can explain and modify it.
