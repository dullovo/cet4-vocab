// ===== State =====
var STORAGE_KEY = "cet4_vocab_progress";

function loadProgress() {
  try {
    var raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}

function saveProgress(prog) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
}

var progress = loadProgress();

function getStatus(word) {
  if (progress[word] !== undefined) return progress[word];
  for (var i = 0; i < WORDS.length; i++) {
    if (WORDS[i].word === word) return WORDS[i].status;
  }
  return "new";
}

function setStatus(word, status) {
  progress[word] = status;
  saveProgress(progress);
}

// ===== Tab Switching =====
function switchTab(tab, btn) {
  var pages = document.querySelectorAll(".tab-page");
  for (var i = 0; i < pages.length; i++) pages[i].classList.remove("active");
  var navs = document.querySelectorAll(".nav-btn");
  for (var i = 0; i < navs.length; i++) navs[i].classList.remove("active");
  document.getElementById("tab-" + tab).classList.add("active");
  if (btn) btn.classList.add("active");
  if (tab === "weak") renderWeakList();
  if (tab === "list") renderWordList();
}

// ===== Flashcard =====
var currentWord = null;
var isFlipped = false;

function pickNextWord() {
  var pools = { "new": [], "weak": [], "learned": [] };
  for (var i = 0; i < WORDS.length; i++) {
    var w = WORDS[i];
    var s = getStatus(w.word);
    if (s === "fuzzy") s = "weak";
    if (pools[s]) pools[s].push(w);
    else pools["new"].push(w);
  }

  if (pools["new"].length > 0) {
    return pools["new"][Math.floor(Math.random() * pools["new"].length)];
  }
  if (pools["weak"].length > 0) {
    return pools["weak"][Math.floor(Math.random() * pools["weak"].length)];
  }
  if (pools["learned"].length > 0) {
    return pools["learned"][Math.floor(Math.random() * pools["learned"].length)];
  }
  return WORDS[Math.floor(Math.random() * WORDS.length)];
}

function renderCard() {
  if (!currentWord) return;
  document.getElementById("fc-word").textContent = currentWord.word;
  document.getElementById("fc-definition").textContent = currentWord.definition;
  document.getElementById("flashcard").classList.remove("flipped");
  isFlipped = false;
  updateProgressBadge();
  updateNavBadge();
}

function showWord() {
  currentWord = pickNextWord();
  renderCard();
}

function updateProgressBadge() {
  var total = WORDS.length;
  var learned = 0;
  for (var i = 0; i < WORDS.length; i++) {
    if (getStatus(WORDS[i].word) === "learned") learned++;
  }
  document.getElementById("fc-progress-text").textContent = learned + "/" + total;

  var badge = document.getElementById("fc-pool-badge");
  var s = currentWord ? getStatus(currentWord.word) : "new";
  if (s === "new") badge.textContent = "新词";
  else if (s === "weak" || s === "fuzzy") badge.textContent = "薄弱";
  else badge.textContent = "已掌握";
}

document.getElementById("flashcard").addEventListener("click", function () {
  var card = document.getElementById("flashcard");
  isFlipped = !isFlipped;
  if (isFlipped) card.classList.add("flipped");
  else card.classList.remove("flipped");
});

function markWord(status) {
  if (!currentWord) return;
  setStatus(currentWord.word, status);
  currentWord = pickNextWord();
  renderCard();
}

document.addEventListener("keydown", function (e) {
  var fcTab = document.getElementById("tab-flashcard");
  if (!fcTab.classList.contains("active")) return;
  if (e.key === "ArrowLeft") markWord("weak");
  else if (e.key === "ArrowDown") markWord("fuzzy");
  else if (e.key === "ArrowRight") markWord("learned");
  else if (e.key === " " || e.key === "Spacebar") {
    e.preventDefault();
    var card = document.getElementById("flashcard");
    isFlipped = !isFlipped;
    if (isFlipped) card.classList.add("flipped");
    else card.classList.remove("flipped");
  }
});

// ===== Weak Words =====
function getWeakWords() {
  var result = [];
  for (var i = 0; i < WORDS.length; i++) {
    var s = getStatus(WORDS[i].word);
    if (s === "weak" || s === "fuzzy") result.push(WORDS[i]);
  }
  return result;
}

function renderWeakList() {
  var weakWords = getWeakWords();
  document.getElementById("weak-count").textContent = weakWords.length;

  var list = document.getElementById("weak-list");
  var empty = document.getElementById("weak-empty");

  if (weakWords.length === 0) {
    list.innerHTML = "";
    empty.style.display = "block";
    document.getElementById("btn-start-quiz").disabled = true;
    document.getElementById("weak-correct-badge").style.display = "none";
  } else {
    empty.style.display = "none";
    document.getElementById("btn-start-quiz").disabled = false;

    var quizDone = loadQuizState();
    var allCorrect = weakWords.every(function (w) { return quizDone.correct.includes(w.word); });
    document.getElementById("weak-correct-badge").style.display = allCorrect ? "inline" : "none";

    list.innerHTML = weakWords.map(function (w) {
      return '<div class="weak-item">' +
        '<div class="weak-item-header" onclick="toggleWeakItem(this)">' +
        '<span class="word">' + w.word + '</span>' +
        '<span class="arrow">▼</span>' +
        '</div>' +
        '<div class="weak-item-body">' + w.definition + '</div>' +
        '</div>';
    }).join("");
  }
  updateNavBadge();
}

function toggleWeakItem(header) {
  header.parentElement.classList.toggle("open");
}

// ===== Quiz =====
var quizWords = [];
var quizIndex = 0;
var quizCorrect = 0;
var quizTotal = 0;
var quizAnswer = "";

function loadQuizState() {
  try {
    var raw = localStorage.getItem("cet4_quiz_state");
    return raw ? JSON.parse(raw) : { correct: [] };
  } catch (e) { return { correct: [] }; }
}

function saveQuizState(state) {
  localStorage.setItem("cet4_quiz_state", JSON.stringify(state));
}

function startQuiz() {
  quizWords = getWeakWords();
  if (quizWords.length === 0) return;

  for (var i = quizWords.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = quizWords[i]; quizWords[i] = quizWords[j]; quizWords[j] = tmp;
  }
  quizIndex = 0;
  quizCorrect = 0;
  quizTotal = quizWords.length;

  document.getElementById("weak-list-mode").style.display = "none";
  document.getElementById("weak-quiz-mode").style.display = "block";
  document.getElementById("btn-start-quiz").style.display = "none";
  showQuizQuestion();
}

function exitQuiz() {
  document.getElementById("weak-list-mode").style.display = "block";
  document.getElementById("weak-quiz-mode").style.display = "none";
  document.getElementById("btn-start-quiz").style.display = "";
  renderWeakList();
}

function showQuizQuestion() {
  if (quizIndex >= quizWords.length) {
    document.getElementById("quiz-score").textContent = quizCorrect + "/" + quizTotal;
    document.getElementById("quiz-question").textContent = "测验完成！";
    document.getElementById("quiz-options").innerHTML = "";
    document.getElementById("quiz-feedback").textContent =
      "正确 " + quizCorrect + "/" + quizTotal + " 题";

    var state = loadQuizState();
    for (var i = 0; i < quizWords.length; i++) {
      if (!state.correct.includes(quizWords[i].word)) state.correct.push(quizWords[i].word);
    }
    saveQuizState(state);
    return;
  }

  var target = quizWords[quizIndex];
  var askEn = Math.random() < 0.5;

  var others = [];
  for (var i = 0; i < WORDS.length; i++) {
    if (WORDS[i].word !== target.word) others.push(WORDS[i]);
  }
  for (var i = others.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = others[i]; others[i] = others[j]; others[j] = tmp;
  }
  others = others.slice(0, 3);

  var correctText = askEn ? target.definition : target.word;
  quizAnswer = correctText;

  var options = others.map(function (w) { return askEn ? w.definition : w.word; });
  options.push(correctText);
  for (var i = options.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var tmp = options[i]; options[i] = options[j]; options[j] = tmp;
  }

  document.getElementById("quiz-score").textContent =
    quizIndex + "/" + quizTotal + "  正确: " + quizCorrect;
  document.getElementById("quiz-question").textContent =
    askEn ? target.word : target.definition;

  var optsDiv = document.getElementById("quiz-options");
  optsDiv.innerHTML = "";
  for (var i = 0; i < options.length; i++) {
    var btn = document.createElement("button");
    btn.className = "quiz-option";
    btn.textContent = options[i];
    btn.addEventListener("click", makeQuizClickHandler(options[i]));
    optsDiv.appendChild(btn);
  }
  document.getElementById("quiz-feedback").textContent = "";
}

function makeQuizClickHandler(chosen) {
  return function (e) { answerQuiz(e.currentTarget, chosen); };
}

function answerQuiz(btn, chosen) {
  var allBtns = btn.parentElement.querySelectorAll(".quiz-option");
  for (var i = 0; i < allBtns.length; i++) allBtns[i].disabled = true;

  if (chosen === quizAnswer) {
    btn.classList.add("correct");
    document.getElementById("quiz-feedback").textContent = "正确！";
    document.getElementById("quiz-feedback").style.color = "var(--green)";
    quizCorrect++;
  } else {
    btn.classList.add("wrong");
    for (var i = 0; i < allBtns.length; i++) {
      if (allBtns[i].textContent === quizAnswer) allBtns[i].classList.add("correct");
    }
    document.getElementById("quiz-feedback").textContent = "正确答案: " + quizAnswer;
    document.getElementById("quiz-feedback").style.color = "var(--red)";
  }

  quizIndex++;
  document.getElementById("quiz-score").textContent =
    (quizIndex > quizTotal ? quizTotal : quizIndex) + "/" + quizTotal + "  正确: " + quizCorrect;

  setTimeout(showQuizQuestion, 1000);
}

// ===== Word List =====
var listFilter = "all";

function setFilter(filter, btn) {
  listFilter = filter;
  var buttons = document.querySelectorAll(".filter-btn");
  for (var i = 0; i < buttons.length; i++) buttons[i].classList.remove("active");
  btn.classList.add("active");
  renderWordList();
}

function renderWordList() {
  var search = document.getElementById("search-input").value.toLowerCase().trim();

  var filtered = [];
  for (var i = 0; i < WORDS.length; i++) {
    var w = WORDS[i];
    var s = getStatus(w.word);

    if (listFilter === "new" && s !== "new") continue;
    if (listFilter === "learned" && s !== "learned") continue;
    if (listFilter === "weak" && s !== "weak" && s !== "fuzzy") continue;

    if (search && w.word.toLowerCase().indexOf(search) === -1 && w.definition.toLowerCase().indexOf(search) === -1) continue;

    filtered.push(w);
  }

  var groups = {};
  for (var i = 0; i < filtered.length; i++) {
    var letter = filtered[i].word[0].toUpperCase();
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(filtered[i]);
  }

  var list = document.getElementById("word-list");
  if (filtered.length === 0) {
    list.innerHTML = '<div class="empty-state"><p>没有匹配的词</p></div>';
    return;
  }

  var html = "";
  var letters = Object.keys(groups).sort();
  for (var i = 0; i < letters.length; i++) {
    var letter = letters[i];
    var words = groups[letter];
    html += '<div style="color:var(--text-dim);font-size:12px;padding:8px 4px 4px;font-weight:600;">' + letter + '</div>';
    for (var j = 0; j < words.length; j++) {
      var w = words[j];
      var s = getStatus(w.word);
      var cls = "wl-status-new";
      if (s === "learned") cls = "wl-status-learned";
      else if (s === "weak" || s === "fuzzy") cls = "wl-status-weak";
      html += '<div class="word-list-item">' +
        '<div><span class="wl-word">' + w.word + '</span>' +
        '<span class="wl-status ' + cls + '"></span></div>' +
        '<span class="wl-def">' + w.definition + '</span></div>';
    }
  }
  list.innerHTML = html;
}

// ===== Nav Badge =====
function updateNavBadge() {
  var weakWords = getWeakWords();
  var badge = document.getElementById("nav-weak-badge");
  if (weakWords.length > 0) {
    badge.style.display = "flex";
    badge.textContent = weakWords.length;
  } else {
    badge.style.display = "none";
  }
}

// ===== Init =====
function init() {
  showWord();
  renderWordList();
  renderWeakList();
  updateNavBadge();
}

document.addEventListener("DOMContentLoaded", init);
