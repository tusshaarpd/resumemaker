(() => {
  // Elements
  const form = document.getElementById("optimizeForm");
  const apiKeyInput = document.getElementById("apiKey");
  const toggleKeyBtn = document.getElementById("toggleKey");
  const resumeFileInput = document.getElementById("resumeFile");
  const resumeTextInput = document.getElementById("resumeText");
  const jobDescInput = document.getElementById("jobDescription");
  const dropzone = document.getElementById("dropzone");
  const fileInfo = document.getElementById("fileInfo");
  const fileName = document.getElementById("fileName");
  const removeFileBtn = document.getElementById("removeFile");
  const submitBtn = document.getElementById("submitBtn");
  const btnText = document.getElementById("btnText");
  const btnSpinner = document.getElementById("btnSpinner");
  const progressEl = document.getElementById("progress");
  const progressFill = document.getElementById("progressFill");
  const progressText = document.getElementById("progressText");
  const resultsEl = document.getElementById("results");
  const resumeOutput = document.getElementById("resumeOutput");
  const reportOutput = document.getElementById("reportOutput");
  const usageInfo = document.getElementById("usageInfo");
  const errorEl = document.getElementById("error");
  const errorText = document.getElementById("errorText");

  // Raw markdown storage for copy/download
  let rawResumeMd = "";
  let rawReportMd = "";

  // Toggle API key visibility
  toggleKeyBtn.addEventListener("click", () => {
    const isPassword = apiKeyInput.type === "password";
    apiKeyInput.type = isPassword ? "text" : "password";
  });

  // Input tabs (Upload / Paste)
  document.querySelectorAll(".tab-bar .tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab-bar .tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");
    });
  });

  // Dropzone
  dropzone.addEventListener("click", () => resumeFileInput.click());

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dragover");
  });

  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer.files.length > 0) {
      resumeFileInput.files = e.dataTransfer.files;
      showFile(e.dataTransfer.files[0]);
    }
  });

  resumeFileInput.addEventListener("change", () => {
    if (resumeFileInput.files.length > 0) {
      showFile(resumeFileInput.files[0]);
    }
  });

  function showFile(file) {
    fileName.textContent = file.name;
    fileInfo.classList.remove("hidden");
    dropzone.classList.add("hidden");
  }

  removeFileBtn.addEventListener("click", () => {
    resumeFileInput.value = "";
    fileInfo.classList.add("hidden");
    dropzone.classList.remove("hidden");
  });

  // Result tabs
  document.querySelectorAll(".results-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".results-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".result-content").forEach((c) => c.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById(`result-${tab.dataset.result}`).classList.add("active");
    });
  });

  // Copy / Download
  document.getElementById("copyResume").addEventListener("click", () => {
    navigator.clipboard.writeText(rawResumeMd).then(() => showCopyFeedback("copyResume"));
  });

  document.getElementById("copyReport").addEventListener("click", () => {
    navigator.clipboard.writeText(rawReportMd).then(() => showCopyFeedback("copyReport"));
  });

  document.getElementById("downloadResume").addEventListener("click", () => {
    download("optimized_resume.md", rawResumeMd);
  });

  document.getElementById("downloadReport").addEventListener("click", () => {
    download("resume_augmentation_report.md", rawReportMd);
  });

  function showCopyFeedback(btnId) {
    const btn = document.getElementById(btnId);
    const orig = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => (btn.textContent = orig), 1500);
  }

  function download(filename, content) {
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Progress simulation
  let progressInterval = null;

  function startProgress() {
    progressEl.classList.remove("hidden");
    let pct = 0;
    const messages = [
      "Analyzing resume and job description...",
      "Extracting skills and requirements...",
      "Performing skill gap analysis...",
      "Optimizing resume content...",
      "Generating targeted projects...",
      "Computing ATS score...",
      "Finalizing results...",
    ];
    let msgIdx = 0;

    progressInterval = setInterval(() => {
      pct = Math.min(pct + Math.random() * 8, 92);
      progressFill.style.width = pct + "%";
      if (pct > (msgIdx + 1) * (90 / messages.length) && msgIdx < messages.length - 1) {
        msgIdx++;
        progressText.textContent = messages[msgIdx];
      }
    }, 800);
  }

  function stopProgress(success) {
    clearInterval(progressInterval);
    progressFill.style.width = success ? "100%" : "0%";
    if (success) {
      progressText.textContent = "Done!";
      setTimeout(() => progressEl.classList.add("hidden"), 1000);
    } else {
      progressEl.classList.add("hidden");
    }
  }

  // Form submit
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    // Reset
    errorEl.classList.add("hidden");
    resultsEl.classList.add("hidden");

    const apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
      showError("Please enter your Anthropic API key.");
      return;
    }

    const jd = jobDescInput.value.trim();
    if (!jd) {
      showError("Please paste the job description.");
      return;
    }

    const uploadTab = document.querySelector('.tab[data-tab="upload"]').classList.contains("active");
    const hasFile = uploadTab && resumeFileInput.files.length > 0;
    const hasText = !uploadTab && resumeTextInput.value.trim().length > 0;

    if (!hasFile && !hasText) {
      showError("Please upload a resume file or paste resume text.");
      return;
    }

    // Disable form
    submitBtn.disabled = true;
    btnText.textContent = "Optimizing...";
    btnSpinner.classList.remove("hidden");
    startProgress();

    try {
      const formData = new FormData();
      formData.append("apiKey", apiKey);
      formData.append("jobDescription", jd);

      if (hasFile) {
        formData.append("resume", resumeFileInput.files[0]);
      } else {
        formData.append("resumeText", resumeTextInput.value);
      }

      const res = await fetch("/api/optimize", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || `Server error (${res.status})`);
      }

      rawResumeMd = data.optimizedResume;
      rawReportMd = data.augmentationReport;

      resumeOutput.innerHTML = marked.parse(rawResumeMd);
      reportOutput.innerHTML = marked.parse(rawReportMd);

      usageInfo.textContent = `Tokens used: ${data.usage.inputTokens.toLocaleString()} input, ${data.usage.outputTokens.toLocaleString()} output`;

      stopProgress(true);
      resultsEl.classList.remove("hidden");

      // Switch to resume tab
      document.querySelectorAll(".results-tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".result-content").forEach((c) => c.classList.remove("active"));
      document.querySelector('.results-tab[data-result="resume"]').classList.add("active");
      document.getElementById("result-resume").classList.add("active");

      resultsEl.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      stopProgress(false);
      showError(err.message);
    } finally {
      submitBtn.disabled = false;
      btnText.textContent = "Optimize Resume";
      btnSpinner.classList.add("hidden");
    }
  });

  function showError(msg) {
    errorText.textContent = msg;
    errorEl.classList.remove("hidden");
    errorEl.scrollIntoView({ behavior: "smooth", block: "center" });
  }
})();
