
"use strict";

/* =========================================================
   THE LAST PRACTICAL
   LAB 07 — COMPUTER 03
   Interactive disk recovery system
========================================================= */

(() => {
  const $ = (selector, parent = document) =>
    parent.querySelector(selector);

  const $$ = (selector, parent = document) =>
    [...parent.querySelectorAll(selector)];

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
    recoveryTimer: null
  };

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
    missingStatus: $("#missing-status"),
    modal: $("#system-modal"),
    modalTitle: $("#modal-title"),
    modalContent: $("#modal-content"),
    modalClose: $("#modal-close"),
    modalBack: $("#modal-back"),
    modalAction: $("#modal-action"),
    announcements: $("#announcements"),
    diskIndicator: $("#disk-indicator")
  };

  const rootFiles = [
    {
      id: "backup",
      name: "BACKUP",
      type: "FOLDER",
      icon: "▣",
      status: "AVAILABLE",
      description: "Archived student files",
      size: "2.4 MB"
    },
    {
      id: "readme",
      name: "README.TXT",
      type: "TEXT",
      icon: "▤",
      status: "AVAILABLE",
      description: "Archive instructions",
      size: "4 KB"
    },
    {
      id: "practical",
      name: "PRACTICAL_01.DOC",
      type: "DOCUMENT",
      icon: "▧",
      status: "AVAILABLE",
      description: "First computer science practical",
      size: "128 KB"
    },
    {
      id: "missing",
      name: "FINAL_PROJECT.EXE",
      type: "EXECUTABLE",
      icon: "!",
      status: "NOT FOUND",
      description: "Student 07's final project",
      size: "UNKNOWN"
    },
    {
      id: "recycle",
      name: "RECYCLE_BIN",
      type: "FOLDER",
      icon: "▥",
      status: "AVAILABLE",
      description: "Deleted archive items",
      size: "3 OBJECTS"
    }
  ];

  const backupFiles = [
    {
      id: "backup-copy",
      name: "FINAL_PROJECT.BAK",
      type: "BACKUP FILE",
      icon: "▤",
      status: "DETECTED",
      description: "Backup copy of the missing project",
      size: "2.4 MB"
    },
    {
      id: "backup-note",
      name: "RESTORE_INFO.TXT",
      type: "TEXT",
      icon: "▤",
      status: "AVAILABLE",
      description: "Backup restoration information",
      size: "2 KB"
    }
  ];

  let visibleFiles = rootFiles;

  /* =======================================================
     CLOCK
  ======================================================= */

  function updateClock() {
    if (!elements.clock) return;

    elements.clock.textContent =
      new Date().toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });
  }

  updateClock();
  setInterval(updateClock, 1000);

  /* =======================================================
     SYSTEM HELPERS
  ======================================================= */

  function announce(message) {
    if (elements.announcements) {
      elements.announcements.textContent = message;
    }
  }

  function setSystemStatus(message) {
    if (elements.systemStatus) {
      elements.systemStatus.textContent = message;
    }
  }

  function writeLog(message, type = "ok") {
    if (!elements.recoveryLog) return;

    const line = document.createElement("p");
    const time = document.createElement("time");
    const status = document.createElement("span");
    const text = document.createElement("span");

    time.textContent = new Date().toLocaleTimeString("en-GB", {
      hour12: false
    });

    const labels = {
      ok: "[ OK ]",
      error: "[ ERR ]",
      warning: "[ ... ]",
      success: "[DONE]"
    };

    status.className = {
      ok: "log-ok",
      error: "log-error",
      warning: "log-warning",
      success: "log-ok"
    }[type] || "log-ok";

    status.textContent = labels[type] || "[ OK ]";
    text.textContent = " " + message;

    line.append(time, document.createTextNode(" "), status, text);
    elements.recoveryLog.appendChild(line);

    while (elements.recoveryLog.children.length > 8) {
      elements.recoveryLog.firstElementChild.remove();
    }

    elements.recoveryLog.scrollTop =
      elements.recoveryLog.scrollHeight;
  }

  function setDiskActivity(active) {
    if (!elements.diskIndicator) return;

    elements.diskIndicator.classList.toggle(
      "disk-working",
      active
    );
  }

  function getCurrentFiles() {
    return state.currentDirectory === "backup"
      ? backupFiles
      : rootFiles;
  }

  /* =======================================================
     FILE DETAILS
  ======================================================= */

  function showFileDetails(file) {
    if (!elements.fileDetails || !file) return;

    const statusColor =
      file.status === "NOT FOUND" ? "var(--warning)" :
      file.status === "DETECTED" ? "var(--amber)" :
      "var(--green)";

    elements.fileDetails.replaceChildren();

    const name = document.createElement("p");
    const type = document.createElement("p");
    const status = document.createElement("p");
    const size = document.createElement("p");

    const nameLabel = document.createElement("strong");
    nameLabel.textContent = "OBJECT: ";

    const typeLabel = document.createElement("strong");
    typeLabel.textContent = "TYPE: ";

    const statusLabel = document.createElement("strong");
    statusLabel.textContent = "STATUS: ";

    const sizeLabel = document.createElement("strong");
    sizeLabel.textContent = "SIZE: ";

    name.append(nameLabel, document.createTextNode(file.name));
    type.append(typeLabel, document.createTextNode(file.type));

    status.append(
      statusLabel,
      document.createTextNode(file.status)
    );

    size.append(sizeLabel, document.createTextNode(file.size));

    status.style.color = statusColor;

    elements.fileDetails.append(name, type, status, size);

    const description = document.createElement("p");
    description.textContent = file.description;
    elements.fileDetails.appendChild(description);

    announce(file.name + " selected. " + file.description);
  }

  /* =======================================================
     DIRECTORY RENDERING
  ======================================================= */

  function createFileRow(file, index) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "file-row";

    button.dataset.file = file.id;
    button.setAttribute("aria-selected", "false");
    button.setAttribute("aria-label", `Inspect ${file.name}`);

    if (file.id === "missing") {
      button.classList.add("file-missing");
    }

    const name = document.createElement("span");
    name.className = "file-name";

    const icon = document.createElement("span");
    icon.className = "file-icon";
    icon.textContent = file.icon;
    icon.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.textContent = file.name;

    name.append(icon, label);

    const type = document.createElement("span");
    type.className = "file-type";
    type.textContent = file.type;

    const status = document.createElement("span");
    status.className = "file-status";
    status.textContent = file.status;

    if (file.status === "NOT FOUND") {
      status.classList.add("unavailable");
    } else {
      status.classList.add("available");
    }

    button.append(name, type, status);

    button.addEventListener("click", () => {
      selectFile(index);
      openSelectedFile();
    });

    button.addEventListener("focus", () => {
      selectFile(index, false);
    });

    return button;
  }

  function renderDirectory() {
    if (!elements.fileList) return;

    visibleFiles = getCurrentFiles();

    elements.fileList.replaceChildren();

    visibleFiles.forEach((file, index) => {
      elements.fileList.appendChild(
        createFileRow(file, index)
      );
    });

    if (elements.currentPath) {
      elements.currentPath.textContent =
        state.currentDirectory === "backup"
          ? "C:\\STUDENTS\\LAB07\\BACKUP\\"
          : "C:\\STUDENTS\\LAB07\\";
    }

    if (elements.objectCount) {
      elements.objectCount.textContent =
        String(visibleFiles.length).padStart(2, "0") +
        " OBJECTS";
    }

    state.selectedIndex = 0;

    if (visibleFiles.length) {
      selectFile(0);
    }
  }

  function selectFile(index, moveFocus = true) {
    if (!visibleFiles.length) return;

    index = Math.max(
      0,
      Math.min(index, visibleFiles.length - 1)
    );

    state.selectedIndex = index;

    const rows = $$(".file-row", elements.fileList);

    rows.forEach((row, i) => {
      const selected = i === index;

      row.setAttribute("aria-selected", String(selected));

      if (selected) {
        row.classList.add("selected");
      } else {
        row.classList.remove("selected");
      }
    });

    showFileDetails(visibleFiles[index]);

    if (moveFocus && rows[index]) {
      rows[index].focus();
    }
  }

  /* =======================================================
     MODAL SYSTEM
  ======================================================= */

  function openModal({
    title,
    content,
    actionText = "CLOSE",
    action = closeModal,
    backText = "BACK",
    backAction = null
  }) {
    if (!elements.modal) return;

    state.previousFocus = document.activeElement;
    state.modalOpen = true;
    state.modalAction = action;
    state.modalBackAction = backAction;

    elements.modalTitle.textContent = title;
    elements.modalContent.innerHTML = content;

    elements.modalAction.textContent = actionText;
    elements.modalAction.disabled = false;

    elements.modalBack.hidden = !backAction;

    if (backAction) {
      elements.modalBack.textContent = backText;
    }

    elements.modal.hidden = false;
    elements.modal.style.display = "grid";

    requestAnimationFrame(() => {
      elements.modalAction.focus();
    });

    announce(title + " opened.");
  }

  function closeModal() {
    if (!state.modalOpen || state.recoveryRunning) return;

    elements.modal.hidden = true;
    elements.modal.style.display = "none";

    state.modalOpen = false;
    state.modalAction = null;
    state.modalBackAction = null;

    if (
      state.previousFocus &&
      state.previousFocus.isConnected
    ) {
      state.previousFocus.focus();
    }

    announce("Window closed.");
  }

  function showModalContent({
    title,
    content,
    actionText = "CLOSE",
    action = closeModal,
    backAction = null
  }) {
    if (!state.modalOpen) {
      openModal({
        title,
        content,
        actionText,
        action,
        backAction
      });
      return;
    }

    elements.modalTitle.textContent = title;
    elements.modalContent.innerHTML = content;

    elements.modalAction.textContent = actionText;
    elements.modalAction.disabled = false;

    elements.modalBack.hidden = !backAction;

    state.modalAction = action;
    state.modalBackAction = backAction;

    if (backAction) {
      elements.modalBack.textContent = "BACK";
    }

    elements.modalAction.focus();
  }

  elements.modalClose.addEventListener("click", closeModal);

  elements.modalAction.addEventListener("click", () => {
    if (
      typeof state.modalAction === "function" &&
      !state.recoveryRunning
    ) {
      state.modalAction();
    }
  });

  elements.modalBack.addEventListener("click", () => {
    if (typeof state.modalBackAction === "function") {
      state.modalBackAction();
    }
  });

  elements.modal.addEventListener("click", event => {
    if (event.target === elements.modal) {
      closeModal();
    }
  });

  /* =======================================================
     FILE VIEWERS
  ======================================================= */

  function openReadme() {
    writeLog("README.TXT opened.");

    openModal({
      title: "README.TXT — NOTEPAD",
      content: `
        <p class="micro-label">LAB 07 / STUDENT ARCHIVE</p>
        <h3>READ BEFORE SHUTDOWN</h3>
        <hr>
        <p><strong>Computer:</strong> 03</p>
        <p><strong>Archive status:</strong> Incomplete</p>
        <p><strong>Last known operator:</strong> Student 07</p>
        <p><strong>Last modified:</strong> 14 March 2004</p>
        <hr>
        <p>
          If the final practical is missing, check the backup
          directory before attempting to shut down the system.
        </p>
        <p>
          The backup was created before the final lab session.
        </p>
        <p>Do not delete the archive.</p>
        <hr>
        <p>END OF FILE.</p>
      `
    });
  }

  function openPractical() {
    writeLog("PRACTICAL_01.DOC opened.");

    openModal({
      title: "PRACTICAL_01.DOC — DOCUMENT VIEWER",
      content: `
        <p class="micro-label">COMPUTER SCIENCE / PRACTICAL RECORD</p>
        <h3>STUDENT PRACTICAL</h3>
        <hr>
        <p><strong>Student:</strong> Student 07</p>
        <p><strong>Lab:</strong> 07</p>
        <p><strong>Exercise:</strong> Final practical project</p>
        <p><strong>Computer:</strong> 03</p>
        <hr>
        <p>
          The project was almost complete. Only the final
          executable and documentation remained.
        </p>
        <p>
          I made a backup because the lab computer was
          shutting down unexpectedly.
        </p>
        <p>
          I hope the copy works. I won't get another chance
          to finish this.
        </p>
        <hr>
        <p>DOCUMENT END.</p>
      `
    });
  }

  function openMissingFile() {
    if (state.recovered) {
      showFinalMessage();
      return;
    }

    writeLog("FINAL_PROJECT.EXE inspection failed.", "error");

    openModal({
      title: "FILE NOT FOUND",
      content: `
        <div style="text-align:center">
          <div style="font-size:38px;color:var(--warning)">!</div>
          <h3 style="color:var(--warning)">404 — FILE MISSING</h3>
          <p>FINAL_PROJECT.EXE cannot be located.</p>
          <hr>
          <p>
            The directory entry still exists, but its file
            data is missing from the local disk.
          </p>
          <p>
            A backup directory may contain a recoverable copy.
          </p>
        </div>
      `
    });
  }

  /* =======================================================
     BACKUP DIRECTORY
  ======================================================= */

  function openBackup() {
    if (state.currentDirectory !== "backup") {
      state.currentDirectory = "backup";
      renderDirectory();

      writeLog("BACKUP directory opened.");

      setSystemStatus("BACKUP INSPECTION");

      announce("Backup directory opened. One recoverable file detected.");
      return;
    }

    const selected = visibleFiles[state.selectedIndex];

    if (!selected) return;

    if (selected.id === "backup-copy") {
      inspectBackupCopy();
    } else if (selected.id === "backup-note") {
      openBackupNote();
    }
  }

  function inspectBackupCopy() {
    writeLog("FINAL_PROJECT.BAK detected.", "success");

    openModal({
      title: "FINAL_PROJECT.BAK — BACKUP INSPECTOR",
      content: `
        <p class="micro-label">RECOVERABLE DATA DETECTED</p>
        <h3>BACKUP COPY FOUND</h3>
        <hr>
        <p><strong>Filename:</strong> FINAL_PROJECT.BAK</p>
        <p><strong>Original file:</strong> FINAL_PROJECT.EXE</p>
        <p><strong>Size:</strong> 2.4 MB</p>
        <p><strong>Archive date:</strong> 14 March 2004</p>
        <p><strong>Integrity:</strong> Awaiting verification</p>
        <hr>
        <p>
          A backup copy of the missing project has been found.
          The system can attempt to restore it to the original
          directory.
        </p>
        <p>Proceed with recovery?</p>
      `,
      actionText: "RECOVER FILE",
      action: startRecovery
    });
  }

  function openBackupNote() {
    openModal({
      title: "RESTORE_INFO.TXT",
      content: `
        <p class="micro-label">BACKUP INSTRUCTIONS</p>
        <h3>RESTORE INFORMATION</h3>
        <hr>
        <p>
          This backup was created before the final lab session.
        </p>
        <p>
          The original executable was saved under the name
          FINAL_PROJECT.BAK.
        </p>
        <p>
          Restore it to the STUDENTS\\LAB07 directory.
        </p>
        <hr>
        <p>BACKUP SYSTEM / END OF NOTE.</p>
      `
    });
  }

  /* =======================================================
     DIRECTORY NAVIGATION
  ======================================================= */

  function returnToRoot() {
    state.currentDirectory = "root";

    renderDirectory();

    setSystemStatus(
      state.recovered ? "FILE RESTORED" : "SESSION RECOVERED"
    );

    writeLog("Returned to C:\\STUDENTS\\LAB07\\");
  }

  /* =======================================================
     RECOVERY PROCESS
  ======================================================= */

  function startRecovery() {
    if (state.recovered || state.recoveryRunning) return;

    state.recoveryRunning = true;

    setSystemStatus("RESTORING FILE");
    setDiskActivity(true);

    writeLog("Recovery process initiated.", "warning");

    elements.modalBack.hidden = true;
    elements.modalAction.disabled = true;
    elements.modalAction.textContent = "RECOVERING...";

    elements.modalContent.innerHTML = `
      <p class="micro-label">LOCAL DISK / RESTORATION PROCESS</p>
      <h3>RESTORING FINAL_PROJECT.EXE</h3>
      <p id="recovery-status">Checking backup integrity...</p>

      <div style="
        width:100%;
        height:18px;
        margin:22px 0 10px;
        padding:3px;
        border:1px solid var(--bezel);
        background:var(--crt-deep);
      ">
        <div id="recovery-progress" style="
          width:0%;
          height:100%;
          background:var(--green);
          transition:width 120ms linear;
        "></div>
      </div>

      <p id="recovery-percent" style="color:var(--green)">0%</p>
      <p id="recovery-log-line">Please wait while the file is reconstructed.</p>
    `;

    const stages = [
      [15, "Checking backup integrity..."],
      [35, "Reading archived data..."],
      [55, "Reconstructing missing file..."],
      [75, "Verifying file structure..."],
      [90, "Restoring original directory..."],
      [100, "Recovery completed successfully."]
    ];

    let value = 0;
    let stageIndex = 0;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const step = reducedMotion ? 10 : 5;
    const delay = reducedMotion ? 70 : 100;

    state.recoveryTimer = setInterval(() => {
      value = Math.min(100, value + step);

      const currentStage = stages[stageIndex];

      if (currentStage && value >= currentStage[0]) {
        $("#recovery-status").textContent = currentStage[1];
        stageIndex++;

        writeLog(currentStage[1], "warning");
      }

      const progress = $("#recovery-progress");
      const percent = $("#recovery-percent");

      if (progress) progress.style.width = value + "%";
      if (percent) percent.textContent = value + "%";

      if (value >= 100) {
        clearInterval(state.recoveryTimer);
        state.recoveryTimer = null;

        finishRecovery();
      }
    }, delay);
  }

  function finishRecovery() {
    state.recovered = true;
    state.recoveryRunning = false;

    setDiskActivity(false);
    setSystemStatus("FILE RESTORED");

    writeLog("FINAL_PROJECT.EXE restored successfully.", "success");

    const missingFile = rootFiles.find(
      file => file.id === "missing"
    );

    if (missingFile) {
      missingFile.status = "RESTORED";
      missingFile.size = "2.4 MB";
      missingFile.description = "Recovered from backup";
    }

    elements.missingStatus.textContent = "RESTORED";
    elements.missingStatus.classList.remove("unavailable");
    elements.missingStatus.classList.add("available");

    const missingRow = $('[data-file="missing"]');

    if (missingRow) {
      missingRow.classList.remove("file-missing");
      missingRow.setAttribute(
        "aria-label",
        "FINAL_PROJECT.EXE — successfully restored"
      );

      const status = $(".file-status", missingRow);

      if (status) {
        status.textContent = "RESTORED";
        status.classList.remove("unavailable");
        status.classList.add("available");
      }

      const name = $(".file-name", missingRow);

      if (name) {
        name.style.color = "var(--green)";
      }
    }

    showModalContent({
      title: "RECOVERY COMPLETE",
      content: `
        <div style="text-align:center">
          <div style="font-size:42px;color:var(--green)">✓</div>
          <h3 style="color:var(--green)">FILE SUCCESSFULLY RESTORED</h3>
          <hr>
          <p><strong>FINAL_PROJECT.EXE</strong></p>
          <p>2.4 MB — Integrity verified</p>
          <p>Original directory restored.</p>
          <hr>
          <p>The recovered file is ready to open.</p>
        </div>
      `,
      actionText: "OPEN RECOVERED FILE",
      action: showFinalMessage
    });

    announce("Recovery complete. Final project successfully restored.");
  }

  /* =======================================================
     RECYCLE BIN / HIDDEN SECRET
  ======================================================= */

  function openRecycleBin() {
    writeLog("Recycle Bin opened.");

    openModal({
      title: "RECYCLE_BIN — DELETED ITEMS",
      content: `
        <p class="micro-label">LOCAL DISK / RECYCLE BIN</p>
        <h3>DELETED OBJECTS</h3>
        <hr>

        <button class="secret-file" type="button" data-secret="timetable">
          ▤ old_timetable.doc
        </button>

        <button class="secret-file" type="button" data-secret="rules">
          ▤ lab_rules.txt
        </button>

        <button class="secret-file" type="button" data-secret="hidden">
          ▤ dont_open.txt
        </button>

        <hr>
        <p>3 objects found.</p>
        <p id="secret-selection" aria-live="polite">
          Select a deleted file to inspect it.
        </p>
      `,
      actionText: "OPEN SELECTED FILE",
      action: openSelectedSecret
    });

    const secretFiles = $$(
      "[data-secret]",
      elements.modalContent
    );

    secretFiles.forEach(button => {
      button.style.display = "block";
      button.style.width = "100%";
      button.style.padding = "10px";
      button.style.marginBottom = "5px";
      button.style.border = "1px solid transparent";
      button.style.background = "transparent";
      button.style.color = "var(--amber)";
      button.style.textAlign = "left";
      button.style.cursor = "pointer";

      button.addEventListener("click", () => {
        secretFiles.forEach(item => {
          item.style.background = "transparent";
          item.style.borderColor = "transparent";
          item.removeAttribute("aria-pressed");
        });

        button.style.background =
          "rgba(255,207,123,0.1)";

        button.style.borderColor = "var(--amber)";
        button.setAttribute("aria-pressed", "true");

        state.selectedSecret = button.dataset.secret;

        $("#secret-selection").textContent =
          button.textContent.trim() + " selected.";
      });
    });
  }

  function openSelectedSecret() {
    const selected = state.selectedSecret;

    if (!selected) {
      $("#secret-selection").textContent =
        "Select a file before opening it.";

      return;
    }

    if (selected === "timetable") {
      showModalContent({
        title: "old_timetable.doc",
        content: `
          <h3>LAB TIMETABLE</h3>
          <hr>
          <p>MONDAY — COMPUTER SCIENCE</p>
          <p>TUESDAY — PRACTICAL SESSION</p>
          <p>FRIDAY — FINAL PROJECT REVIEW</p>
          <hr>
          <p>ARCHIVED DOCUMENT / 2004</p>
        `,
        actionText: "CLOSE"
      });

      return;
    }

    if (selected === "rules") {
      showModalContent({
        title: "lab_rules.txt",
        content: `
          <h3>LAB RULES</h3>
          <hr>
          <p>1. Do not switch off the computers during practicals.</p>
          <p>2. Save your work before leaving.</p>
          <p>3. Keep your personal files in your own directory.</p>
          <p>4. Do not access another student's archive.</p>
        `,
        actionText: "CLOSE"
      });

      return;
    }

    if (selected === "hidden") {
      openSecret();
    }
  }

  function openSecret() {
    state.secretFound = true;

    writeLog("Hidden archive file discovered.", "success");

    showModalContent({
      title: "dont_open.txt — NOTEPAD",
      content: `
        <p class="micro-label">PRIVATE FILE / LAST MODIFIED 14 MAR 2004</p>
        <h3>YOU FOUND THIS.</h3>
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
        <hr>
        <p style="text-align:right;color:var(--amber)">
          — Student 07
        </p>
      `,
      actionText: "CLOSE"
    });
  }

  /* =======================================================
     FINAL MESSAGE
  ======================================================= */

  function showFinalMessage() {
    if (!state.recovered) {
      writeLog(
        "Final message unavailable. Recovery required.",
        "warning"
      );
      return;
    }

    state.finalMessageSeen = true;

    setSystemStatus("SESSION COMPLETE");

    writeLog("Private student message opened.", "success");

    showModalContent({
      title: "FINAL_MESSAGE.TXT",
      content: `
        <p class="micro-label">LAB 07 / PRIVATE STUDENT NOTE</p>
        <h3>THE LAST PRACTICAL</h3>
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
        <hr>
        <p style="text-align:right;color:var(--amber)">
          — Student 07
        </p>
        <p style="color:var(--faint);font-size:10px">
          END OF ARCHIVE
        </p>
      `,
      actionText: "RETURN TO DIRECTORY",
      action: () => {
        closeModal();
        returnToRoot();
      }
    });
  }

  /* =======================================================
     FILE OPENING
  ======================================================= */

  function openSelectedFile() {
    const file = visibleFiles[state.selectedIndex];

    if (!file) return;

    switch (file.id) {
      case "backup":
        openBackup();
        break;

      case "backup-copy":
        inspectBackupCopy();
        break;

      case "backup-note":
        openBackupNote();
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
        state.selectedSecret = null;
        openRecycleBin();
        break;

      default:
        writeLog("Unknown directory object.", "error");
    }
  }

  /* =======================================================
     KEYBOARD NAVIGATION
  ======================================================= */

  document.addEventListener("keydown", event => {
    if (state.modalOpen) {
      if (event.key === "Escape") {
        if (!state.recoveryRunning) {
          event.preventDefault();
          closeModal();
        }
        return;
      }

      if (event.key === "Tab") {
        const focusable = $$(
          'button:not([disabled]), a[href]:not([tabindex="-1"])',
          elements.modal
        ).filter(element => {
          return !element.hidden &&
            element.offsetParent !== null;
        });

        if (!focusable.length) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (
          event.shiftKey &&
          document.activeElement === first
        ) {
          event.preventDefault();
          last.focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault();
          first.focus();
        }
      }

      return;
    }

    if (
      event.target.closest(
        "input, textarea, select, a, button"
      )
    ) {
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();

      selectFile(
        (state.selectedIndex + 1) % visibleFiles.length
      );
    }

    if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();

      selectFile(
        (state.selectedIndex - 1 + visibleFiles.length) %
          visibleFiles.length
      );
    }

    if (event.key === "Enter") {
      event.preventDefault();
      openSelectedFile();
    }

    if (event.key === "Home" && state.currentDirectory === "backup") {
      event.preventDefault();
      returnToRoot();
    }
  });

  /* =======================================================
     MAIN BUTTONS
  ======================================================= */

  elements.inspectButton.addEventListener("click", () => {
    openSelectedFile();
  });

  /* =======================================================
     INITIALISE SYSTEM
  ======================================================= */

  function initialise() {
    renderDirectory();

    setSystemStatus("SESSION RECOVERED");

    writeLog("Recovery utility initialised.", "success");

    setDiskActivity(true);

    console.log(
      "%cTHE LAST PRACTICAL — LAB 07",
      "color:#ffcf7b;font-weight:bold;font-size:14px"
    );

    console.log(
      "%cLocal recovery system initialised.",
      "color:#9dff7a"
    );
  }

  initialise();

})();
