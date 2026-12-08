# Rounds: Med School Interview Practice

A web app for practicing medical school interviews out loud, tailored to the school you're applying to.

## Features
- **222 U.S. MD and DO schools**: choose your school and practice questions built from its mission, its MD/DO identity, whether it's public, and the health issues of its state. This includes all 16 Texas schools (13 MD, 3 DO). General questions ("Why medicine?", "Why this school?") are mixed in.
- **Question bank**: 43 general questions across 7 categories, plus about 7–16 questions per school (2,556 in total). You can also have Claude write 5 more for any school.
- **Realistic interviewer**: the interviewer greets you, reads each question aloud, and then shows it on screen. After each answer it asks a follow-up based on what you said, up to 2 per question, in single practice questions and mock interviews alike. Each follow-up starts with a short reaction ("That's interesting. I grew up in a small town myself."). The interviewer only reacts when it is about to ask a follow-up. When the AI isn't available, it asks the question's prepared follow-ups instead. Follow-ups stop when fewer than 45 seconds remain on the timer.
- **Interviewer voice settings**: pick the voice, volume and speed, and use **Test voice** to check them. Voices installed on your computer sound smoothest. On a Mac you can add higher-quality "Enhanced" or "Premium" voices in System Settings → Accessibility → Spoken Content → System Voice → Manage Voices.
- **Timers you control**: thinking time (default 1 minute) and time per question (default 8 minutes, covering the answer and any follow-ups). You can switch timers on or off at any point, including mid-question.
- **Mock interviews you can pause**: 3–10 questions. Stop whenever you like and continue later from where you left off.
- **Automatic transcripts from your recording**: after each answer, the recording is transcribed by Whisper, an open-source speech-recognition model that runs on your computer (no extra account). It's split into your main answer and each follow-up. The live browser transcript is still shown while you speak and used as a backup.
- **Processing screen with feedback right after every question**: when you finish an answer, a short processing screen saves it, uploads the recording, transcribes it and gets Claude's feedback, then takes you to the feedback by itself. Temporary errors are retried automatically.
- **Upload only when something fails**: if a recording truly can't be transcribed (and there's no live transcript), the processing screen offers to upload an audio or video clip instead. Review pages also have an upload button for older answers.
- **AI feedback** on every answer: an overall score, an **estimated chance that the answer would get a passing rating**, strengths, improvements, rubric scores, missed points and an outline of a stronger answer.
- **Interview results**: after a mock interview, Claude reads all your answers together and estimates how likely you'd be to pass the whole interview, with a score for each question and what to practice next.
- **Offline feedback**: pace, filler words, time used and a key-talking-point checklist. These work without AI.
- **Recording and transcript**: optional audio or video recording, and a live transcript (Chrome/Edge). You can edit the transcript afterwards.
- **Progress**: everything is saved in a local SQLite database. The Progress page shows averages, past mock interviews and every session, filterable by school.

Pass likelihoods are AI estimates for practice. They do not predict any school's decision. School profiles are short summaries, so check each school's website.

## Run locally
Requires Node.js 18+.

```bash
npm install
ant auth login        # or: export ANTHROPIC_API_KEY=sk-ant-...
npm start
# open http://localhost:8000
```

The first transcription downloads the Whisper speech model (about 80 MB) into `data/models`. The server also starts that download in the background when it starts.

Practice, timers, recording, transcription and history work without Claude credentials. Without them, the interviewer falls back to prepared follow-ups and simple reactions. AI feedback, pass estimates and AI-written questions need credentials.

Optional environment variables:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8000` | Server port |
| `FEEDBACK_MODEL` | `claude-opus-5-5` | Claude model used |
| `WHISPER_MODEL` | `Xenova/whisper-base.en` | Speech-to-text model. `Xenova/whisper-tiny.en` is faster and smaller but less accurate; `Xenova/whisper-small.en` is more accurate but slower |
| `FEEDBACK_EFFORT` | `medium` | `low` / `medium` / `high` for feedback and assessments (follow-ups always use `low` to keep pauses short) |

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
| `server.js` | Express server: SQLite storage, recordings, Whisper transcription and all Claude calls |

Each file starts with a comment explaining how it works, and each section and function has a short comment.

## Adding questions or schools
- **General question**: add to `js/questions.js` (see the comment at the top for the fields).
- **School**: add a row to `ROWS` in `js/schools.js`, using tags from `window.FOCUS`.
- **School question template**: add to `GENERAL`, `PUBLIC`, `OSTEO` or `BY_FOCUS` in `js/schoolQuestions.js`.
