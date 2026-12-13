# Armenian MS Office examination platform

Static site, no build step. `assets/js/logic.js` holds validation, selection and scoring; `app.js` holds the UI.

## Run locally
In this folder run `python3 -m http.server 8000`, then open http://localhost:8000. Opening `index.html` directly will not load the JSON.

## Deploy to GitHub Pages
1. Create a repository on GitHub.
2. Upload the **contents** of this folder (including `assets/` and `.nojekyll`) to the `main` branch.
3. Open Settings → Pages → Build and deployment → Deploy from a branch.
4. Choose `main` and `/ (root)`, then Save.
5. After a few minutes the site is at `https://USERNAME.github.io/REPOSITORY/`.

## Question selection
- Never-answered questions are picked first, at random.
- Remaining places are filled at random from questions whose latest answer was correct.
- Questions whose latest answer was wrong are excluded until answered correctly in practice.
- Skipped questions stay "never answered". History updates only on submission.
- Mistakes mode takes questions whose latest answer was wrong, most mistakes first.
- Practice mode picks 35 at random from the whole bank.

## Scoring
`correct / questions in the session × 12`, rounded to 2 decimals (35 questions in a normal exam).

## Limits
Progress lives in this browser's localStorage; use export/import to move it. Because the site is fully static, the answer key in `exam_questions.json` can be read by anyone who opens the file, so it is not suitable for proctored, graded exams.
