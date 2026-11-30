
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  const elements = {
    desktop: $("#desktop"),
    systemStatus: $("#system-status"),
    clock: $("#clock"),
    fileList: $("#file-list"),
    fileDetails: $("#file-details"),
    currentPath: $("#current-path"),
    objectCount: $("#object-count"),
    inspectButton: $("#inspect-button"),
    recoveryLog: $("#recovery-log"),
    modal: $("#system-modal"),
    modalTitle: $("#modal-title"),
    modalContent: $("#modal-content"),
    modalClose: $("#modal-close"),
    modalBack: $("#modal-back"),
    modalAction: $("#modal-action"),
    announcements: $("#announcements"),
    diskIndicator: $("#disk-indicator")
  };

  const state = {
    recovered: false,
    selectedIndex: 0,
    currentDirectory: "root",
    modalOpen: false,
    recoveryRunning: false,
    secretFound: false,
    finalMessageSeen: false,
    previousFocus: null,
    modalAction: null,
    modalBackAction: null,
    recoveryTimer: null,
    recoveryProgress: 0
  };

  const rootFiles = [
    {
      id: "backup",
      name: "BACKUP",
      type: "FOLDER",
      icon: "▰",
      status: "AVAILABLE",
      description: "A surviving backup directory."
    },
    {
      id: "readme",
      name: "README.TXT",
      type: "TEXT",
      icon: "▤",
      status: "AVAILABLE",
      description: "A short note left by the previous user."
    },
    {
      id: "practical",
      name: "PRACTICAL_01.DOC",
      type: "DOCUMENT",
      icon: "▧",
      status: "AVAILABLE",
      description: "An earlier practical assignment."
    },
    {
      id: "missing",
      name: "FINAL_PROJECT.EXE",
      type: "EXECUTABLE",
      icon: "▣",
      status: "NOT FOUND",
      description: "The missing final practical project."
    },
    {
      id: "recycle",
      name: "RECYCLE_BIN",
      type: "FOLDER",
      icon: "▱",
      status: "AVAILABLE",
      description: "Deleted files from this computer."
    }
  ];

  const backupFiles = [
    {
      id: "backup-copy",
      name: "FINAL_PROJECT.BAK",
      type: "BACKUP",
      icon: "▣",
      status: "AVAILABLE",
      description: "A backup copy of the missing project."
    },
    {
      id: "backup-info",
      name: "RESTORE_INFO.TXT",
      type: "TEXT",
      icon: "▤",
      status: "AVAILABLE",
      description: "Instructions left with the backup."
    }
  ];

  let currentFiles = rootFiles;

  /* --------------------------------------------------
     SYSTEM CLOCK
  -------------------------------------------------- */

  function updateClock() {
    if (!elements.clock) return;

    const now = new Date();

    elements.clock.textContent = now.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    });
  }

  updateClock();
  setInterval(updateClock, 1000);

  /* --------------------------------------------------
     SYSTEM STATUS AND ACTIVITY
  -------------------------------------------------- */

  function setSystemStatus(message) {
    elements.systemStatus.textContent = message;
  }

  function setDiskActivity(active) {
    if (!elements.diskIndicator) return;

    elements.diskIndicator.classList.toggle("disk-working", active);
  }

  function announce(message) {
    elements.announcements.textContent = "";

    requestAnimationFrame(() => {
      elements.announcements.textContent = message;
    });
  }

  /* --------------------------------------------------
     RECOVERY LOG
  -------------------------------------------------- */

  function getTimestamp() {
    return new Date().toLocaleTimeString("en-GB", {
      hour12: false
    });
  }

  function writeLog(type, message) {
    const line = document.createElement("p");
    const time = document.createElement("time");
    const status = document.createElement("span");
    const text = document.createTextNode(" " + message);

    time.textContent = getTimestamp();

    const classes = {
      ok: "log-ok",
      error: "log-error",
      warning: "log-warning"
    };

    const labels = {
      ok: "[ OK ]",
      error: "[ ERR ]",
      warning: "[ ... ]"
    };

    status.className = classes[type] || "log-warning";
    status.textContent = labels[type] || "[ ... ]";

    line.append(time, document.createTextNode(" "), status, text);

    elements.recoveryLog.appendChild(line);
    elements.recoveryLog.scrollTop = elements.recoveryLog.scrollHeight;
  }

  /* --------------------------------------------------
     DIRECTORY DATA
  -------------------------------------------------- */

  function getCurrentFiles() {
    return state.currentDirectory === "backup"
      ? backupFiles
      : rootFiles;
  }

  function updateObjectCount() {
    elements.objectCount.textContent =
      `${currentFiles.length.toString().padStart(2, "0")} OBJECTS`;
  }

  function updateDirectoryPath() {
    elements.currentPath.textContent =
      state.currentDirectory === "backup"
        ? "C:\\STUDENTS\\LAB07\\BACKUP\\"
        : "C:\\STUDENTS\\LAB07\\";
  }

  function createFileRow(file, index) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "file-row";
    button.dataset.index = String(index);
    button.dataset.file = file.id;
    button.setAttribute("aria-label", `${file.name}, ${file.type}, ${file.status}`);

    const name = document.createElement("span");
    name.className = "file-name";

    const icon = document.createElement("span");
    icon.className = "file-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = file.icon;

    const filename = document.createElement("span");
    filename.textContent = file.name;

    name.append(icon, filename);

    const type = document.createElement("span");
    type.className = "file-type";
    type.textContent = file.type;

    const status = document.createElement("span");
    status.className = "file-status";
    status.textContent =
      file.id === "missing" && state.recovered
        ? "RESTORED"
        : file.status;

    if (file.id === "missing" && !state.recovered) {
      status.classList.add("missing");
    }

    button.append(name, type, status);

    button.addEventListener("click", () => {
      selectFile(index);
    });

    button.addEventListener("dblclick", () => {
      selectFile(index);
      inspectSelectedFile();
    });

    return button;
  }

  function renderDirectory() {
    currentFiles = getCurrentFiles();

    elements.fileList.replaceChildren();

    currentFiles.forEach((file, index) => {
      elements.fileList.appendChild(createFileRow(file, index));
    });

    updateObjectCount();
    updateDirectoryPath();

    if (currentFiles.length > 0) {
      state.selectedIndex = Math.min(
        state.selectedIndex,
        currentFiles.length - 1
      );
    } else {
      state.selectedIndex = 0;
    }

    updateSelection();
  }

  /* --------------------------------------------------
     FILE SELECTION
  -------------------------------------------------- */

  function selectFile(index) {
    if (index < 0 || index >= currentFiles.length) return;

    state.selectedIndex = index;
    updateSelection();
  }

  function updateSelection() {
    const rows = [...elements.fileList.querySelectorAll(".file-row")];

    rows.forEach((row, index) => {
      const selected = index === state.selectedIndex;

      row.classList.toggle("selected", selected);
      row.setAttribute("aria-pressed", String(selected));
    });

    const file = currentFiles[state.selectedIndex];

    if (!file) {
      elements.fileDetails.innerHTML =
        '<p class="detail-placeholder">No object selected.</p>';
      return;
    }

    showFileDetails(file);
  }

  function showFileDetails(file) {
    const status =
      file.id === "missing" && state.recovered
        ? "RESTORED"
        : file.status;

    elements.fileDetails.replaceChildren();

    const name = document.createElement("p");
    const nameLabel = document.createElement("strong");
    nameLabel.textContent = "NAME: ";
    name.append(nameLabel, document.createTextNode(file.name));

    const type = document.createElement("p");
    const typeLabel = document.createElement("strong");
    typeLabel.textContent = "TYPE: ";
    type.append(typeLabel, document.createTextNode(file.type));

    const statusLine = document.createElement("p");
    const statusLabel = document.createElement("strong");
    statusLabel.textContent = "STATUS: ";
    statusLine.append(statusLabel, document.createTextNode(status));

    const description = document.createElement("p");
    description.textContent = file.description;

    elements.fileDetails.append(name, type, statusLine, description);
  }

  /* --------------------------------------------------
     MODAL SYSTEM
  -------------------------------------------------- */

  function openModal(title, content, actionLabel = "CLOSE", action = null, options = {}) {
    if (state.recoveryRunning) return;

    state.previousFocus = document.activeElement;
    state.modalOpen = true;

    elements.modalTitle.textContent = title;
    elements.modalContent.innerHTML = content;

    elements.modalAction.textContent = actionLabel;
    elements.modalBack.hidden = !options.backLabel;

    elements.modalBack.textContent = options.backLabel || "BACK";

    state.modalAction = action;
    state.modalBackAction = options.backAction || null;

    elements.modal.hidden = false;
    document.body.style.overflow = "hidden";

    elements.modalClose.focus();
  }

  function closeModal(force = false) {
    if (!state.modalOpen) return;
    if (state.recoveryRunning && !force) return;

    state.modalOpen = false;
    elements.modal.hidden = true;
    document.body.style.overflow = "";

    state.modalAction = null;
    state.modalBackAction = null;

    if (
      state.previousFocus &&
      typeof state.previousFocus.focus === "function" &&
      document.contains(state.previousFocus)
    ) {
      state.previousFocus.focus();
    } else {
      elements.inspectButton.focus();
    }
  }

  function showModalContent(title, content, actionLabel = "CLOSE", action = null) {
    elements.modalTitle.textContent = title;
    elements.modalContent.innerHTML = content;
    elements.modalAction.textContent = actionLabel;
    elements.modalBack.hidden = true;

    state.modalAction = action;
    state.modalBackAction = null;
  }

  elements.modalClose.addEventListener("click", () => closeModal());

  elements.modalAction.addEventListener("click", () => {
    if (typeof state.modalAction === "function") {
      state.modalAction();
    } else {
      closeModal();
    }
  });

  elements.modalBack.addEventListener("click", () => {
    if (typeof state.modalBackAction === "function") {
      state.modalBackAction();
    }
  });

  elements.modal.addEventListener("click", (event) => {
    if (event.target === elements.modal) {
      closeModal();
    }
  });

  /* --------------------------------------------------
     FILE VIEWERS
  -------------------------------------------------- */

  function openReadme() {
    openModal(
      "README.TXT",
      `
        <p><strong>EDU-NET / STUDENT ARCHIVE</strong></p>
        <p>Welcome to Lab 07.</p>
        <p>This computer belonged to a student who used it for the final practical assignment.</p>
        <p>The main project file appears to be missing. Some of the original data may still be available in the backup directory.</p>
        <pre>C:\\STUDENTS\\LAB07\\
  BACKUP\\
  README.TXT
  PRACTICAL_01.DOC
  FINAL_PROJECT.EXE</pre>
        <p>If the final project is important, check the backup before leaving.</p>
        <p><span class="log-ok">SYSTEM NOTE:</span> The archive has not been modified since 14 March 2004.</p>
      `,
      "OPEN BACKUP",
      () => {
        closeModal();
        openBackup();
      }
    );
  }

  function openPractical() {
    openModal(
      "PRACTICAL_01.DOC",
      `
        <p><strong>COMPUTER SCIENCE — PRACTICAL RECORD</strong></p>
        <p>Student ID: 07</p>
        <p>Laboratory: 07</p>
        <p>Date: 12 March 2004</p>
        <hr>
        <p><strong>Experiment 01:</strong> Introduction to computer programming.</p>
        <p><strong>Experiment 02:</strong> Basic file handling and directory management.</p>
        <p><strong>Experiment 03:</strong> Creating and saving an executable project.</p>
        <hr>
        <p>Teacher's remark: Good work. Remember to keep a second copy of your final submission.</p>
        <p><span class="log-warning">Handwritten note:</span> I made a backup. Just in case.</p>
      `
    );
  }

  function openMissingFile() {
    if (state.recovered) {
      showFinalMessage();
      return;
    }

    openModal(
      "FILE NOT FOUND",
      `
        <p class="log-error"><strong>ERROR 404 — OBJECT MISSING</strong></p>
        <p>The requested file could not be opened.</p>
        <pre>FINAL_PROJECT.EXE

STATUS: NOT FOUND
LOCATION: C:\\STUDENTS\\LAB07\\</pre>
        <p>The computer has detected a possible backup copy.</p>
        <p>Would you like to inspect the backup directory?</p>
      `,
      "SEARCH BACKUP",
      () => {
        closeModal();
        openBackup();
      }
    );
  }

  /* --------------------------------------------------
     BACKUP DIRECTORY
  -------------------------------------------------- */

  function openBackup() {
    state.currentDirectory = "backup";
    state.selectedIndex = 0;

    renderDirectory();

    writeLog("ok", "Backup directory opened.");
    setSystemStatus("BACKUP DIRECTORY OPEN");

    announce("Backup directory opened.");

    document.querySelector("#recovery").scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  }

  function returnToRoot() {
    state.currentDirectory = "root";
    state.selectedIndex = 0;

    renderDirectory();

    setSystemStatus(
      state.recovered ? "PROJECT RESTORED" : "SESSION RECOVERED"
    );

    announce("Returned to root directory.");
  }

  function openBackupCopy() {
    if (state.recovered) {
      openModal(
        "BACKUP VERIFIED",
        `
          <p><span class="log-ok"><strong>BACKUP INTEGRITY CHECK PASSED</strong></span></p>
          <p>The project has already been restored successfully.</p>
          <p>The backup copy remains available in the archive.</p>
        `
      );
      return;
    }

    openModal(
      "FINAL_PROJECT.BAK",
      `
        <p><strong>BACKUP FILE DETECTED</strong></p>
        <pre>FILE: FINAL_PROJECT.BAK
SIZE: 2.4 MB
CREATED: 14 MAR 2004
INTEGRITY: UNKNOWN</pre>
        <p>This appears to be a backup of the missing final practical project.</p>
        <p>The computer can attempt to restore the original file from this copy.</p>
      `,
      "RESTORE PROJECT",
      startRecovery,
      {
        backLabel: "CANCEL",
        backAction: () => closeModal()
      }
    );
  }

  function openBackupInfo() {
    openModal(
      "RESTORE_INFO.TXT",
      `
        <p><strong>BACKUP INSTRUCTIONS</strong></p>
        <p>To restore the final practical:</p>
        <p>1. Locate FINAL_PROJECT.BAK.</p>
        <p>2. Verify the backup file.</p>
        <p>3. Restore the original project.</p>
        <hr>
        <p>There should be enough data left to recover the final submission.</p>
        <p class="log-warning">Last saved: 14 March 2004.</p>
      `
    );
  }

  /* --------------------------------------------------
     RECYCLE BIN AND HIDDEN NOTE
  -------------------------------------------------- */

  function openRecycleBin() {
    openModal(
      "RECYCLE_BIN",
      `
        <p><strong>DELETED ITEMS / 14 MAR 2004</strong></p>
        <div class="deleted-file-list">
          <p>▤ old_homework.doc</p>
          <p>▤ untitled_project.tmp</p>
          <p>▤ desktop.ini</p>
          <button class="action-button" type="button" data-secret>
            ▤ dont_open.txt
          </button>
        </div>
        <p class="micro-label">4 ITEMS FOUND / 1 UNUSUAL ENTRY</p>
      `,
      "CLOSE"
    );
  }

  function openSecretNote() {
    if (!state.secretFound) {
      state.secretFound = true;
      writeLog("warning", "Unusual deleted file discovered.");
      announce("Hidden note discovered.");
    }

    showModalContent(
      "DONT_OPEN.TXT",
      `
        <p class="log-warning"><strong>RECOVERED DELETED MESSAGE</strong></p>
        <pre>14 / 03 / 2004

If someone finds this computer...

I know the practical is still here.
I saved a backup.

But there is something else.

I thought I had deleted it before
the last day.

Please don't tell anyone.

— Student 07</pre>
        <p class="log-ok">SECRET FOUND / RECYCLE BIN ENTRY RECOVERED</p>
      `,
      "RETURN TO BIN",
      () => openRecycleBin()
    );
  }

  elements.modalContent.addEventListener("click", (event) => {
    const secretButton = event.target.closest("[data-secret]");

    if (secretButton) {
      openSecretNote();
    }
  });

  /* --------------------------------------------------
     RECOVERY SEQUENCE
  -------------------------------------------------- */

  function startRecovery() {
    if (state.recovered || state.recoveryRunning) return;

    state.recoveryRunning = true;
    state.recoveryProgress = 0;

    setSystemStatus("RESTORING PROJECT");
    setDiskActivity(true);

    writeLog("warning", "Recovery process initiated.");
    announce("Project recovery started.");

    elements.modalBack.hidden = true;
    elements.modalClose.disabled = true;
    elements.modalAction.disabled = true;

    showModalContent(
      "RESTORING PROJECT",
      `
        <p><strong>PLEASE WAIT — DO NOT POWER OFF</strong></p>
        <p>Verifying backup integrity...</p>
        <div class="recovery-progress-track" style="height:12px;border:1px solid rgba(255,207,123,.4);margin:20px 0;background:#10110e;">
          <div id="recovery-progress-bar" style="height:100%;width:0%;background:#9dff7a;transition:width .15s;"></div>
        </div>
        <p id="recovery-progress-text">0% COMPLETE</p>
        <pre id="recovery-progress-log">> Initialising recovery utility...</pre>
      `,
      "RECOVERING..."
    );

    const progressMessages = [
      "Checking backup integrity...",
      "Reading archived project data...",
      "Rebuilding directory structure...",
      "Restoring FINAL_PROJECT.EXE...",
      "Verifying recovered file..."
    ];

    let messageIndex = 0;

    state.recoveryTimer = setInterval(() => {
      state.recoveryProgress += 5;

      const bar = $("#recovery-progress-bar");
      const text = $("#recovery-progress-text");
      const log = $("#recovery-progress-log");

      if (bar) {
        bar.style.width = `${state.recoveryProgress}%`;
      }

      if (text) {
        text.textContent = `${state.recoveryProgress}% COMPLETE`;
      }

      if (
        state.recoveryProgress % 20 === 0 &&
        messageIndex < progressMessages.length
      ) {
        if (log) {
          log.textContent += `\n> ${progressMessages[messageIndex]}`;
        }

        messageIndex++;
      }

      if (state.recoveryProgress >= 100) {
        clearInterval(state.recoveryTimer);
        state.recoveryTimer = null;
        finishRecovery();
      }
    }, 110);
  }

  function finishRecovery() {
    state.recovered = true;
    state.recoveryRunning = false;

    setDiskActivity(false);
    setSystemStatus("PROJECT RESTORED");

    const missingFile = rootFiles.find(file => file.id === "missing");

    if (missingFile) {
      missingFile.status = "RESTORED";
      missingFile.description = "The final practical project has been recovered.";
    }

    writeLog("ok", "Backup integrity verified.");
    writeLog("ok", "FINAL_PROJECT.EXE restored successfully.");
    writeLog("ok", "Directory structure updated.");

    elements.modalClose.disabled = false;
    elements.modalAction.disabled = false;

    renderDirectory();

    announce("Final project successfully restored.");

    showModalContent(
      "RECOVERY COMPLETE",
      `
        <p class="log-ok"><strong>PROJECT SUCCESSFULLY RESTORED.</strong></p>
        <pre>FINAL_PROJECT.EXE

STATUS: RESTORED
SOURCE: FINAL_PROJECT.BAK
INTEGRITY: VERIFIED
RESULT: SUCCESS</pre>
        <p>The missing file has been recovered.</p>
        <p>But there is one more thing in this archive...</p>
      `,
      "OPEN RECOVERED FILE",
      () => showFinalMessage()
    );
  }

  /* --------------------------------------------------
     FINAL MESSAGE
  -------------------------------------------------- */

  function showFinalMessage() {
    state.finalMessageSeen = true;

    showModalContent(
      "FINAL_PROJECT.EXE",
      `
        <p class="log-ok"><strong>FILE OPENED SUCCESSFULLY.</strong></p>
        <pre>STUDENT ARCHIVE
LAB 07 / COMPUTER 03

14 MARCH 2004</pre>
        <p>If you are reading this, you found the backup.</p>
        <p>I thought I had saved everything before the last day.</p>
        <p>There is one thing I forgot to delete.</p>
        <p style="text-align:right;color:#ffcf7b;">— STUDENT 07</p>
        <hr>
        <p class="log-warning">END OF RECOVERED MESSAGE.</p>
      `,
      "RETURN TO DIRECTORY",
      () => {
        closeModal();
        returnToRoot();
        writeLog("ok", "Operator returned to root directory.");
      }
    );

    writeLog("warning", "Additional message found in recovered project.");
    announce("Recovered message opened.");
  }

  /* --------------------------------------------------
     INSPECT SELECTED FILE
  -------------------------------------------------- */

  function inspectSelectedFile() {
    if (state.modalOpen || state.recoveryRunning) return;

    const file = currentFiles[state.selectedIndex];

    if (!file) return;

    switch (file.id) {
      case "backup":
        openBackup();
        break;

      case "readme":
        openReadme();
        break;

      case "practical":
        openPractical();
        break;

      case "missing":
        openMissingFile();
        break;

      case "recycle":
        openRecycleBin();
        break;

      case "backup-copy":
        openBackupCopy();
        break;

      case "backup-info":
        openBackupInfo();
        break;

      default:
        break;
    }
  }

  elements.inspectButton.addEventListener("click", inspectSelectedFile);

  /* --------------------------------------------------
     KEYBOARD NAVIGATION
  -------------------------------------------------- */

  document.addEventListener("keydown", (event) => {
    if (state.modalOpen) {
      if (event.key === "Escape" && !state.recoveryRunning) {
        event.preventDefault();
        closeModal();
        return;
      }

      if (event.key === "Tab") {
        const focusable = [
          ...elements.modal.querySelectorAll(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
          )
        ].filter(item => !item.hidden);

        if (focusable.length === 0) return;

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

    if (state.recoveryRunning) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      selectFile(Math.min(state.selectedIndex + 1, currentFiles.length - 1));
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      selectFile(Math.max(state.selectedIndex - 1, 0));
    }

    if (event.key === "ArrowRight" || event.key === "Enter") {
      if (event.key === "ArrowRight" && state.currentDirectory !== "root") {
        return;
      }

      event.preventDefault();
      inspectSelectedFile();
    }

    if (
      (event.key === "ArrowLeft" || event.key === "Backspace") &&
      state.currentDirectory === "backup"
    ) {
      event.preventDefault();
      returnToRoot();
    }

    if (event.key === "Escape" && state.currentDirectory === "backup") {
      returnToRoot();
    }
  });

  /* --------------------------------------------------
     PHYSICAL LAB OBJECTS
  -------------------------------------------------- */

  function prepareSceneObject(selector, label, handler) {
    const object = $(selector);

    if (!object) return;

    object.setAttribute("role", "button");
    object.setAttribute("tabindex", "0");
    object.setAttribute("aria-label", label);

    object.addEventListener("click", handler);

    object.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handler();
      }
    });
  }

  prepareSceneObject(
    ".floppy-object",
    "Inspect the forgotten backup disk",
    () => {
      openModal(
        "LAB 07 — BACKUP DISK",
        `
          <p><strong>3.5-INCH FLOPPY DISK</strong></p>
          <pre>LABEL: LAB 07
DATE: 14 / 03 / 2004
CONTENTS: UNKNOWN
CONDITION: AGED</pre>
          <p>A handwritten label suggests this disk contains a backup of the final practical.</p>
          <p>The computer may have already copied its contents into the BACKUP directory.</p>
        `,
        "INSPECT BACKUP",
        () => {
          closeModal();
          openBackup();
        }
      );
    }
  );

  prepareSceneObject(
    ".notebook-object",
    "Inspect the student's practical notebook",
    () => {
      openModal(
        "STUDENT NOTEBOOK",
        `
          <p><strong>PERSONAL PRACTICAL RECORD</strong></p>
          <pre>LAB 07
STUDENT: 07

13/03 — Almost finished.
14/03 — Final changes made.
14/03 — BACKUP SAVED.

Remember:
Never trust just one copy.</pre>
          <p>The last entry is dated the same day the archive stopped changing.</p>
        `
      );
    }
  );

  prepareSceneObject(
    ".paper-object",
    "Inspect the forgotten note on the desk",
    () => {
      openModal(
        "FORGOTTEN PAPER",
        `
          <p><strong>A SMALL NOTE LEFT ON THE DESK</strong></p>
          <pre>Don't forget
to save...

— S07</pre>
          <p>It looks like a reminder written before the final practical was submitted.</p>
        `
      );
    }
  );

  /* --------------------------------------------------
     INITIALISE
  -------------------------------------------------- */

  function initialise() {
    renderDirectory();

    setSystemStatus("SESSION RECOVERED");
    setDiskActivity(false);

    writeLog("ok", "Local disk mounted successfully.");
    writeLog("ok", "Student archive located.");
    writeLog("error", "Requested file missing.");
    writeLog("warning", "Awaiting operator input.");

    announce("Lab 07 recovery system ready.");
  }

  initialise();

})();
