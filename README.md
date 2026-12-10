# HEARTVERSE

A responsive, browser-based romantic adventure game built with HTML, CSS and vanilla JavaScript.

## Run locally
1. Extract the ZIP.
2. Open the `heartverse` folder in VS Code.
3. Open `index.html` in a browser, or use the VS Code Live Server extension.

## Deploy to Vercel
1. Push the project folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import that repository.
3. Framework preset: **Other**.
4. Build command: leave empty.
5. Output directory: `.` (project root).
6. Deploy.

## Customize before sharing
- Open `app.js`.
- Change `DEFAULT_CREATOR_PIN` from `143`.
- Edit the `defaults` object to personalize the quiz, notes, welcome text, final message, and sample memory cards.
- You can also use **Creator mode** inside the game to customize text and add photos locally.

## Important notes
- This version uses browser LocalStorage. A visitor's progress and uploaded photos stay in that visitor's browser and do not sync between devices.
- Photos uploaded through Creator mode are stored in browser storage, not uploaded to Vercel. For photos everyone should see, place image files in the project and reference them in `defaults.memories`.
- The creator PIN is a casual frontend lock only. It is visible in the JavaScript source and is not secure authentication. Do not store secrets in the frontend.
- Google Fonts are loaded online. If offline font loading is unavailable, system fallbacks are used.
- No account, email, or password is collected.
