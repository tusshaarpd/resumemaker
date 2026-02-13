# Resume ATS Optimizer

A localhost web application powered by the Claude API that optimizes resumes for Applicant Tracking Systems (ATS).

## Features

- Upload resume as PDF, DOCX, TXT, or MD (or paste text directly)
- Paste any job description
- Claude analyzes both and produces:
  - **Optimized Resume** — rewritten with ATS-aligned keywords, STAR-format bullets, and quantified impact
  - **Augmentation Report** — skill gap analysis, optimization strategy, and ATS score breakdown
- Generates targeted skill demonstration projects for missing required skills
- Copy or download results as Markdown

## Quick Start

```bash
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

You will need an [Anthropic API key](https://console.anthropic.com/) — enter it in the UI. It is sent directly to the Anthropic API and is never stored.

## Tech Stack

- **Backend**: Node.js, Express, Anthropic SDK
- **Frontend**: Vanilla HTML/CSS/JS
- **File parsing**: pdf-parse, mammoth
- **AI Model**: Claude Sonnet 4.5
