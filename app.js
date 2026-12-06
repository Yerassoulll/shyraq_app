/*
  Student Names: Altyngali Yerassyl, Amangelgi Bexultan, Kultas Sunggat
  Student IDs: 240116025, 240116003, 240116002
  Course: PED 379 — Web Programming
  Section: 3
  Assignment: Midterm 2 Project
*/

"use strict";

const API_URL = "https://opentdb.com/api.php";
const COOLDOWN_SECONDS = 5;// Open Trivia DB allows one request per 5 seconds

// ---------- Page elements ----------
const setupForm = document.getElementById("setup-form");
const nameInput = document.getElementById("name");
const categorySelect = document.getElementById("category");
const difficultySelect = document.getElementById("difficulty");
const amountInput = document.getElementById("amount");
const typeSelect = document.getElementById("type");
const startBtn = document.getElementById("start-btn");
const demoErrorBtn = document.getElementById("demo-error-btn");

const stateBox = document.getElementById("state");
const stateText = document.getElementById("state-text");
const spinner = document.getElementById("spinner");
const retryBtn = document.getElementById("retry-btn");

const quizBox = document.getElementById("quiz");
const progressText = document.getElementById("progress");
const questionText = document.getElementById("question");
const answerList = document.getElementById("answers");
const feedbackText = document.getElementById("feedback");
const nextBtn = document.getElementById("next-btn");

const resultBox = document.getElementById("result");
const resultTitle = document.getElementById("result-title");
const resultText = document.getElementById("result-text");
const reviewList = document.getElementById("review");
const againBtn = document.getElementById("again-btn");
const quizEmptyNote = document.getElementById("quiz-empty-note");

// ---------- App state ----------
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

function validateCategory(value) {
  return value === "" ? "Choose a topic." : "";
}

function validateDifficulty(value) {
  return value === "" ? "Choose a difficulty." : "";
}

function validateAmount(value) {
  const text = value.trim();
  if (text === "") return "Enter how many questions you want.";
  if (!/^\d+$/.test(text)) return "Enter a whole number, for example 10.";
  const number = Number(text);
  if (number < 5 || number > 20) return "Choose a number from 5 to 20.";
  return "";
}

// ---------- Showing and clearing errors ----------
function setError(input, message) {
  document.getElementById(input.id + "-error").textContent = message;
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

// Clear an error as soon as the user edits the field
for (const input of [nameInput, categorySelect, difficultySelect, amountInput]) {
  input.addEventListener("input", () => setError(input, ""));
  input.addEventListener("change", () => setError(input, ""));
}

// ---------- The four states: loading, success, empty, error ----------
function showState(state, message) {
  quizEmptyNote.hidden = true;
  stateBox.hidden = false;
  stateBox.dataset.state = state;
  stateText.textContent = message;
  spinner.hidden = state !== "loading";
  retryBtn.hidden = state !== "error";
  if (state !== "success") {
    quizBox.hidden = true;
    resultBox.hidden = true;
  }
}

function friendlyError(error) {
  if (error.message === "demo") return "Demo error: this is how a failed request looks. Press Try again to load a real quiz.";
  if (error.message === "rate") return "Too many requests. The question server allows one request every 5 seconds. Wait a moment and try again.";
  if (error.message === "param") return "The server did not accept these settings. Change the topic or difficulty and try again.";
  if (error.name === "TypeError") return "Could not reach the question server. Check your internet connection and try again.";
  return "Something went wrong (code " + error.message + "). Try again in a moment.";
}

// Button pause so the student does not break the API limit
function startCooldown() {
  let seconds = COOLDOWN_SECONDS;
  coolingDown = true;
  startBtn.disabled = true;
  retryBtn.disabled = true;
  startBtn.textContent = "Wait " + seconds + "s";
  const timer = setInterval(() => {
    seconds--;
    if (seconds <= 0) {
      clearInterval(timer);
      coolingDown = false;
      startBtn.disabled = false;
      retryBtn.disabled = false;
      startBtn.textContent = "Start quiz";
    } else {
      startBtn.textContent = "Wait " + seconds + "s";
    }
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
function makeElement(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function startQuiz() {
  current = 0;
  score = 0;
  missed = [];
  showQuestion();
}

function showQuestion() {
  const question = questions[current];
  answered = false;
  progressText.textContent = "Question " + (current + 1) + " of " + questions.length + " · Score " + score;
  questionText.textContent = question.text;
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
    missed.push({ number: current + 1, text: question.text, yours: answer, correct: question.correct });
    feedbackText.textContent = "Not quite. The correct answer is: " + question.correct;
  }

  for (const button of answerList.querySelectorAll("button")) {
    button.disabled = true;
    if (button.textContent === question.correct) button.classList.add("correct");
  }
  if (!isCorrect) clickedButton.classList.add("wrong");

  progressText.textContent = "Question " + (current + 1) + " of " + questions.length + " · Score " + score;
  nextBtn.textContent = current === questions.length - 1 ? "See results" : "Next question";
  nextBtn.hidden = false;
  nextBtn.focus();
}

function showResult() {
  const percent = Math.round((score / questions.length) * 100);
  resultTitle.textContent = "Sprint finished!";
  resultText.textContent = playerName + ", you scored " + score + " of " + questions.length + " (" + percent + "%). " + getVerdict(percent);
  reviewList.replaceChildren();

  if (missed.length === 0) {
    reviewList.appendChild(makeElement("li", "No mistakes. Perfect score!"));
  }
  for (const item of missed) {
    const li = makeElement("li", item.number + ". " + item.text);
    li.appendChild(makeElement("p", "Your answer: " + item.yours + " · Correct answer: " + item.correct));
    reviewList.appendChild(li);
  }
  quizBox.hidden = true;
  resultBox.hidden = false;
  recordQuiz(percent); // saved for the Stats tab
}

// ---------- Event listeners ----------
setupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = runValidation([
    [nameInput, validateName],
    [categorySelect, validateCategory],
    [difficultySelect, validateDifficulty],
    [amountInput, validateAmount]
  ]);
  if (!valid) return; // invalid data is never sent to the API

  playerName = nameInput.value.trim();
  loadQuiz({
    amount: amountInput.value.trim(),
    category: categorySelect.value,
    difficulty: difficultySelect.value,
    type: typeSelect.value
  }, false);
});

nextBtn.addEventListener("click", () => {
  current++;
  if (current < questions.length) showQuestion();
  else showResult();
});

againBtn.addEventListener("click", () => {
  resultBox.hidden = true;
  stateBox.hidden = true;
  nameInput.focus();
});

demoErrorBtn.addEventListener("click", () => {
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

// Clear a field's error as soon as the user edits it
function clearErrorsOnEdit(inputs) {
  for (const input of inputs) {
    input.addEventListener("input", () => setError(input, ""));
  }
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

// Simple text checks used by several forms
function requiredText(value, emptyMessage, maxLength) {
  const text = value.trim();
  if (text === "") return emptyMessage;
  if (text.length > maxLength) return "Use up to " + maxLength + " characters.";
  return "";
}

function optionalText(value, maxLength) {
  return value.trim().length > maxLength ? "Use up to " + maxLength + " characters." : "";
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
const themeSelect = document.getElementById("theme");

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
const profilePanel = document.getElementById("profile-panel");
const profileForm = document.getElementById("profile-form");
const profileName = document.getElementById("profile-name");
const profileArea = document.getElementById("profile-area");
const profileGoal = document.getElementById("profile-goal");
const profileSuccess = document.getElementById("profile-success");
const greeting = document.getElementById("greeting");
const greetingText = document.getElementById("greeting-text");
const editProfileBtn = document.getElementById("edit-profile-btn");

function renderProfile() {
  if (!profile) {
    greeting.textContent = "Hi!";
    greetingText.textContent = "Create your profile to start your study day.";
    profilePanel.hidden = false;
    editProfileBtn.hidden = true;
    return;
  }
  greeting.textContent = "Hi, " + profile.name + "!";
  const area = profile.area ? profile.area + " · " : "";
  greetingText.textContent = area + "Daily focus goal: " + profile.goal + " h. One small step at a time.";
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

profileForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = runValidation([
    [profileName, validateName], // same rules as the quiz name
    [profileArea, (value) => optionalText(value, 40)],
    [profileGoal, (value) => (value === "" ? "Choose a daily goal." : "")]
  ]);
  if (!valid) return;

  profile = { name: profileName.value.trim(), area: profileArea.value.trim(), goal: Number(profileGoal.value) };
  saveData("ss-profile", profile);
  profilePanel.hidden = true;
  renderProfile();
  renderToday();
  flash(profileSuccess, "Profile saved. Have a productive day, " + profile.name + "!");
});

clearErrorsOnEdit([profileName, profileArea]);
profileGoal.addEventListener("change", () => setError(profileGoal, ""));

// ---------- Focus timer ----------
const MODE_MINUTES = { focus: 25, short: 5, long: 15 };
const modeButtons = document.querySelectorAll("[data-mode]");
const timerDisplay = document.getElementById("timer-display");
const timerStartBtn = document.getElementById("timer-start");
const timerResetBtn = document.getElementById("timer-reset");
const timerMessage = document.getElementById("timer-message");
const timerToday = document.getElementById("timer-today");

let timerMode = "focus";
let secondsLeft = MODE_MINUTES.focus * 60;
let timerId = null; // the setInterval id while the timer runs

function showTime() {
  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const seconds = String(secondsLeft % 60).padStart(2, "0");
  timerDisplay.textContent = minutes + ":" + seconds;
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
  for (const button of modeButtons) {
    button.setAttribute("aria-pressed", button.dataset.mode === mode ? "true" : "false");
  }
}

function finishSession() {
  stopTimer();
  if (timerMode === "focus") {
    const today = todayString();
    focusLog[today] = (focusLog[today] || 0) + MODE_MINUTES.focus;
    sessionLog[today] = (sessionLog[today] || 0) + 1;
    saveData("ss-focus", focusLog);
    saveData("ss-sessions", sessionLog);
    timerMessage.textContent = "Great work! Session saved. Time for a break.";
  } else {
    timerMessage.textContent = "Break is over. Ready to focus again?";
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
  timerMessage.textContent = "";
  timerId = setInterval(tick, 1000);
  timerStartBtn.textContent = "Pause";
});

timerResetBtn.addEventListener("click", () => setMode(timerMode));
for (const button of modeButtons) {
  button.addEventListener("click", () => setMode(button.dataset.mode));
}

// ---------- Planner ----------
const plannerForm = document.getElementById("planner-form");
const subjectInput = document.getElementById("task-subject");
const titleInput = document.getElementById("task-title");
const dateInput = document.getElementById("task-date");
const priorityInput = document.getElementById("task-priority");
const taskSuccess = document.getElementById("task-success");
const taskList = document.getElementById("task-list");
const taskCount = document.getElementById("task-count");
const taskBar = document.getElementById("task-bar");
const filterButtons = document.querySelectorAll("[data-filter]");
const PRIORITY_NAMES = { high: "Important", normal: "Normal", low: "Can wait" };
let taskFilter = "all";

function validateDate(value) {
  if (value === "") return "Choose a due date.";
  if (value < todayString()) return "The date cannot be in the past."; // "YYYY-MM-DD" texts compare like dates
  return "";
}

function saveTasksAndRender() {
  saveData("ss-tasks", tasks);
  renderTasks();
}

function renderTasks() {
  const doneCount = tasks.filter((task) => task.done).length;
  const percent = tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100);
  taskBar.style.width = percent + "%";
  taskCount.textContent = tasks.length === 0
    ? "No tasks yet. Add your first deadline above."
    : doneCount + " of " + tasks.length + " tasks done (" + percent + "%)";

  let shown = tasks;
  if (taskFilter === "active") shown = tasks.filter((task) => !task.done);
  if (taskFilter === "done") shown = tasks.filter((task) => task.done);
  shown = [...shown].sort((a, b) => a.date.localeCompare(b.date)); // nearest deadline first

  taskList.replaceChildren();
  for (const task of shown) {
    const item = makeElement("li", "", task.done ? "done" : "");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = "task-" + task.id;
    checkbox.checked = task.done;
    const label = makeElement("label", task.subject + ": " + task.title, "item-text");
    label.htmlFor = checkbox.id;
    const badge = makeElement("span", PRIORITY_NAMES[task.priority], "badge " + task.priority);
    const date = makeElement("span", "Due " + task.date, "item-meta");
    const deleteBtn = makeElement("button", "Delete", "secondary");
    deleteBtn.type = "button";
    deleteBtn.setAttribute("aria-label", "Delete task: " + task.title);

    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      saveTasksAndRender();
    });
    deleteBtn.addEventListener("click", () => {
      tasks = tasks.filter((other) => other.id !== task.id);
      saveTasksAndRender();
    });

    item.append(checkbox, label, badge, date, deleteBtn);
    taskList.appendChild(item);
  }
}

plannerForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = runValidation([
    [subjectInput, (value) => requiredText(value, "Enter a subject.", 40)],
    [titleInput, (value) => requiredText(value, "Describe the task.", 80)],
    [dateInput, validateDate]
  ]);
  if (!valid) return; // invalid tasks are never saved

  tasks.push({
    id: Date.now(),
    subject: subjectInput.value.trim(),
    title: titleInput.value.trim(),
    date: dateInput.value,
    priority: priorityInput.value,
    done: false
  });
  saveTasksAndRender();
  plannerForm.reset();
  flash(taskSuccess, "Task added.");
  subjectInput.focus();
});

for (const button of filterButtons) {
  button.addEventListener("click", () => {
    taskFilter = button.dataset.filter;
    pressOnly(filterButtons, button);
    renderTasks();
  });
}
clearErrorsOnEdit([subjectInput, titleInput, dateInput]);

// ---------- Habits ----------
const habitForm = document.getElementById("habit-form");
const habitName = document.getElementById("habit-name");
const habitNote = document.getElementById("habit-note");
const habitSuccess = document.getElementById("habit-success");
const habitList = document.getElementById("habit-list");
const habitCount = document.getElementById("habit-count");

function renderHabits() {
  const today = todayString();
  const doneToday = habits.filter((habit) => habit.doneDates.includes(today)).length;
  habitCount.textContent = habits.length === 0
    ? "No habits yet. Add one small habit above."
    : "Done today: " + doneToday + " of " + habits.length;

  habitList.replaceChildren();
  for (const habit of habits) {
    const isDone = habit.doneDates.includes(today);
    const item = makeElement("li", "", isDone ? "done" : "");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = "habit-" + habit.id;
    checkbox.checked = isDone;
    const label = makeElement("label", habit.name, "item-text");
    label.htmlFor = checkbox.id;
    const note = makeElement("span", (habit.note ? habit.note + " · " : "") + "done " + habit.doneDates.length + " days", "item-meta");
    const deleteBtn = makeElement("button", "Delete", "secondary");
    deleteBtn.type = "button";
    deleteBtn.setAttribute("aria-label", "Delete habit: " + habit.name);

    checkbox.addEventListener("change", () => {
      if (checkbox.checked) habit.doneDates.push(today);
      else habit.doneDates = habit.doneDates.filter((date) => date !== today);
      saveData("ss-habits", habits);
      renderHabits();
    });
    deleteBtn.addEventListener("click", () => {
      habits = habits.filter((other) => other.id !== habit.id);
      saveData("ss-habits", habits);
      renderHabits();
    });

    item.append(checkbox, label, note, deleteBtn);
    habitList.appendChild(item);
  }
}

habitForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = runValidation([
    [habitName, (value) => requiredText(value, "Write what you want to do regularly.", 60)],
    [habitNote, (value) => optionalText(value, 60)]
  ]);
  if (!valid) return;

  habits.push({ id: Date.now(), name: habitName.value.trim(), note: habitNote.value.trim(), doneDates: [] });
  saveData("ss-habits", habits);
  renderHabits();
  habitForm.reset();
  flash(habitSuccess, "Habit added.");
  habitName.focus();
});
clearErrorsOnEdit([habitName, habitNote]);

// ---------- Flashcards ----------
const cardForm = document.getElementById("card-form");
const cardSubject = document.getElementById("card-subject");
const cardQuestion = document.getElementById("card-question");
const cardAnswer = document.getElementById("card-answer");
const cardSuccess = document.getElementById("card-success");
const cardList = document.getElementById("card-list");
const cardCount = document.getElementById("card-count");
const reviewStartBtn = document.getElementById("review-start");
const reviewBox = document.getElementById("review-box");
const reviewSubject = document.getElementById("review-subject");
const reviewQuestion = document.getElementById("review-question");
const reviewAnswer = document.getElementById("review-answer");
const reviewShowBtn = document.getElementById("review-show");
const reviewKnewBtn = document.getElementById("review-knew");
const reviewAgainBtn = document.getElementById("review-again");
const reviewMessage = document.getElementById("review-message");
let reviewQueue = []; // cards left in this review round

function renderCards() {
  const learned = cards.filter((card) => card.learned).length;
  cardCount.textContent = cards.length + " cards · " + learned + " learned · " + (cards.length - learned) + " to review";

  cardList.replaceChildren();
  for (const card of cards) {
    const item = makeElement("li", "", card.learned ? "done" : "");
    const text = makeElement("span", card.subject + ": " + card.question, "item-text");
    const status = makeElement("span", card.learned ? "Learned" : "To review", "badge");
    const deleteBtn = makeElement("button", "Delete", "secondary");
    deleteBtn.type = "button";
    deleteBtn.setAttribute("aria-label", "Delete card: " + card.question);
    deleteBtn.addEventListener("click", () => {
      cards = cards.filter((other) => other.id !== card.id);
      saveData("ss-cards", cards);
      renderCards();
    });
    item.append(text, status, deleteBtn);
    cardList.appendChild(item);
  }
}

function showNextCard() {
  if (reviewQueue.length === 0) {
    reviewBox.hidden = true;
    reviewMessage.textContent = cards.length === 0
      ? "No cards yet. Add your first card below."
      : "Review finished. Nothing left to review right now.";
    return;
  }
  const card = reviewQueue[0];
  reviewSubject.textContent = card.subject;
  reviewQuestion.textContent = card.question;
  reviewAnswer.textContent = card.answer;
  reviewAnswer.hidden = true;
  reviewShowBtn.hidden = false;
  reviewKnewBtn.hidden = true;
  reviewAgainBtn.hidden = true;
  reviewBox.hidden = false;
  reviewMessage.textContent = reviewQueue.length + " left in this round";
}

reviewStartBtn.addEventListener("click", () => {
  reviewQueue = shuffle(cards.filter((card) => !card.learned)); // shuffle() comes from the quiz code
  showNextCard();
});

reviewShowBtn.addEventListener("click", () => {
  reviewAnswer.hidden = false;
  reviewShowBtn.hidden = true;
  reviewKnewBtn.hidden = false;
  reviewAgainBtn.hidden = false;
  reviewKnewBtn.focus();
});

reviewKnewBtn.addEventListener("click", () => {
  const card = reviewQueue.shift();
  card.learned = true;
  saveData("ss-cards", cards);
  renderCards();
  showNextCard();
});

reviewAgainBtn.addEventListener("click", () => {
  reviewQueue.push(reviewQueue.shift()); // move the card to the end of the round
  showNextCard();
});

cardForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const valid = runValidation([
    [cardSubject, (value) => requiredText(value, "Enter a subject.", 40)],
    [cardQuestion, (value) => requiredText(value, "Write a question.", 120)],
    [cardAnswer, (value) => requiredText(value, "Write the answer.", 300)]
  ]);
  if (!valid) return;

  cards.push({
    id: Date.now(),
    subject: cardSubject.value.trim(),
    question: cardQuestion.value.trim(),
    answer: cardAnswer.value.trim(),
    learned: false
  });
  saveData("ss-cards", cards);
  renderCards();
  cardForm.reset();
  flash(cardSuccess, "Card saved.");
  cardSubject.focus();
});
clearErrorsOnEdit([cardSubject, cardQuestion, cardAnswer]);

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
const tipList = document.getElementById("tip-list");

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
  document.getElementById("tip-day-heading").textContent = tip.title;
  document.getElementById("tip-day-text").textContent = tip.text;
}

// ---------- Today summary ----------
function renderToday() {
  const today = todayString();
  const minutes = focusLog[today] || 0;
  const sessions = sessionLog[today] || 0;
  const goalMinutes = profile ? profile.goal * 60 : 0;

  document.getElementById("today-focus").textContent = minutes + " min";
  document.getElementById("today-focus-note").textContent = goalMinutes
    ? "Goal: " + goalMinutes + " min"
    : "Set a goal in your profile";
  const percent = goalMinutes ? Math.min(100, Math.round((minutes / goalMinutes) * 100)) : 0;
  document.getElementById("today-focus-bar").style.width = percent + "%";

  const doneTasks = tasks.filter((task) => task.done).length;
  document.getElementById("today-tasks").textContent = doneTasks + " / " + tasks.length;
  const doneHabits = habits.filter((habit) => habit.doneDates.includes(today)).length;
  document.getElementById("today-habits").textContent = doneHabits + " / " + habits.length;
  timerToday.textContent = "Today: " + sessions + " sessions, " + minutes + " min";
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

  const statList = document.getElementById("stat-list");
  statList.replaceChildren();
  for (const [label, value] of numbers) {
    const item = makeElement("li");
    item.append(makeElement("p", label, "item-meta"), makeElement("p", String(value), "stat-value"));
    statList.appendChild(item);
  }

  // Bar chart: each bar's height is its minutes compared with the best day
  const days = lastSevenDays();
  const maxMinutes = Math.max(60, ...days.map((day) => focusLog[day] || 0));
  const chart = document.getElementById("week-chart");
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
