
"use strict";

/* ==========================================
   THE LAST PRACTICAL
   Lab 07 — Computer 03
   Interactive recovery system
========================================== */

const files = [
  {
    name: "BACKUP",
    type: "folder",
    icon: "📁",
    description: "Archived student files"
  },
  {
    name: "README.TXT",
    type: "text",
    icon: "📄",
    description: "System readme"
  },
  {
    name: "PRACTICAL_01.DOC",
    type: "document",
    icon: "📄",
    description: "First practical document"
  },
  {
    name: "FINAL_PROJECT.EXE",
    type: "missing",
    icon: "⚠",
    description: "File not found"
  },
  {
    name: "RECYCLE_BIN",
    type: "recycle",
    icon: "🗑",
    description: "Deleted files"
  }
];

const state = {
  recovered: false,
  selectedIndex: 0,
  modalOpen: false,
  recoveryRunning: false,
  secretFound: false
};

const desktop = document.querySelector("#desktop");
const consoleMessage = document.querySelector("#console-message");
const systemStatus = document.querySelector("#system-status");
const clock = document.querySelector("#clock");
const fileRows = [...document.querySelectorAll(".file-row")];

let modal = null;
let previousFocus = null;
let recoveryTimer = null;

/* ---------- SYSTEM CLOCK ---------- */

function updateClock() {
  if (!clock) return;

  const now = new Date();

  clock.textContent = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

updateClock();
setInterval(updateClock, 1000);

/* ---------- SYSTEM MESSAGES ---------- */

function writeConsole(message) {
  if (consoleMessage) {
    consoleMessage.textContent = message;
  }
}

function setSystemStatus(message) {
  if (systemStatus) {
    systemStatus.textContent = message;
  }
}

/* ---------- ACCESSIBLE FILE SELECTION ---------- */

function selectFile(index) {
  if (index < 0 || index >= fileRows.length) return;

  state.selectedIndex = index;

  fileRows.forEach((row, i) => {
    row.setAttribute(
      "aria-selected",
      String(i === index)
    );

    row.style.outline =
      i === index ? "2px solid #245b91" : "none";

    row.style.background =
      i === index ? "#dce9f6" : "";
  });

  fileRows[index].focus();
}

function setupFileSelection() {
  fileRows.forEach((row, index) => {
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    row.setAttribute("aria-selected", "false");

    row.addEventListener("click", () => {
      selectFile(index);
      openFile(index);
    });

    row.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openFile(index);
      }
    });
  });

  if (fileRows.length) {
    selectFile(0);
  }
}

/* ---------- WINDOW CREATION ---------- */

function createModal() {
  if (modal) return;

  modal = document.createElement("section");
  modal.className = "system-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "modal-title");

  Object.assign(modal.style, {
    position: "fixed",
    inset: "0",
    zIndex: "1000",
    display: "none",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    background: "rgba(0,0,0,0.72)"
  });

  modal.innerHTML = `
    <div class="modal-window" style="
      width:min(540px,100%);
      max-height:85vh;
      overflow:auto;
      background:#d4d0c8;
      color:#25251f;
      border:2px solid #8b8982;
      box-shadow:0 18px 60px #000b;
      font-family:Arial,sans-serif;
    ">
      <div class="modal-title" style="
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:12px;
        padding:12px 14px;
        color:white;
        background:linear-gradient(90deg,#153e70,#3979b7);
        font-size:13px;
        font-weight:bold;
      ">
        <span id="modal-title">SYSTEM WINDOW</span>
        <button id="modal-close" type="button"
          aria-label="Close window"
          style="
            border:1px solid white;
            background:#b94b42;
            color:white;
            width:28px;
            height:24px;
            cursor:pointer;
            font-weight:bold;
          ">×</button>
      </div>

      <div id="modal-content" style="
        padding:22px;
        line-height:1.65;
        font-size:14px;
      "></div>

      <div style="
        display:flex;
        justify-content:flex-end;
        gap:10px;
        padding:12px 18px;
        background:#e1dfd8;
        border-top:1px solid #aaa79e;
      ">
        <button id="modal-back" type="button" style="
          display:none;
          padding:9px 16px;
          border:1px solid #777;
          background:#eee;
          cursor:pointer;
        ">Back</button>
        <button id="modal-action" type="button" style="
          padding:9px 16px;
          border:1px solid #173c63;
          background:#245b91;
          color:white;
          cursor:pointer;
        ">OK</button>
      </div>
    </div>
  `;

  desktop.appendChild(modal);

  modal.querySelector("#modal-close")
    .addEventListener("click", closeModal);

  modal.querySelector("#modal-action")
    .addEventListener("click", closeModal);

  modal.querySelector("#modal-back")
    .addEventListener("click", showMainDirectory);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
}

function showModal(title, content, actionText = "OK", action = closeModal) {
  createModal();

  previousFocus = document.activeElement;
  state.modalOpen = true;

  modal.querySelector("#modal-title").textContent = title;
  modal.querySelector("#modal-content").innerHTML = content;

  const actionButton = modal.querySelector("#modal-action");
  actionButton.textContent = actionText;
  actionButton.onclick = action;

  modal.querySelector("#modal-back").style.display = "none";

  modal.style.display = "flex";

  requestAnimationFrame(() => {
    actionButton.focus();
  });
}

function closeModal() {
  if (!modal || !state.modalOpen) return;

  if (state.recoveryRunning) return;

  modal.style.display = "none";
  state.modalOpen = false;

  if (previousFocus && previousFocus.isConnected) {
    previousFocus.focus();
  }
}

/* ---------- FILE CONTENT ---------- */

function openFile(index) {
  const file = files[index];

  if (!file) return;

  switch (file.type) {
    case "folder":
      openBackup();
      break;

    case "text":
      openReadme();
      break;

    case "document":
      openPractical();
      break;

    case "missing":
      openMissingFile();
      break;

    case "recycle":
      openRecycleBin();
      break;
  }
}

function openReadme() {
  writeConsole("README.TXT opened.");

  showModal(
    "README.TXT — NOTEPAD",
    `
      <h3 style="margin-top:0">LAB 07 — STUDENT ARCHIVE</h3>
      <p>Computer: 03</p>
      <p>Archive status: Incomplete</p>
      <p>Last known operator: Student 07</p>
      <hr>
      <p>
        If the final practical is missing, check the backup
        directory before attempting to shut down the system.
      </p>
      <p>
        The backup was created before the final lab session.
      </p>
      <p style="color:#777">End of file.</p>
    `
  );
}

function openPractical() {
  writeConsole("PRACTICAL_01.DOC opened.");

  showModal(
    "PRACTICAL_01.DOC — DOCUMENT VIEWER",
    `
      <h3 style="margin-top:0">COMPUTER SCIENCE PRACTICAL</h3>
      <p><b>Student:</b> Student 07</p>
      <p><b>Lab:</b> 07</p>
      <p><b>Exercise:</b> Final year practical</p>
      <hr>
      <p>
        The project was almost complete. Only the final
        executable and documentation remained.
      </p>
      <p>
        I made a backup because the lab computer was
        shutting down unexpectedly.
      </p>
      <p style="color:#777">Document recovered from local storage.</p>
    `
  );
}

function openMissingFile() {
  if (state.recovered) {
    showFinalMessage();
    return;
  }

  writeConsole("ERROR: FINAL_PROJECT.EXE could not be located.");

  showModal(
    "FILE NOT FOUND",
    `
      <div style="text-align:center">
        <div style="font-size:42px;color:#a33b2f">⚠</div>
        <h3 style="color:#a33b2f">404 — FILE MISSING</h3>
        <p>
          FINAL_PROJECT.EXE cannot be located in the current
          directory.
        </p>
        <p>
          A backup directory may contain a recoverable copy.
        </p>
      </div>
    `
  );
}

/* ---------- BACKUP DIRECTORY ---------- */

function openBackup() {
  writeConsole("BACKUP directory opened.");

  showModal(
    "C:\\STUDENTS\\BACKUP",
    `
      <p><b>BACKUP DIRECTORY</b></p>
      <p>Archive date: 14 March 2004</p>
      <hr>
      <div style="
        padding:12px;
        background:#fff;
        border:1px solid #aaa;
        margin:12px 0;
      ">
        <p>📄 FINAL_PROJECT.BAK</p>
        <small>Backup copy detected — 2.4 MB</small>
      </div>
      <p>
        A backup copy of the missing project has been found.
      </p>
      <p>
        Would you like to restore it to the original directory?
      </p>
    `,
    "RECOVER FILE",
    startRecovery
  );

  const back = modal.querySelector("#modal-back");
  back.style.display = "inline-block";
  back.onclick = showMainDirectory;
}

/* ---------- RECOVERY PROCESS ---------- */

function startRecovery() {
  if (state.recovered || state.recoveryRunning) return;

  state.recoveryRunning = true;

  const content = modal.querySelector("#modal-content");
  const action = modal.querySelector("#modal-action");
  const back = modal.querySelector("#modal-back");

  action.disabled = true;
  action.style.opacity = "0.5";
  action.textContent = "RECOVERING...";

  back.style.display = "none";

  content.innerHTML = `
    <h3>RESTORING FINAL_PROJECT.EXE</h3>
    <p id="recovery-status">Checking backup integrity...</p>

    <div style="
      height:20px;
      margin:18px 0;
      padding:3px;
      background:#25251f;
      border:1px solid #555;
    ">
      <div id="recovery-progress" style="
        width:0%;
        height:100%;
        background:#4c9b45;
      "></div>
    </div>

    <p id="recovery-percent">0%</p>
    <p style="color:#777;font-size:12px">
      Please do not close this window.
    </p>
  `;

  writeConsole("Recovery process started...");
  setSystemStatus("RESTORING FILE");

  const status = content.querySelector("#recovery-status");
  const progress = content.querySelector("#recovery-progress");
  const percent = content.querySelector("#recovery-percent");

  const stages = [
    [15, "Checking backup integrity..."],
    [35, "Reading archived data..."],
    [55, "Reconstructing missing file..."],
    [75, "Verifying file structure..."],
    [90, "Restoring original directory..."],
    [100, "Recovery completed successfully."]
  ];

  let stage = 0;
  let value = 0;

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  recoveryTimer = setInterval(() => {
    value += reducedMotion ? 10 : 2;

    const current = stages[stage];

    if (value >= current[0]) {
      value = current[0];
      status.textContent = current[1];
      stage++;
    }

    progress.style.width = `${value}%`;
    percent.textContent = `${value}%`;

    if (value >= 100) {
      clearInterval(recoveryTimer);
      recoveryTimer = null;

      state.recovered = true;
      state.recoveryRunning = false;

      finishRecovery();
    }
  }, reducedMotion ? 60 : 90);
}

function finishRecovery() {
  setSystemStatus("FILE RESTORED");
  writeConsole("SUCCESS: FINAL_PROJECT.EXE recovered.");

  const missingRow = fileRows[3];

  if (missingRow) {
    missingRow.classList.remove("missing");
    missingRow.innerHTML = "<span>📄</span> FINAL_PROJECT.EXE";
    missingRow.style.color = "#26713b";
    missingRow.setAttribute("aria-label", "FINAL_PROJECT.EXE — recovered");
  }

  showModal(
    "RECOVERY COMPLETE",
    `
      <div style="text-align:center">
        <div style="font-size:42px;color:#39752e">✓</div>
        <h3 style="color:#39752e">FILE SUCCESSFULLY RESTORED</h3>
        <p>FINAL_PROJECT.EXE</p>
        <p>2.4 MB — Integrity verified</p>
        <p>The original directory has been restored.</p>
      </div>
    `,
    "OPEN RECOVERED FILE",
    showFinalMessage
  );
}

/* ---------- RECYCLE BIN SECRET ---------- */

function openRecycleBin() {
  writeConsole("Recycle Bin opened.");

  showModal(
    "RECYCLE BIN",
    `
      <p><b>DELETED ITEMS</b></p>
      <hr>
      <p>📄 old_timetable.doc</p>
      <p>📄 lab_rules.txt</p>
      <p>📄 dont_open.txt</p>
      <hr>
      <p style="font-size:12px;color:#777">
        3 objects found.
      </p>
    `,
    "OPEN SELECTED FILE",
    openSecret
  );

  const content = modal.querySelector("#modal-content");

  content.querySelectorAll("p").forEach((item) => {
    if (item.textContent.includes("dont_open.txt")) {
      item.style.cursor = "pointer";
      item.style.color = "#a33b2f";
      item.title = "Select this file";
      item.addEventListener("click", () => {
        content.querySelectorAll("p").forEach((p) => {
          p.style.background = "";
        });

        item.style.background = "#dce9f6";
        item.dataset.selected = "true";
      });
    }
  });

  modal.querySelector("#modal-action").onclick = () => {
    const selected = content.querySelector(
      '[data-selected="true"]'
    );

    if (selected) {
      openSecret();
    } else {
      writeConsole("Select a file to open.");
    }
  };
}

function openSecret() {
  state.secretFound = true;

  writeConsole("Hidden file discovered: dont_open.txt");

  showModal(
    "dont_open.txt — NOTEPAD",
    `
      <p><b>Last modified: 14 March 2004</b></p>
      <hr>
      <p>
        I knew someone might eventually find this computer.
      </p>
      <p>
        I deleted this file because I didn't want anyone
        reading it.
      </p>
      <p>
        The project was never the important part.
      </p>
      <p>
        Check the backup. I left the real message there.
      </p>
      <p style="text-align:right;color:#777">
        — Student 07
      </p>
    `
  );
}

/* ---------- FINAL MESSAGE ---------- */

function showFinalMessage() {
  if (!state.recovered) {
    writeConsole("Recovery required before opening the final message.");
    return;
  }

  writeConsole("FINAL MESSAGE FOUND.");

  setSystemStatus("SESSION COMPLETE");

  showModal(
    "FINAL_MESSAGE.TXT",
    `
      <p><b>LAB 07 — PRIVATE NOTE</b></p>
      <hr>
      <p>
        If you are reading this, you found the backup.
      </p>
      <p>
        I thought I had saved everything before the last day.
      </p>
      <p>
        There is one thing I forgot to delete.
      </p>
      <p>
        This computer was never supposed to be used again.
      </p>
      <br>
      <p style="text-align:right">
        — Student 07
      </p>
      <hr>
      <p style="font-size:11px;color:#777">
        END OF ARCHIVE
      </p>
    `,
    "RETURN TO DESKTOP",
    closeModal
  );
}

/* ---------- DIRECTORY NAVIGATION ---------- */

function showMainDirectory() {
  closeModal();
  writeConsole("Returned to C:\\STUDENTS\\");
}

/* ---------- KEYBOARD CONTROLS ---------- */

document.addEventListener("keydown", (event) => {
  if (state.modalOpen) {
    if (event.key === "Escape" && !state.recoveryRunning) {
      closeModal();
    }

    if (event.key === "Tab" && modal) {
      const focusable = [
        ...modal.querySelectorAll(
          'button:not([disabled]), [tabindex="0"]'
        )
      ].filter((element) => element.offsetParent !== null);

      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    return;
  }

  if (event.target.closest("button, input, textarea, select")) {
    return;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowRight") {
    event.preventDefault();
    selectFile(
      (state.selectedIndex + 1) % fileRows.length
    );
  }

  if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
    event.preventDefault();
    selectFile(
      (state.selectedIndex - 1 + fileRows.length) %
      fileRows.length
    );
  }

  if (event.key === "Enter" && fileRows.length) {
    openFile(state.selectedIndex);
  }
});

/* ---------- INITIALIZE ---------- */

setupFileSelection();
createModal();

writeConsole("System ready. Select a file to begin.");
setSystemStatus("SESSION RECOVERED");

console.log("THE LAST PRACTICAL — Lab 07 initialized.");
