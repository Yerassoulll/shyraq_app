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
   if (number < 5 || number > 20) return "The quiz needs 5 to 20 questions. Enter a number in that range.";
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
  return "The question server returned an error (code " + error.message + "). Try again in a few seconds.";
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
  showState("loading", "Loading " + settings.amount + " questions…");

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
    missed.push({ text: question.text, yours: answer, correct: question.correct });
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
    // Pick a short message that matches the score
  let title = "Keep practicing, you will get there!";
  if (percent === 100) title = "Perfect score!";
  else if (percent >= 70) title = "Great job!";
  else if (percent >= 40) title = "Good effort, review your mistakes below.";
  resultTitle.textContent = title;
  resultText.textContent = playerName + ", you scored " + score + " of " + questions.length + " (" + percent + "%).";
  reviewList.replaceChildren();

  if (missed.length === 0) {
    reviewList.appendChild(makeElement("li", "No mistakes. Perfect score!"));
  }
  for (const item of missed) {
    const li = makeElement("li", item.text);
    li.appendChild(makeElement("p", "Your answer: " + item.yours + " · Correct answer: " + item.correct));
    reviewList.appendChild(li);
  }
  quizBox.hidden = true;
  resultBox.hidden = false;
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
