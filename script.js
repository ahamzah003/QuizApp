// 1. Question and Quiz classes
class Question {
    constructor(data) {
        this.text = decodeURIComponent(data.question);
        this.correctAnswer = decodeURIComponent(data.correct_answer);
        this.options = data.incorrect_answers.map(function(answer) {
            return decodeURIComponent(answer);
        });
        this.options.push(this.correctAnswer);

        // Shuffle by swapping each option with a random option.
        for (let i = this.options.length - 1; i > 0; i--) {
            let j = Math.floor(Math.random() * (i + 1));
            let temp = this.options[i];
            this.options[i] = this.options[j];
            this.options[j] = temp;
        }
    }
}

class Quiz {
    constructor(questions) {
        this.questions = questions;
        this.currentIndex = 0;
        this.score = 0;
    }
    getCurrentQuestion() {
        return this.questions[this.currentIndex];
    }
    checkAnswer(answer) {
        if (answer === this.getCurrentQuestion().correctAnswer) {
            this.score++;
            return true;
        }
        return false;
    }
    nextQuestion() {
        this.currentIndex++;
    }
    isFinished() {
        return this.currentIndex >= this.questions.length;
    }
}

// 2. Select HTML elements
const startScreen = document.getElementById('start-screen');
const quizScreen = document.getElementById('quiz-screen');
const resultsScreen = document.getElementById('results-screen');
const startButton = document.getElementById('start-button');
const retryButton = document.getElementById('retry-button');
const statusMessage = document.getElementById('status');
const answers = document.getElementById('answers');
const nextButton = document.getElementById('next-button');
const feedback = document.getElementById('feedback');
const timerDisplay = document.getElementById('timer');

let quiz;
let timer;
let timeLeft;
let answered = false;
let loading = false;
let lastRequest = 0;
let bestScore = Number(localStorage.getItem('bestScore')) || 0;
document.getElementById('best-score').textContent = bestScore;

function showScreen(screen) {
    startScreen.hidden = true;
    quizScreen.hidden = true;
    resultsScreen.hidden = true;
    screen.hidden = false;
}

// 3. Fetch all ten questions in a single request.
async function startQuiz() {
    if (loading) return;
    if (Date.now() - lastRequest < 5000) {
        statusMessage.textContent = 'Please wait a few seconds before trying again.';
        retryButton.hidden = false;
        return;
    }
    loading = true;
    startButton.disabled = true;
    retryButton.hidden = true;
    statusMessage.textContent = 'Loading...';

    let category = document.getElementById('category').value;
    let difficulty = document.getElementById('difficulty').value;
    let url = 'https://opentdb.com/api.php?amount=10&type=multiple&encode=url3986';
    if (category !== '') url += '&category=' + category;
    if (difficulty !== '') url += '&difficulty=' + difficulty;

    try {
        lastRequest = Date.now();
        const response = await fetch(url);
        if (!response.ok) throw new Error('Request failed');
        const data = await response.json();
        if (data.response_code !== 0 || data.results.length !== 10) {
            throw new Error('Questions unavailable');
        }
        const questions = data.results.map(function(item) {
            return new Question(item);
        });
        quiz = new Quiz(questions);
        statusMessage.textContent = '';
        showScreen(quizScreen);
        displayQuestion();
    } catch (error) {
        statusMessage.textContent = 'Unable to load questions. Check your connection or choose another category or difficulty. Wait 5 seconds and try again.';
        retryButton.hidden = false;
    } finally {
        loading = false;
        startButton.disabled = false;
    }
}

// 4. Display a question and create its answer buttons.
function displayQuestion() {
    clearInterval(timer);
    answered = false;
    nextButton.disabled = true;
    feedback.textContent = '';
    answers.innerHTML = '';
    const question = quiz.getCurrentQuestion();
    document.getElementById('question').textContent = question.text;
    document.getElementById('progress').textContent = 'Question ' + (quiz.currentIndex + 1) + ' of ' + quiz.questions.length;
    document.getElementById('score').textContent = quiz.score;

    for (let option of question.options) {
        const button = document.createElement('button');
        button.textContent = option;
        button.classList.add('answer');
        button.addEventListener('click', function() {
            finishQuestion(option, button);
        });
        answers.appendChild(button);
    }
    startTimer();
}

// 5. Handle both an answer and a timeout.
function finishQuestion(answer, selectedButton) {
    if (answered) return;
    answered = true;
    clearInterval(timer);
    const correctAnswer = quiz.getCurrentQuestion().correctAnswer;

    if (answer === null) {
        feedback.textContent = 'Time is up! Correct answer: ' + correctAnswer;
    } else if (quiz.checkAnswer(answer)) {
        feedback.textContent = 'Correct!';
    } else {
        selectedButton.classList.add('wrong');
        feedback.textContent = 'Wrong! Correct answer: ' + correctAnswer;
    }

    for (let button of answers.children) {
        button.disabled = true;
        if (button.textContent === correctAnswer) {
            button.classList.add('correct');
        }
    }
    document.getElementById('score').textContent = quiz.score;
    nextButton.disabled = false;
}

function startTimer() {
    timeLeft = 15;
    timerDisplay.textContent = timeLeft;
    timer = setInterval(function() {
        timeLeft--;
        timerDisplay.textContent = timeLeft;
        if (timeLeft === 0) finishQuestion(null, null);
    }, 1000);
}

// 6. Show results and save the best score.
function showResults() {
    clearInterval(timer);
    const percentage = quiz.score / quiz.questions.length * 100;
    document.getElementById('final-score').textContent = 'Final score: ' + quiz.score + '/' + quiz.questions.length;
    document.getElementById('percentage').textContent = 'Percentage: ' + Math.round(percentage) + '%';
    let message;
    if (percentage >= 80) {
        message = 'Great job!';
    } else if (percentage >= 50) {
        message = 'Good effort! Keep practising.';
    } else {
        message = 'Keep learning and try again!';
    }
    document.getElementById('result-message').textContent = message;
    if (quiz.score > bestScore) {
        bestScore = quiz.score;
        localStorage.setItem('bestScore', bestScore);
    }
    showScreen(resultsScreen);
}

// 7. Event listeners
document.getElementById('start-form').addEventListener('submit', function(event) {
    event.preventDefault();
    startQuiz();
});
retryButton.addEventListener('click', startQuiz);
nextButton.addEventListener('click', function() {
    if (!answered) return;
    clearInterval(timer);
    quiz.nextQuestion();
    if (quiz.isFinished()) {
        showResults();
    } else {
        displayQuestion();
    }
});
document.getElementById('play-again').addEventListener('click', function() {
    clearInterval(timer);
    quiz = null;
    answered = false;
    timeLeft = 15;
    document.getElementById('start-form').reset();
    document.getElementById('best-score').textContent = bestScore;
    statusMessage.textContent = '';
    retryButton.hidden = true;
    showScreen(startScreen);
});
