const EPSILON = 1e-9;

const Attendance = (() => {

  function readNumber(value) {
    if (value === null || value === undefined || String(value).trim() === "") {
      return null;
    }
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function getDayNumber(dateString) {
    if (typeof dateString !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      return null;
    }
    const [year, month, day] = dateString.split("-").map(Number);
    const timestamp = Date.UTC(year, month - 1, day);
    const date = new Date(timestamp);
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return null;
    }
    return Math.floor(timestamp / 86400000);
  }

  function calculateSubject(settings, subject, today = new Date()) {
    const requiredAttendance = readNumber(settings.requiredAttendance);
    const currentAttendance = readNumber(subject.currentAttendance);
    const classesPerWeek = readNumber(subject.classesPerWeek);
    const hoursPerClass = readNumber(subject.hoursPerClass);
    const heldText = String(
      subject.classesHeld === null || subject.classesHeld === undefined
        ? ""
        : subject.classesHeld
    ).trim();
    const classesHeld = heldText ? readNumber(heldText) : null;
    const useClassesHeld = classesHeld !== null && classesHeld > 0;
    const startDay = getDayNumber(settings.startDate);
    const todayDay = Math.floor(
      Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) / 86400000
    );

    if (
      requiredAttendance === null ||
      requiredAttendance < 0 ||
      requiredAttendance > 100 ||
      currentAttendance === null ||
      currentAttendance < 0 ||
      currentAttendance > 100 ||
      (!useClassesHeld &&
        (classesPerWeek === null || classesPerWeek <= 0 || classesPerWeek > 6)) ||
      hoursPerClass === null ||
      hoursPerClass <= 0 ||
      (heldText &&
        (classesHeld === null ||
          classesHeld < 0 ||
          !Number.isInteger(classesHeld))) ||
      (!useClassesHeld && (startDay === null || startDay > todayDay))
    ) {
      return { valid: false, error: "Fill all the boxes above." };
    }

    const hours = hoursPerClass;
    const totalHours = useClassesHeld
      ? classesHeld * hours
      : ((todayDay - startDay) / 7) * classesPerWeek * hours;
    const proportion = requiredAttendance / 100;
    const attendance = (currentAttendance / 100) * totalHours;

    if (currentAttendance / 100 >= proportion) {
      if (proportion === 0) {
        return {
          valid: true,
          marginClasses: null,
          marginHours: null,
          requiredClasses: 0,
          requiredHours: 0,
          unlimitedMargin: true,
          cannotRecover: false
        };
      }
      const marginClasses = Math.max(
        0,
        Math.floor((attendance / proportion - totalHours) / hours + EPSILON)
      );
      return {
        valid: true,
        marginClasses,
        marginHours: marginClasses * hours,
        requiredClasses: 0,
        requiredHours: 0,
        unlimitedMargin: false,
        cannotRecover: false
      };
    }

    if (proportion === 1) {
      return {
        valid: true,
        marginClasses: 0,
        marginHours: 0,
        requiredClasses: null,
        requiredHours: null,
        unlimitedMargin: false,
        cannotRecover: true
      };
    }

    const requiredClasses = Math.ceil(
      (((proportion * totalHours - attendance) / (1 - proportion)) / hours) - EPSILON
    );
    return {
      valid: true,
      marginClasses: 0,
      marginHours: 0,
      requiredClasses,
      requiredHours: requiredClasses * hours,
      unlimitedMargin: false,
      cannotRecover: false
    };
  }

  function formatQuantity(value, singular, plural) {
    const rounded = Math.round(value);
    const formatted = Math.abs(value - rounded) < EPSILON
      ? String(rounded)
      : String(Number(value.toFixed(2)));
    return `${formatted} ${Math.abs(value - 1) < EPSILON ? singular : plural}`;
  }

  return Object.freeze({ calculateSubject, formatQuantity });
})();

(() => {
  const subjectList = document.getElementById("attendance-subject-list");
  if (!subjectList) return;

  const requiredInput = document.getElementById("attendance-required");
  const startDateInput = document.getElementById("attendance-start-date");
  const addButton = document.getElementById("add-attendance-subject");
  const gradeTab = document.getElementById("grade-tab");
  const attendanceTab = document.getElementById("attendance-tab");
  const gradePanel = document.getElementById("grade-panel");
  const attendancePanel = document.getElementById("attendance-panel");
  const toolsDescription = document.getElementById("tools-description");
  const STORAGE_KEY = "kle-attendance-v1";

  function showTool(showAttendance) {
    gradePanel.hidden = showAttendance;
    attendancePanel.hidden = !showAttendance;
    gradeTab.setAttribute("aria-selected", String(!showAttendance));
    attendanceTab.setAttribute("aria-selected", String(showAttendance));
    gradeTab.className = `button ${showAttendance ? "button-secondary" : "button-primary"}`;
    attendanceTab.className = `button ${showAttendance ? "button-primary" : "button-secondary"}`;
    toolsDescription.textContent = showAttendance
      ? "Manage your attendance subjects."
      : "Internal marks are out of 50.";
  }

  function dateTenWeeksAgo() {
    const date = new Date();
    date.setDate(date.getDate() - 70);
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  function createDefaultState() {
    return {
      requiredAttendance: "75",
      startDate: dateTenWeeksAgo(),
      nextSubjectNumber: 1,
      subjects: []
    };
  }

  function loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === null) return createDefaultState();

      const state = JSON.parse(saved);
      if (
        state === null ||
        typeof state !== "object" ||
        !Array.isArray(state.subjects) ||
        !Number.isInteger(state.nextSubjectNumber) ||
        state.nextSubjectNumber < 1 ||
        typeof state.requiredAttendance !== "string" ||
        typeof state.startDate !== "string" ||
        state.subjects.some((subject) =>
          subject === null ||
          typeof subject !== "object" ||
          typeof subject.name !== "string" ||
          ["currentAttendance", "classesPerWeek", "hoursPerClass", "classesHeld"].some(
            (field) => typeof subject[field] !== "string"
          )
        )
      ) {
        throw new TypeError("Saved attendance planner data is invalid.");
      }
      return state;
    } catch (error) {
      console.warn("Could not load saved attendance planner data.", error);
      return createDefaultState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Could not save attendance planner data.", error);
    }
  }

  function makeField(labelText, value, field, index, placeholder, min, max) {
    const label = document.createElement("label");
    label.className = "field";
    label.appendChild(document.createTextNode(labelText));

    const input = document.createElement("input");
    input.type = "number";
    input.value = value;
    input.step = field === "classesHeld" ? "1" : "any";
    input.dataset.index = String(index);
    input.dataset.field = field;
    if (min !== undefined) input.min = String(min);
    if (max !== undefined) input.max = String(max);
    if (placeholder) input.placeholder = placeholder;
    input.required = field !== "classesHeld";
    label.appendChild(input);
    return label;
  }

  function makeResult(title, value, hours, invalid, impossible, unlimited) {
    const result = document.createElement("div");
    result.className = "attendance-result";
    const heading = document.createElement("h4");
    heading.textContent = title;
    const classValue = document.createElement("strong");
    classValue.className = "attendance-value";
    const hourValue = document.createElement("span");
    hourValue.className = "attendance-hours";

    if (invalid) {
      classValue.textContent = "—";
      hourValue.textContent = "—";
    } else if (impossible) {
      classValue.textContent = "Cannot recover";
      hourValue.textContent = "Cannot recover";
    } else if (unlimited) {
      classValue.textContent = "Unlimited classes";
      hourValue.textContent = "Unlimited hours";
    } else {
      classValue.textContent = Attendance.formatQuantity(value, "class", "classes");
      hourValue.textContent = Attendance.formatQuantity(hours, "hour", "hours");
    }
    result.append(heading, classValue, hourValue);
    return result;
  }

  function renderResults(subject, index) {
    const result = Attendance.calculateSubject(
      { requiredAttendance: state.requiredAttendance, startDate: state.startDate },
      subject
    );
    const container = document.createElement("div");
    container.className = "subject-results";
    container.setAttribute("aria-live", "polite");

    if (!result.valid) {
      const error = document.createElement("p");
      error.className = "warning";
      error.setAttribute("role", "alert");
      error.textContent = result.error;
      container.appendChild(error);
    }

    const cards = document.createElement("div");
    cards.className = "attendance-results";
    cards.append(
      makeResult(
        "Margin (can miss)",
        result.valid ? result.marginClasses : null,
        result.valid ? result.marginHours : null,
        !result.valid,
        false,
        result.valid && result.unlimitedMargin
      ),
      makeResult(
        "Required (must attend)",
        result.valid ? result.requiredClasses : null,
        result.valid ? result.requiredHours : null,
        !result.valid,
        result.valid && result.cannotRecover,
        false
      )
    );
    container.appendChild(cards);
    return container;
  }

  function renderSubject(subject, index) {
    const card = document.createElement("article");
    card.className = "subject-card";
    card.dataset.index = String(index);

    const header = document.createElement("div");
    header.className = "subject-card-header";
    const title = document.createElement("h3");
    title.className = "subject-title";
    title.textContent = subject.name;
    const removeButton = document.createElement("button");
    removeButton.className = "button button-secondary";
    removeButton.type = "button";
    removeButton.dataset.action = "remove-attendance";
    removeButton.dataset.index = String(index);
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", `Remove ${subject.name}`);
    header.append(title, removeButton);

    const fields = document.createElement("div");
    fields.className = "attendance-fields-scroll";
    const fieldRow = document.createElement("div");
    fieldRow.className = "attendance-fields";
    fieldRow.append(
      makeField("Current attendance (%)", subject.currentAttendance, "currentAttendance", index, "", 0, 100),
      makeField("Classes per week", subject.classesPerWeek, "classesPerWeek", index, "", 0.1, 6),
      makeField("Hours per class", subject.hoursPerClass, "hoursPerClass", index, "", 0.01),
      makeField("Classes held", subject.classesHeld, "classesHeld", index, "If you know", 0)
    );
    fields.appendChild(fieldRow);

    card.append(header, fields, renderResults(subject, index));
    return card;
  }

  function renderAllSubjects() {
    subjectList.replaceChildren();
    if (state.subjects.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "No subjects yet. Add a subject to get started.";
      subjectList.appendChild(empty);
      return;
    }
    state.subjects.forEach((subject, index) => {
      subjectList.appendChild(renderSubject(subject, index));
    });
  }

  function updateSubject(index) {
    const card = subjectList.querySelector(`.subject-card[data-index="${index}"]`);
    if (card) card.replaceChild(renderResults(state.subjects[index], index), card.lastElementChild);
  }

  requiredInput.value = state.requiredAttendance;
  startDateInput.value = state.startDate;
  gradeTab.addEventListener("click", () => showTool(false));
  attendanceTab.addEventListener("click", () => showTool(true));
  saveState();
  renderAllSubjects();

  requiredInput.addEventListener("input", () => {
    state.requiredAttendance = requiredInput.value;
    saveState();
    state.subjects.forEach((subject, index) => updateSubject(index));
  });

  startDateInput.addEventListener("input", () => {
    state.startDate = startDateInput.value;
    saveState();
    state.subjects.forEach((subject, index) => updateSubject(index));
  });

  subjectList.addEventListener("input", (event) => {
    const target = event.target;
    if (!target || !target.dataset) return;
    const index = Number(target.dataset.index);
    const field = target.dataset.field;
    if (!Number.isInteger(index) || !state.subjects[index]) return;
    if (!["currentAttendance", "classesPerWeek", "hoursPerClass", "classesHeld"].includes(field)) {
      return;
    }
    state.subjects[index][field] = target.value;
    saveState();
    updateSubject(index);
  });

  subjectList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action='remove-attendance']");
    if (!button || !subjectList.contains(button)) return;
    const index = Number(button.dataset.index);
    if (!Number.isInteger(index) || !state.subjects[index]) return;
    state.subjects.splice(index, 1);
    saveState();
    renderAllSubjects();
    const focusIndex = Math.min(index, state.subjects.length - 1);
    if (focusIndex >= 0) {
      subjectList.querySelector(
        `.subject-card[data-index="${focusIndex}"] [data-action='remove-attendance']`
      ).focus();
    } else {
      addButton.focus();
    }
  });

  addButton.addEventListener("click", () => {
    state.subjects.push({
      name: `Subject ${state.nextSubjectNumber}`,
      currentAttendance: "",
      classesPerWeek: "",
      hoursPerClass: "",
      classesHeld: ""
    });
    state.nextSubjectNumber += 1;
    saveState();
    renderAllSubjects();
    subjectList.querySelector(".subject-card:last-child .attendance-fields input").focus();
  });
})();
