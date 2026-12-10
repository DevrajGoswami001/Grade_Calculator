# KLE Grade Calculator

A static, browser-based calculator for estimating the semester exam marks needed to reach each grade. It uses plain HTML, CSS, and vanilla JavaScript; there are no frameworks, build steps, external libraries, or backend services. Subject data is saved in the browser's local storage.

## Run locally

Open `index.html` directly in a modern browser. No server or installation is required. To check the calculations, open `tests/grading.test.html` and `tests/attendance.test.html` in a browser and review the pass/fail results.

## Deploy to Netlify

Drag the `kle-bba-llb-grade-calculator` folder into the Netlify manual deploy area. The `index.html` file is at the folder root, so no build command or publish directory configuration is needed.

## Deploy to GitHub Pages

Push the contents of this folder to a GitHub repository. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select the branch and root (`/`) folder, and save. GitHub Pages will publish the static site.

## Disclaimer

This tool is an estimate, not an official grade result. Relative-grading cut-offs depend on class results and are only known after the result. Confirm grading rules with your course handout and university notice.
