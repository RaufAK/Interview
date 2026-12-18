# Rounds: Med School Interview Practice

A web app for practicing medical school interviews out loud, tailored to the school you're applying to.

## Features
- **222 U.S. MD and DO schools**: choose your school and practice questions built from its mission, its MD/DO identity, whether it's public, and the health issues of its state. This includes all 16 Texas schools (13 MD, 3 DO). General questions ("Why medicine?", "Why this school?") are mixed in.
- **Question bank**: 43 general questions across 7 categories, plus about 7–16 questions per school (2,556 in total). You can also have Claude write 5 more for any school.
- **Realistic interviewer**: the interviewer greets you, reads each question aloud, and then shows it on screen. After each answer it asks a follow-up based on what you said, up to 2 per question, in single practice questions and mock interviews alike. Each follow-up starts with a short reaction ("That's interesting. I grew up in a small town myself."). The interviewer only reacts when it is about to ask a follow-up. When the AI isn't available, it asks the question's prepared follow-ups instead. Follow-ups stop when fewer than 45 seconds remain on the timer.
- **Natural interviewer voice**: the interviewer speaks with Kokoro, an open-source neural voice that runs on your computer (no account, works offline). Choose from 8 voices (American and British, male and female) and set the volume and speed. Use **Test voice** to hear your choice. The voice model (about 90 MB) downloads the first time the server starts. Until it's ready, or if it ever fails, the browser's built-in voice is used instead. The question's audio is prepared while you read the page, so speaking starts right away.
- **Timers you control**: thinking time (default 1 minute) and time per question (default 8 minutes, covering the answer and any follow-ups). You can switch timers on or off at any point, including mid-question.
- **Mock interviews you can pause**: 3–10 questions. Stop whenever you like and continue later from where you left off.
- **Automatic transcripts from your recording**: after each answer, the recording is transcribed by Whisper, an open-source speech-recognition model that runs on your computer (no extra account). It's split into your main answer and each follow-up. The live browser transcript is still shown while you speak and used as a backup.
- **Processing screen with feedback right after every question**: when you finish an answer, a short processing screen saves it, uploads the recording, transcribes it and gets Claude's feedback, then takes you to the feedback by itself. Temporary errors are retried automatically.
- **Upload only when something fails**: if a recording truly can't be transcribed (and there's no live transcript), the processing screen offers to upload an audio or video clip instead. Review pages also have an upload button for older answers.
- **AI feedback** on every answer: an overall score, an **estimated chance that the answer would get a passing rating**, strengths, improvements, rubric scores, missed points and an outline of a stronger answer.
- **Interview results**: after the last question of a mock interview, the results page opens by itself. Claude reads all your answers together and estimates how likely you'd be to pass the whole interview, with a score for each question and what to practice next.
- **PDF reports**: download any interview's results as a PDF (overall assessment, every question with its follow-ups, your transcript and the feedback), or every mock interview in one PDF. Use the buttons on the results page or on Progress.
- **Works offline**: questions, timers, recording, the interviewer's voice, transcription and prepared follow-ups all run on your computer. Offline, AI feedback and interview assessments are queued. They're written automatically within about a minute of reconnecting, and the results page updates by itself.
- **Instant feedback without AI**: pace, filler words, time used and a key-talking-point checklist.
- **Recording and transcript**: optional audio or video recording, and a live transcript (Chrome/Edge). You can edit the transcript afterwards.
- **Progress**: everything is saved in a local SQLite database. The Progress page shows averages, past mock interviews and every session, filterable by school.

Pass likelihoods are AI estimates for practice. They do not predict any school's decision. School profiles are short summaries, so check each school's website.

## Set up on a Mac
You need [Homebrew](https://brew.sh), Node.js 18 or later (22 recommended) and Google Chrome (best for the live transcript).

```bash
brew install node@22 git                     # skip what you already have
git clone https://github.com/RaufAK/Interview.git
cd Interview
npm install
```

Then connect Claude, using **one** of these:

```bash
# A: sign in with a Claude Console account (opens your browser)
brew install anthropics/tap/ant
ant auth login

# B: or use an API key: put it in a file called .env in this folder
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .env
```

Start the app with `npm start` and open http://localhost:8000. Stop it with Ctrl+C.

The `ant auth login` sign-in expires a few weeks after you log in. If the app says the credentials are missing, run `ant auth login` again and restart. The `.env` file is ignored by git, so the key is never committed.

On first start, the server downloads the Whisper speech-to-text model (about 80 MB) and the Kokoro voice model (about 90 MB) into `data/models`, which needs internet once. After that, both work offline.

Practice, timers, recording, transcription, history and PDFs work without Claude credentials or internet. Without them, the interviewer falls back to prepared follow-ups and simple reactions. AI feedback, pass estimates and AI-written questions need credentials.

Optional environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | | Claude API key (not needed after `ant auth login`) |
| `PORT` | `8000` | Server port |
| `FEEDBACK_MODEL` | `claude-opus-5-5` | Claude model used |
| `WHISPER_MODEL` | `Xenova/whisper-base.en` | Speech-to-text model. `Xenova/whisper-tiny.en` is faster and smaller but less accurate; `Xenova/whisper-small.en` is more accurate but slower |
| `FEEDBACK_EFFORT` | `medium` | `low` / `medium` / `high` for feedback and assessments (follow-ups always use `low` to keep pauses short) |
| `ROUNDS_DATA_DIR` | `./data` | Where the database, recordings and speech model are kept |

Any of these can go in the `.env` file as `NAME=value` lines instead of being typed in the terminal.

The `data/` folder is git-ignored. Back it up if you want to keep your history.

## How the code is organised
| File | What it does |
|---|---|
| `index.html` | Page shell: top bar and the `<main>` the app draws into |
| `css/styles.css` | Earth-tone theme. Colours are CSS variables at the top |
| `js/questions.js` | General question bank |
| `js/schools.js` | Schools, mission focus tags and state health issues |
| `js/schoolQuestions.js` | Question templates filled in for each school |
| `js/app.js` | The whole front end: router, pages, interview station, review |
| `server.js` | Express server: SQLite storage, recordings, Whisper transcription, the Kokoro voice, all Claude calls, the offline queue and PDF reports |

Each file starts with a comment explaining how it works, and each section and function has a short comment.

## Adding questions or schools
- **General question**: add to `js/questions.js` (see the comment at the top for the fields).
- **School**: add a row to `ROWS` in `js/schools.js`, using tags from `window.FOCUS`.
- **School question template**: add to `GENERAL`, `PUBLIC`, `OSTEO` or `BY_FOCUS` in `js/schoolQuestions.js`.
