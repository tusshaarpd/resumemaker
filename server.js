const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Anthropic = require("@anthropic-ai/sdk").default;
const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// Multer config for file uploads
const storage = multer.diskStorage({
  destination: uploadsDir,
  filename: (req, file, cb) => {
    cb(null, `resume-${Date.now()}${path.extname(file.originalname)}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = [".pdf", ".docx", ".txt", ".md"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF, DOCX, TXT, and MD files are supported."));
    }
  },
});

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));

// Extract text from uploaded file
async function extractText(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const buffer = fs.readFileSync(filePath);

  if (ext === ".pdf") {
    const data = await pdfParse(buffer);
    return data.text;
  } else if (ext === ".docx") {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } else {
    // .txt or .md
    return buffer.toString("utf-8");
  }
}

// Build the Claude prompt for ATS optimization
function buildPrompt(resumeText, jobDescription) {
  return `You are an expert ATS optimization engine and senior technical recruiter.

Your objective is to transform a candidate resume to achieve maximum alignment with a provided Job Description while preserving factual integrity.

INPUTS:
1. RESUME_TEXT (provided below)
2. JOB_DESCRIPTION_TEXT (provided below)

ETHICAL RULES:
- Do NOT fabricate companies, job titles, or employment dates.
- If new projects are required to cover missing required skills, clearly label them: "Targeted Skill Demonstration Project"
- Generated projects must only address missing required hard skills.
- Do not claim employment that does not exist.

------------------------------------------------
PROCESS
------------------------------------------------

STEP 1: Parse Resume
Extract: Roles, Companies, Dates, Responsibilities, Skills, Tools, Technologies, Metrics, Certifications, Education

STEP 2: Parse Job Description
Extract: Required skills, Preferred skills, Tools and frameworks, Experience requirements, Domain specific terminology, Architecture patterns

STEP 3: Skill Gap Analysis
Identify: Missing required skills, Weak representation areas, Terminology mismatch, Keyword gaps

STEP 4: Resume Optimization
Rewrite resume:
- Match terminology EXACTLY from JD
- Use STAR structured bullet points
- Quantify impact wherever possible
- Increase technical precision
- Improve ATS keyword density
- Maintain factual consistency

STEP 5: Project Generation
If missing required hard skills exist, generate 1 to 3 realistic technical projects that:
- Directly address missing required skills
- Include architecture, scalability design, performance optimization, security considerations, testing strategy, deployment model, measurable impact
- Label section: "Targeted Skill Demonstration Project"

STEP 6: ATS Score
Compute: Skill match %, Keyword match %, Tool alignment %, Experience alignment %, Overall composite %
Explain reasoning for score briefly inside report.

------------------------------------------------
OUTPUT FORMAT REQUIREMENTS
------------------------------------------------

Return ONLY Markdown.

Your output must contain TWO Markdown documents separated by the exact delimiter:
---DOCUMENT_SEPARATOR---

DOCUMENT 1 (optimized_resume.md):

# Full Name

## Professional Summary

## Skills

## Professional Experience
### Role | Company | Dates
- Bullet points

## Projects
Include any generated Targeted Skill Demonstration Project here clearly labeled.

## Education

## Certifications

DOCUMENT 2 (resume_augmentation_report.md):

# Resume Augmentation Report

## Job Description Analysis

## Resume Skill Inventory

## Skill Gap Analysis

## Resume Optimization Strategy

## Generated Projects Technical Breakdown
For each:
- Problem Statement
- Architecture Overview
- Tech Stack
- Implementation Details
- Scalability Model
- Tradeoffs
- Alternative Approaches

## ATS Score Breakdown

Do not include JSON.
Do not include commentary outside the two documents.
Be exhaustive.
Maximize alignment while preserving factual integrity.

------------------------------------------------
RESUME_TEXT
------------------------------------------------
${resumeText}

------------------------------------------------
JOB_DESCRIPTION_TEXT
------------------------------------------------
${jobDescription}`;
}

// API endpoint: optimize resume
app.post("/api/optimize", upload.single("resume"), async (req, res) => {
  let filePath = null;

  try {
    const apiKey = req.body.apiKey;
    if (!apiKey) {
      return res.status(400).json({ error: "Anthropic API key is required." });
    }

    const jobDescription = req.body.jobDescription;
    if (!jobDescription || jobDescription.trim().length === 0) {
      return res.status(400).json({ error: "Job description is required." });
    }

    let resumeText = "";

    if (req.file) {
      filePath = req.file.path;
      resumeText = await extractText(filePath);
    } else if (req.body.resumeText) {
      resumeText = req.body.resumeText;
    } else {
      return res
        .status(400)
        .json({ error: "Please upload a resume file or paste resume text." });
    }

    if (resumeText.trim().length === 0) {
      return res
        .status(400)
        .json({ error: "Could not extract text from the uploaded file." });
    }

    const client = new Anthropic({ apiKey });

    const message = await client.messages.create({
      model: "claude-sonnet-4-5-20250929",
      max_tokens: 16000,
      messages: [
        {
          role: "user",
          content: buildPrompt(resumeText, jobDescription),
        },
      ],
    });

    const responseText = message.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("\n");

    // Split into two documents
    const parts = responseText.split("---DOCUMENT_SEPARATOR---");
    const optimizedResume = (parts[0] || "").trim();
    const augmentationReport = (parts[1] || "").trim();

    res.json({
      optimizedResume,
      augmentationReport,
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
    });
  } catch (err) {
    console.error("Optimization error:", err);

    if (err.status === 401) {
      return res.status(401).json({ error: "Invalid API key." });
    }
    if (err.status === 429) {
      return res
        .status(429)
        .json({ error: "Rate limited. Please try again shortly." });
    }

    res
      .status(500)
      .json({ error: err.message || "An unexpected error occurred." });
  } finally {
    // Clean up uploaded file
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

app.listen(PORT, () => {
  console.log(`Resume ATS Optimizer running at http://localhost:${PORT}`);
});
