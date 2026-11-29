<!--
  Student Names: Altyngali Yerassyl, Amangelgi Bexultan, Kultas Sunggat
  Student IDs: 240116025, 240116003, 240116002
  Course: PED 379 — Web Programming
  Section: [Section number]
  Assignment: Midterm 2 Project
-->
# Study Sprint

## 1. Concept and target users
A quiz trainer for university students. A student chooses a topic, a difficulty and the number of questions, answers them one by one with instant feedback, and gets a score and a list of mistakes at the end. It helps with quick self-testing before exams.

## 2. Features
- **Canva-to-code:** layout, palette and components follow the Canva design: [Canva link]
- **Responsive layout:** CSS Grid and Flexbox, media query at 600 px.
- **Form validation:** custom messages under each field, `preventDefault()`, invalid data never reaches the API, success message when the quiz is ready.
- **REST API:** `fetch`, `async/await`, `try/catch`, JSON parsing, questions shown through DOM methods.
- **Four states:** loading, success (quiz), empty (not enough questions), error (rate limit, bad settings, no connection). A "Demo error" button shows the error state during the defense.
- **Quiz logic:** shuffled answers, score, per-question feedback, final review of mistakes.

## 3. API
Open Trivia DB, `https://opentdb.com/api.php`. No API key, so no secrets are in this repository. Example request:
`https://opentdb.com/api.php?amount=10&category=18&difficulty=easy&type=multiple&encode=url3986`
Fields used: `response_code` (0 ok, 1 no results, 2 bad parameter, 5 rate limit), `results[].question`, `correct_answer`, `incorrect_answers`, `type`. The API allows one request every 5 seconds, so the start button pauses for 5 seconds after each request. Questions are licensed CC BY-SA 4.0 and credited in the footer.

## 4. Setup
1. Clone the repository.
2. Open `index.html` with Live Server in VS Code (or open the file in a browser).
3. Fill in the form and press **Start quiz**.

## 5. Group members and roles
Every member took part in design, coding, testing, documentation and defense preparation. Main focus areas:

| Name | ID | Main focus |
|---|---|---|
| Altyngali Yerassyl | 240116025 | API integration, loading/empty/error states, error messages |
| Amangelgi Bexultan | 240116003 | Form validation, quiz logic (score, answers, review) |
| Kultas Sunggat | 240116002 | Canva design, HTML structure, CSS and responsive layout |

Live application: [link]

## 6. Individual contributions (from GitHub commit history)
[Short list per member, with commit examples]

## 7. AI disclosure
[Edit this section so it matches what really happened.]
- **Tool:** [Claude / GitHub Copilot / other]
- **Planning:** AI helped compare project ideas and choose the Open Trivia DB API and the quiz concept.
- **Code:** AI generated the first draft of `index.html`, `styles.css`, `app.js`, `AGENTS.md` and this README.
- **Design:** [what we designed in Canva and what AI suggested]
- **Our work:** [what we reviewed, tested, changed and rewrote]
- **Understanding:** every member reviewed the whole codebase and can explain and modify it.
