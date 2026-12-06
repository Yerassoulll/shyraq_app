/*
  Student Names: Altyngali Yerassyl, Amangelgi Bexultan, Kultas Sunggat
  Student IDs: 240116025, 240116003, 240116002
  Course: PED 379 — Web Programming
  Section: [Section number]
  Assignment: Midterm 2 Project
*/
"use strict";

const API_URL = "https://opentdb.com/api.php";
const COOLDOWN_SECONDS = 5; // Open Trivia DB allows one request per 5 seconds

// ---------- Small helpers used everywhere ----------
const $ = (id) => document.getElementById(id);

function setText(id, text) {
  $(id).textContent = text;
}

// Create an element; text and className are optional. textContent keeps data safe (no innerHTML).
function makeElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

// ---------- Page elements (quiz) ----------
const nameInput = $("name");
const categorySelect = $("category");
const difficultySelect = $("difficulty");
const amountInput = $("amount");
const startBtn = $("start-btn");

const stateBox = $("state");
const spinner = $("spinner");
const retryBtn = $("retry-btn");

const quizBox = $("quiz");
const answerList = $("answers");
const feedbackText = $("feedback");
const nextBtn = $("next-btn");

const resultBox = $("result");
const reviewList = $("review");

// ---------- Quiz state ----------
let isLoading = false;     // blocks duplicate requests
let coolingDown = false;   // true during the 5-second API pause
let lastSettings = null;   // remembered for the Try again button
let playerName = "";
let questions = [];
let current = 0;
let score = 0;
let answered = false;
let missed = [];           // questions answered wrongly, for the review

// ---------- Validation: each function returns an error text or "" ----------
function validateName(value) {
  const text = value.trim();
  if (text === "") return "Enter your name.";
  if (!/^[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі\s-]{2,40}$/.test(text)) return "Use 2–40 letters, spaces or hyphens.";
  return "";
}

function validateAmount(value) {
  const text = value.trim();
  if (text === "") return "Enter how many questions you want.";
  if (!/^\d+$/.test(text)) return "Enter a whole number, for example 10.";
  if (Number(text) < 5 || Number(text) > 20) return "Choose a number from 5 to 20.";
  return "";
}

function validateChoice(value, message) {
  return value === "" ? message : "";
}

function requiredText(value, emptyMessage, maxLength) {
  const text = value.trim();
  if (text === "") return emptyMessage;
  return optionalText(text, maxLength);
}

function optionalText(value, maxLength) {
  return value.trim().length > maxLength ? "Use up to " + maxLength + " characters." : "";
}

function validateDate(value) {
  if (value === "") return "Choose a due date.";
  if (value < todayString()) return "The date cannot be in the past."; // "YYYY-MM-DD" texts compare like dates
  return "";
}

// ---------- Showing and clearing errors (shared by all forms) ----------
// Every field has a <p id="FIELD-error"> under it.
function setError(input, message) {
  $(input.id + "-error").textContent = message;
  if (message) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

// pairs = [[inputElement, validatorFunction], ...]; returns true when all are valid
function runValidation(pairs) {
  let firstInvalid = null;
  for (const [input, validate] of pairs) {
    const message = validate(input.value);
    setError(input, message);
    if (message && !firstInvalid) firstInvalid = input;
  }
  if (firstInvalid) firstInvalid.focus();
  return firstInvalid === null;
}

// Clear a field's error as soon as the user edits it (one listener for every form)
for (const eventName of ["input", "change"]) {
  document.addEventListener(eventName, (event) => {
    if ($(event.target.id + "-error")) setError(event.target, "");
  });
}

// ---------- The four states: loading, success, empty, error ----------
function showState(state, message) {
  $("quiz-empty-note").hidden = true;
  stateBox.hidden = false;
  stateBox.dataset.state = state;
  $("state-text").textContent = message;
  spinner.hidden = state !== "loading";
  retryBtn.hidden = state !== "error";
  if (state !== "success") {
    quizBox.hidden = true;
    resultBox.hidden = true;
  }
}

const ERROR_MESSAGES = {
  demo: "Demo error: this is how a failed request looks. Press Try again to load a real quiz.",
  rate: "Too many requests. The question server allows one request every 5 seconds. Wait a moment and try again.",
  param: "The server did not accept these settings. Change the topic or difficulty and try again."
};

function friendlyError(error) {
  if (ERROR_MESSAGES[error.message]) return ERROR_MESSAGES[error.message];
  if (error.name === "TypeError") return "Could not reach the question server. Check your internet connection and try again.";
  return "Something went wrong (code " + error.message + "). Try again in a moment.";
}

// Button pause so the student does not break the API limit
function startCooldown() {
  let seconds = COOLDOWN_SECONDS;

  function updateButtons() {
    coolingDown = seconds > 0;
    startBtn.disabled = coolingDown;
    retryBtn.disabled = coolingDown;
    startBtn.textContent = coolingDown ? "Wait " + seconds + "s" : "Start quiz";
  }

  updateButtons();
  const timer = setInterval(() => {
    seconds--;
    updateButtons();
    if (seconds <= 0) clearInterval(timer);
  }, 1000);
}

// ---------- API call ----------
function buildUrl(settings) {
  const params = new URLSearchParams({
    amount: settings.amount,
    category: settings.category,
    difficulty: settings.difficulty,
    encode: "url3986" // text arrives percent-encoded, so no HTML entities to clean up
  });
  if (settings.type) params.set("type", settings.type);
  return API_URL + "?" + params;
}

async function loadQuiz(settings, simulateError) {
  if (isLoading || coolingDown) return;
  isLoading = true;
  startBtn.disabled = true;
  lastSettings = settings;
  showState("loading", "Loading questions…");

  try {
    if (simulateError) throw new Error("demo");
    const response = await fetch(buildUrl(settings));
    if (response.status === 429) throw new Error("rate");
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json();

    // The API reports its own result in response_code
    if (data.response_code === 5) throw new Error("rate");
    if (data.response_code === 2) throw new Error("param");
    if (data.response_code !== 0 || data.results.length === 0) {
      showState("empty", "Not enough questions for these settings. Try fewer questions or another difficulty.");
      return;
    }

    questions = data.results.map(toQuestion);
    showState("success", "Thanks, " + playerName + "! Your " + questions.length + "-question quiz is ready.");
    startQuiz();
  } catch (error) {
    showState("error", friendlyError(error));
  } finally {
    isLoading = false;
    if (simulateError) startBtn.disabled = false;
    else startCooldown();
  }
}

// ---------- Preparing questions ----------
function shuffle(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toQuestion(item) {
  const correct = decodeURIComponent(item.correct_answer);
  const wrong = item.incorrect_answers.map((text) => decodeURIComponent(text));
  // True/False questions keep a fixed order; others are shuffled
  const answers = item.type === "boolean" ? ["True", "False"] : shuffle([correct, ...wrong]);
  return { text: decodeURIComponent(item.question), correct: correct, answers: answers };
}

// ---------- Quiz (DOM methods only) ----------
function startQuiz() {
  current = 0;
  score = 0;
  missed = [];
  showQuestion();
}

function showProgress() {
  $("progress").textContent = "Question " + (current + 1) + " of " + questions.length + " · Score " + score;
}

function showQuestion() {
  const question = questions[current];
  answered = false;
  showProgress();
  $("question").textContent = question.text;
  feedbackText.textContent = "";
  nextBtn.hidden = true;
  answerList.replaceChildren();

  for (const answer of question.answers) {
    const item = makeElement("li");
    const button = makeElement("button", answer);
    button.type = "button";
    button.addEventListener("click", () => chooseAnswer(button, answer));
    item.appendChild(button);
    answerList.appendChild(item);
  }
  resultBox.hidden = true;
  quizBox.hidden = false;
}

function chooseAnswer(clickedButton, answer) {
  if (answered) return; // only the first click counts
  answered = true;
  const question = questions[current];
  const isCorrect = answer === question.correct;

  if (isCorrect) {
    score++;
    feedbackText.textContent = "Correct!";
  } else {
    missed.push({ text: question.text, yours: answer, correct: question.correct });
    feedbackText.textContent = "Not quite. The correct answer is: " + question.correct;
  }

  for (const button of answerList.querySelectorAll("button")) {
    button.disabled = true;
    if (button.textContent === question.correct) button.classList.add("correct");
  }
  if (!isCorrect) clickedButton.classList.add("wrong");

  showProgress();
  nextBtn.textContent = current === questions.length - 1 ? "See results" : "Next question";
  nextBtn.hidden = false;
  nextBtn.focus();
}

function showResult() {
  const percent = Math.round((score / questions.length) * 100);
  setText("result-title", "Sprint finished!");
  setText("result-text", playerName + ", you scored " + score + " of " + questions.length + " (" + percent + "%).");
  reviewList.replaceChildren();

  if (missed.length === 0) reviewList.appendChild(makeElement("li", "No mistakes. Perfect score!"));
  for (const item of missed) {
    const li = makeElement("li", item.text);
    li.appendChild(makeElement("p", "Your answer: " + item.yours + " · Correct answer: " + item.correct));
    reviewList.appendChild(li);
  }
  quizBox.hidden = true;
  resultBox.hidden = false;
  recordQuiz(percent); // saved for the Stats tab
}

// ---------- Quiz event listeners ----------
$("setup-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = runValidation([
    [nameInput, validateName],
    [categorySelect, (value) => validateChoice(value, "Choose a topic.")],
    [difficultySelect, (value) => validateChoice(value, "Choose a difficulty.")],
    [amountInput, validateAmount]
  ]);
  if (!valid) return; // invalid data is never sent to the API

  playerName = nameInput.value.trim();
  loadQuiz({
    amount: amountInput.value.trim(),
    category: categorySelect.value,
    difficulty: difficultySelect.value,
    type: $("type").value
  }, false);
});

nextBtn.addEventListener("click", () => {
  current++;
  if (current < questions.length) showQuestion();
  else showResult();
});

$("again-btn").addEventListener("click", () => {
  resultBox.hidden = true;
  stateBox.hidden = true;
  nameInput.focus();
});

$("demo-error-btn").addEventListener("click", () => {
  loadQuiz({ amount: "5", category: "9", difficulty: "easy", type: "" }, true);
});

retryBtn.addEventListener("click", () => {
  if (lastSettings) loadQuiz(lastSettings, false);
});

// =====================================================================
// STUDY DASHBOARD: tabs, theme, profile, focus timer, planner, habits,
// flashcards, tips and stats. Everything is saved in localStorage.
// =====================================================================

// ---------- Saving data in this browser ----------
// localStorage keeps only text, so we turn values into JSON text and back.
function loadData(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (error) {
    return fallback; // storage blocked or broken data
  }
}

function saveData(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // storage blocked: data stays until the page is reloaded
  }
}

// A date as "YYYY-MM-DD" in the user's own time zone
function dateString(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + month + "-" + day;
}

function todayString() {
  return dateString(new Date());
}

// The last 7 dates, oldest first
function lastSevenDays() {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    days.push(dateString(date));
  }
  return days;
}

// Show a success message for a few seconds
function flash(element, message) {
  element.textContent = message;
  setTimeout(() => { element.textContent = ""; }, 3000);
}

// Mark one button in a group as pressed
function pressOnly(buttons, activeButton) {
  for (const button of buttons) {
    button.setAttribute("aria-pressed", button === activeButton ? "true" : "false");
  }
}

// Shared by the dashboard forms: stop the page reload, validate, and only then
// run onValid(). onValid() saves the data and returns the success message.
function handleForm(form, rules, successBox, onValid) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!runValidation(rules)) return; // invalid data is never saved
    flash(successBox, onValid());
    form.reset();
    rules[0][0].focus();
  });
}

// One list row for tasks, habits and cards: a checkbox with a label (or plain
// text when there is no checkbox), extra info, and a Delete button.
function makeRow({ checkboxId, done, text, onToggle, extras, deleteLabel, onDelete }) {
  const row = makeElement("li", "", done ? "done" : "");
  if (checkboxId) {
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = checkboxId;
    checkbox.checked = done;
    checkbox.addEventListener("change", () => onToggle(checkbox.checked));
    const label = makeElement("label", text, "item-text");
    label.htmlFor = checkboxId;
    row.append(checkbox, label);
  } else {
    row.appendChild(makeElement("span", text, "item-text"));
  }
  const deleteBtn = makeElement("button", "Delete", "secondary");
  deleteBtn.type = "button";
  deleteBtn.setAttribute("aria-label", deleteLabel);
  deleteBtn.addEventListener("click", onDelete);
  row.append(...extras, deleteBtn);
  return row;
}

// ---------- Data ----------
let profile = loadData("ss-profile", null);   // { name, area, goal }
let tasks = loadData("ss-tasks", []);         // [{ id, subject, title, date, priority, done }]
let habits = loadData("ss-habits", []);       // [{ id, name, note, doneDates: [] }]
let cards = loadData("ss-cards", []);         // [{ id, subject, question, answer, learned }]
let focusLog = loadData("ss-focus", {});      // { "2026-11-30": minutes }
let sessionLog = loadData("ss-sessions", {}); // { "2026-11-30": number of sessions }
let quizLog = loadData("ss-quizzes", []);     // [{ date, percent }]

// ---------- Tabs ----------
const tabButtons = document.querySelectorAll(".tab");
const tabPanels = document.querySelectorAll(".tab-panel");

function openTab(name) {
  for (const panel of tabPanels) panel.hidden = panel.id !== "tab-" + name;
  for (const button of tabButtons) {
    if (button.dataset.tab === name) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  if (name === "today") renderToday();
  if (name === "stats") renderStats();
}

for (const button of tabButtons) {
  button.addEventListener("click", () => openTab(button.dataset.tab));
}
for (const button of document.querySelectorAll("[data-open]")) {
  button.addEventListener("click", () => openTab(button.dataset.open));
}

// ---------- Theme ----------
const themeSelect = $("theme");

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme; // CSS picks colors by data-theme
  themeSelect.value = theme;
}

applyTheme(loadData("ss-theme", "light"));
themeSelect.addEventListener("change", () => {
  applyTheme(themeSelect.value);
  saveData("ss-theme", themeSelect.value);
});

// ---------- Profile ----------
const profilePanel = $("profile-panel");
const profileName = $("profile-name");
const profileArea = $("profile-area");
const profileGoal = $("profile-goal");
const editProfileBtn = $("edit-profile-btn");

function renderProfile() {
  if (!profile) {
    setText("greeting", "Hi!");
    setText("greeting-text", "Create your profile to start your study day.");
    profilePanel.hidden = false;
    editProfileBtn.hidden = true;
    return;
  }
  setText("greeting", "Hi, " + profile.name + "!");
  const area = profile.area ? profile.area + " · " : "";
  setText("greeting-text", area + "Daily focus goal: " + profile.goal + " h. One small step at a time.");
  editProfileBtn.hidden = false;
  profilePanel.hidden = true;
  if (nameInput.value === "") nameInput.value = profile.name; // fill the quiz form for the user
}

editProfileBtn.addEventListener("click", () => {
  profileName.value = profile.name;
  profileArea.value = profile.area;
  profileGoal.value = String(profile.goal);
  profilePanel.hidden = false;
  profileName.focus();
});

handleForm($("profile-form"), [
  [profileName, validateName], // same rules as the quiz name
  [profileArea, (value) => optionalText(value, 40)],
  [profileGoal, (value) => validateChoice(value, "Choose a daily goal.")]
], $("profile-success"), () => {
  profile = { name: profileName.value.trim(), area: profileArea.value.trim(), goal: Number(profileGoal.value) };
  saveData("ss-profile", profile);
  renderProfile();
  renderToday();
  return "Profile saved. Have a productive day, " + profile.name + "!";
});

// ---------- Focus timer ----------
const MODE_MINUTES = { focus: 25, short: 5, long: 15 };
const modeButtons = document.querySelectorAll("[data-mode]");
const timerStartBtn = $("timer-start");

let timerMode = "focus";
let secondsLeft = MODE_MINUTES.focus * 60;
let timerId = null; // the setInterval id while the timer runs

function showTime() {
  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  setText("timer-display", minutes + ":" + seconds);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  timerStartBtn.textContent = "Start";
}

function setMode(mode) {
  stopTimer();
  timerMode = mode;
  secondsLeft = MODE_MINUTES[mode] * 60;
  showTime();
  pressOnly(modeButtons, [...modeButtons].find((button) => button.dataset.mode === mode));
}

function finishSession() {
  stopTimer();
  if (timerMode === "focus") {
    const today = todayString();
    focusLog[today] = (focusLog[today] || 0) + MODE_MINUTES.focus;
    sessionLog[today] = (sessionLog[today] || 0) + 1;
    saveData("ss-focus", focusLog);
    saveData("ss-sessions", sessionLog);
    setText("timer-message", "Great work! Session saved. Time for a break.");
  } else {
    setText("timer-message", "Break is over. Ready to focus again?");
  }
  secondsLeft = MODE_MINUTES[timerMode] * 60;
  showTime();
  renderToday();
}

function tick() {
  secondsLeft--;
  showTime();
  if (secondsLeft <= 0) finishSession();
}

timerStartBtn.addEventListener("click", () => {
  if (timerId) {
    stopTimer(); // the same button pauses a running timer
    return;
  }
  setText("timer-message", "");
  timerId = setInterval(tick, 1000);
  timerStartBtn.textContent = "Pause";
});

$("timer-reset").addEventListener("click", () => setMode(timerMode));
for (const button of modeButtons) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}

// ---------- Planner ----------
const taskList = $("task-list");
const filterButtons = document.querySelectorAll("[data-filter]");
const PRIORITY_NAMES = { high: "Important", normal: "Normal", low: "Can wait" };
let taskFilter = "all";

function saveTasks() {
  saveData("ss-tasks", tasks);
  renderTasks();
}

function renderTasks() {
  const doneCount = tasks.filter((task) => task.done).length;
  const percent = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
  $("task-bar").style.width = percent + "%";
  setText("task-count", tasks.length === 0
    ? "No tasks yet. Add your first deadline above."
    : doneCount + " of " + tasks.length + " tasks done (" + percent + "%)");

  let shown = tasks;
  if (taskFilter === "active") shown = tasks.filter((task) => !task.done);
  if (taskFilter === "done") shown = tasks.filter((task) => task.done);
  shown = [...shown].sort((a, b) => a.date.localeCompare(b.date)); // nearest deadline first

  taskList.replaceChildren();
  for (const task of shown) {
    taskList.appendChild(makeRow({
      checkboxId: "task-" + task.id,
      done: task.done,
      text: task.subject + ": " + task.title,
      onToggle: (checked) => { task.done = checked; saveTasks(); },
      extras: [
        makeElement("span", PRIORITY_NAMES[task.priority], "badge " + task.priority),
        makeElement("span", "Due " + task.date, "item-meta")
      ],
      deleteLabel: "Delete task: " + task.title,
      onDelete: () => { tasks = tasks.filter((other) => other.id !== task.id); saveTasks(); }
    }));
  }
}

const subjectInput = $("task-subject");
const titleInput = $("task-title");
const dateInput = $("task-date");

handleForm($("planner-form"), [
  [subjectInput, (value) => requiredText(value, "Enter a subject.", 40)],
  [titleInput, (value) => requiredText(value, "Describe the task.", 80)],
  [dateInput, validateDate]
], $("task-success"), () => {
  tasks.push({
    id: Date.now(),
    subject: subjectInput.value.trim(),
    title: titleInput.value.trim(),
    date: dateInput.value,
    priority: $("task-priority").value,
    done: false
  });
  saveTasks();
  return "Task added.";
});

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    taskFilter = button.dataset.filter;
    pressOnly(filterButtons, button);
    renderTasks();
  });
}

// ---------- Habits ----------
const habitList = $("habit-list");
const habitName = $("habit-name");
const habitNote = $("habit-note");

function saveHabits() {
  saveData("ss-habits", habits);
  renderHabits();
}

function renderHabits() {
  const today = todayString();
  const doneToday = habits.filter((habit) => habit.doneDates.includes(today)).length;
  setText("habit-count", habits.length === 0
    ? "No habits yet. Add one small habit above."
    : "Done today: " + doneToday + " of " + habits.length);

  habitList.replaceChildren();
  for (const habit of habits) {
    const isDone = habit.doneDates.includes(today);
    habitList.appendChild(makeRow({
      checkboxId: "habit-" + habit.id,
      done: isDone,
      text: habit.name,
      onToggle: (checked) => {
        if (checked) habit.doneDates.push(today);
        else habit.doneDates = habit.doneDates.filter((date) => date !== today);
        saveHabits();
      },
      extras: [makeElement("span", (habit.note ? habit.note + " · " : "") + "done " + habit.doneDates.length + " days", "item-meta")],
      deleteLabel: "Delete habit: " + habit.name,
      onDelete: () => { habits = habits.filter((other) => other.id !== habit.id); saveHabits(); }
    }));
  }
}

handleForm($("habit-form"), [
  [habitName, (value) => requiredText(value, "Write what you want to do regularly.", 60)],
  [habitNote, (value) => optionalText(value, 60)]
], $("habit-success"), () => {
  habits.push({ id: Date.now(), name: habitName.value.trim(), note: habitNote.value.trim(), doneDates: [] });
  saveHabits();
  return "Habit added.";
});

// ---------- Flashcards ----------
const cardList = $("card-list");
const cardSubject = $("card-subject");
const cardQuestion = $("card-question");
const cardAnswer = $("card-answer");
const reviewBox = $("review-box");
const reviewAnswer = $("review-answer");
const reviewShowBtn = $("review-show");
const reviewKnewBtn = $("review-knew");
const reviewAgainBtn = $("review-again");
let reviewQueue = []; // cards left in this review round

function saveCards() {
  saveData("ss-cards", cards);
  renderCards();
}

function renderCards() {
  const learned = cards.filter((card) => card.learned).length;
  setText("card-count", cards.length + " cards · " + learned + " learned · " + (cards.length - learned) + " to review");

  cardList.replaceChildren();
  for (const card of cards) {
    cardList.appendChild(makeRow({
      done: card.learned,
      text: card.subject + ": " + card.question,
      extras: [makeElement("span", card.learned ? "Learned" : "To review", "badge")],
      deleteLabel: "Delete card: " + card.question,
      onDelete: () => { cards = cards.filter((other) => other.id !== card.id); saveCards(); }
    }));
  }
}

// Show "Show answer" before the answer is visible, and the two choices after
function showAnswerButtons(answerShown) {
  reviewAnswer.hidden = !answerShown;
  reviewShowBtn.hidden = answerShown;
  reviewKnewBtn.hidden = !answerShown;
  reviewAgainBtn.hidden = !answerShown;
}

function showNextCard() {
  if (reviewQueue.length === 0) {
    reviewBox.hidden = true;
    setText("review-message", cards.length === 0
      ? "No cards yet. Add your first card below."
      : "Review finished. Nothing left to review right now.");
    return;
  }
  const card = reviewQueue[0];
  setText("review-subject", card.subject);
  setText("review-question", card.question);
  reviewAnswer.textContent = card.answer;
  showAnswerButtons(false);
  reviewBox.hidden = false;
  setText("review-message", reviewQueue.length + " left in this round");
}

$("review-start").addEventListener("click", () => {
  reviewQueue = shuffle(cards.filter((card) => !card.learned)); // shuffle() comes from the quiz code
  showNextCard();
});

reviewShowBtn.addEventListener("click", () => {
  showAnswerButtons(true);
  reviewKnewBtn.focus();
});

reviewKnewBtn.addEventListener("click", () => {
  reviewQueue.shift().learned = true;
  saveCards();
  showNextCard();
});

reviewAgainBtn.addEventListener("click", () => {
  reviewQueue.push(reviewQueue.shift()); // move the card to the end of the round
  showNextCard();
});

handleForm($("card-form"), [
  [cardSubject, (value) => requiredText(value, "Enter a subject.", 40)],
  [cardQuestion, (value) => requiredText(value, "Write a question.", 120)],
  [cardAnswer, (value) => requiredText(value, "Write the answer.", 300)]
], $("card-success"), () => {
  cards.push({
    id: Date.now(),
    subject: cardSubject.value.trim(),
    question: cardQuestion.value.trim(),
    answer: cardAnswer.value.trim(),
    learned: false
  });
  saveCards();
  return "Card saved.";
});

// ---------- Study tips ----------
const TIPS = [
  { topic: "study", title: "Active recall", text: "Close your notes and try to say the answer from memory before you check it." },
  { topic: "study", title: "Spaced repetition", text: "Review a topic again after one day, then three days, then a week." },
  { topic: "study", title: "Small concrete steps", text: "Turn \"study for the exam\" into \"solve 5 problems from chapter 3\"." },
  { topic: "focus", title: "Remove distractions", text: "Put your phone in another room for one focus session." },
  { topic: "focus", title: "Start with five minutes", text: "If you cannot start, promise yourself only five minutes. Starting is the hardest part." },
  { topic: "focus", title: "One task at a time", text: "Write the single task for this session before you press Start." },
  { topic: "wellbeing", title: "Take real breaks", text: "Stand up, drink water and look away from the screen during breaks." },
  { topic: "wellbeing", title: "Sleep helps memory", text: "Your brain stores what you learned while you sleep, so do not skip it before exams." }
];
const tipButtons = document.querySelectorAll("[data-tips]");
const tipList = $("tip-list");

function renderTips(topic) {
  tipList.replaceChildren();
  for (const tip of TIPS) {
    if (topic !== "all" && tip.topic !== topic) continue;
    const item = makeElement("li");
    item.append(makeElement("h3", tip.title), makeElement("p", tip.text));
    tipList.appendChild(item);
  }
}

for (const button of tipButtons) {
  button.addEventListener("click", () => {
    pressOnly(tipButtons, button);
    renderTips(button.dataset.tips);
  });
}

// A different tip each day: day of the month picks one from the list
function renderTipOfDay() {
  const tip = TIPS[new Date().getDate() % TIPS.length];
  setText("tip-day-heading", tip.title);
  setText("tip-day-text", tip.text);
}

// ---------- Today summary ----------
function renderToday() {
  const today = todayString();
  const minutes = focusLog[today] || 0;
  const sessions = sessionLog[today] || 0;
  const goalMinutes = profile ? profile.goal * 60 : 0;
  const percent = goalMinutes ? Math.min(100, Math.round((minutes / goalMinutes) * 100)) : 0;

  setText("today-focus", minutes + " min");
  setText("today-focus-note", goalMinutes ? "Goal: " + goalMinutes + " min" : "Set a goal in your profile");
  $("today-focus-bar").style.width = percent + "%";
  setText("today-tasks", tasks.filter((task) => task.done).length + " / " + tasks.length);
  setText("today-habits", habits.filter((habit) => habit.doneDates.includes(today)).length + " / " + habits.length);
  setText("timer-today", "Today: " + sessions + " sessions, " + minutes + " min");
}

// ---------- Stats ----------
function recordQuiz(percent) {
  quizLog.push({ date: todayString(), percent: percent });
  saveData("ss-quizzes", quizLog);
}

function sumValues(object) {
  return Object.values(object).reduce((total, value) => total + value, 0);
}

function renderStats() {
  const totalMinutes = sumValues(focusLog);
  const bestQuiz = quizLog.length === 0 ? "—" : Math.max(...quizLog.map((quiz) => quiz.percent)) + "%";
  const numbers = [
    ["Total focus", Math.floor(totalMinutes / 60) + " h " + (totalMinutes % 60) + " min"],
    ["Focus sessions", sumValues(sessionLog)],
    ["Tasks done", tasks.filter((task) => task.done).length + " / " + tasks.length],
    ["Habit check-ins", habits.reduce((total, habit) => total + habit.doneDates.length, 0)],
    ["Cards learned", cards.filter((card) => card.learned).length + " / " + cards.length],
    ["Quizzes played", quizLog.length],
    ["Best quiz score", bestQuiz]
  ];

  const statList = $("stat-list");
  statList.replaceChildren();
  for (const [label, value] of numbers) {
    const item = makeElement("li");
    item.append(makeElement("p", label, "item-meta"), makeElement("p", String(value), "stat-value"));
    statList.appendChild(item);
  }

  // Bar chart: each bar's height is its minutes compared with the best day
  const days = lastSevenDays();
  const maxMinutes = Math.max(60, ...days.map((day) => focusLog[day] || 0));
  const chart = $("week-chart");
  chart.replaceChildren();
  for (const day of days) {
    const minutes = focusLog[day] || 0;
    const weekday = new Date(day + "T00:00").toLocaleDateString("en", { weekday: "short" });
    const item = makeElement("li");
    const bar = makeElement("span", "", "week-bar");
    bar.style.height = Math.round((minutes / maxMinutes) * 140) + "px"; // the tallest bar is 140px
    item.setAttribute("aria-label", weekday + ": " + minutes + " minutes");
    item.append(makeElement("span", String(minutes), "item-meta"), bar, makeElement("span", weekday, "item-meta"));
    chart.appendChild(item);
  }
}

// ---------- First drawing of the page ----------
renderProfile();
renderTasks();
renderHabits();
renderCards();
renderTips("all");
renderTipOfDay();
renderToday();
showTime();
