(() => {
  const DEFAULT_SUBJECTS = [
    { name: "Subject 1", internal: "44", type: "Absolute", average: "", sd: "" },
    { name: "Subject 2", internal: "44", type: "Absolute", average: "", sd: "" },
    { name: "Subject 3", internal: "48", type: "Absolute", average: "", sd: "" },
    { name: "Subject 4", internal: "39", type: "Absolute", average: "", sd: "" },
    { name: "Subject 5", internal: "38", type: "Absolute", average: "", sd: "" }
  ];

  const subjectList = document.getElementById("subject-list");
  const addButton = document.getElementById("add-subject");
  let subjects = SubjectStorage.loadSubjects();

  if (subjects === null) {
    subjects = DEFAULT_SUBJECTS.map((subject) => ({ ...subject }));
    SubjectStorage.saveSubjects(subjects);
  }

  function makeField(labelText, input) {
    const label = document.createElement("label");
    label.className = "field";
    label.append(document.createTextNode(labelText), input);
    return label;
  }

  function makeInput(type, value, field, index, min, max, placeholder) {
    const input = document.createElement("input");
    input.type = type;
    input.value = value === null || value === undefined ? "" : value;
    input.dataset.index = String(index);
    input.dataset.field = field;
    if (min !== undefined) input.min = String(min);
    if (max !== undefined) input.max = String(max);
    if (placeholder) input.placeholder = placeholder;
    return input;
  }

  function addSummaryItem(container, label, value) {
    const item = document.createElement("span");
    const strong = document.createElement("strong");
    strong.textContent = label;
    item.append(strong, document.createTextNode(` ${value}`));
    container.appendChild(item);
  }

  function makeGradeResult(cutoff, internalMarks) {
    const result = Grading.getRequiredMarks(internalMarks, cutoff.minimumTotal);
    const inSZone = ["A", "B", "C", "D"].includes(cutoff.grade) && cutoff.minimumTotal > 90;
    const card = document.createElement("div");
    card.className = "grade-result";
    if (!result.possible) card.classList.add("impossible");
    if (cutoff.estimated) card.classList.add("estimate");

    const label = document.createElement("div");
    label.className = "grade-label";
    const gradeName = document.createElement("span");
    gradeName.textContent = `${cutoff.grade} grade`;
    label.appendChild(gradeName);
    if (cutoff.estimated) {
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = "estimate";
      label.appendChild(badge);
    }

    const value = document.createElement("strong");
    value.className = "grade-value";
    value.textContent = result.possible ? String(result.requiredOutOf100) : "Not possible";
    card.append(label, value);

    if (result.possible) {
      const scale = document.createElement("span");
      scale.className = "grade-scale";
      scale.textContent = `(${result.requiredOutOf50} / 50)`;
      card.appendChild(scale);
    }
    const total = document.createElement("span");
    total.className = "grade-total";
    total.textContent = `Total needed: ${cutoff.minimumTotal} / 100`;
    card.appendChild(total);
    if (inSZone) {
      const note = document.createElement("span");
      note.className = "grade-note";
      note.textContent = "Cut-off is in S zone";
      card.appendChild(note);
    }
    return card;
  }

  function parseInput(value, label, maximum, wholeNumber) {
    const text = String(value === null || value === undefined ? "" : value).trim();
    if (!text) {
      return { valid: false, error: `${label} is required.` };
    }

    const number = Number(text);
    if (!Number.isFinite(number)) {
      return { valid: false, error: `${label} must be a valid number.` };
    }
    if (number < 0 || number > maximum) {
      return { valid: false, error: `${label} must be between 0 and ${maximum}.` };
    }
    if (wholeNumber && !Number.isInteger(number)) {
      return { valid: false, error: `${label} must be a whole number.` };
    }
    return { valid: true, value: number };
  }

  function getSubjectValidation(subject) {
    const internal = parseInput(subject.internal, "Internal marks", 50, true);
    if (!internal.valid) return { error: internal.error };

    let average = null;
    let standardDeviation = null;
    if (subject.type === "Relative") {
      if (String(subject.average === undefined ? "" : subject.average).trim()) {
        const parsedAverage = parseInput(subject.average, "Class average", 100, false);
        if (!parsedAverage.valid) return { error: parsedAverage.error, internal: internal.value };
        average = parsedAverage.value;
      }
      if (String(subject.sd === undefined ? "" : subject.sd).trim()) {
        const parsedSd = parseInput(subject.sd, "Class SD", 100, false);
        if (!parsedSd.valid) return { error: parsedSd.error, internal: internal.value };
        standardDeviation = parsedSd.value;
      }
    }

    return { internal: internal.value, average, standardDeviation };
  }

  function renderResults(subject, index) {
    const content = document.createDocumentFragment();
    const validation = getSubjectValidation(subject);
    const summary = document.createElement("div");
    summary.className = "summary-strip";

    if (validation.internal === undefined) {
      addSummaryItem(summary, "Max total possible = internal + 50:", "unavailable");
      addSummaryItem(summary, "S possible:", "unavailable");
    } else {
      const maxTotal = validation.internal + 50;
      addSummaryItem(summary, "Max total possible = internal + 50:", `${maxTotal} / 100`);
      addSummaryItem(summary, "S possible:", Grading.isGradePossible(validation.internal, 91) ? "Yes" : "No");
    }
    content.appendChild(summary);

    if (validation.internal !== undefined && validation.internal < 20) {
      const warning = document.createElement("p");
      warning.className = "warning";
      warning.textContent = "Not eligible for the semester exam: internal marks are below 20/50.";
      content.appendChild(warning);
    }

    if (validation.error) {
      const error = document.createElement("p");
      error.className = "warning input-error";
      error.setAttribute("role", "alert");
      error.textContent = validation.error;
      content.appendChild(error);
      return content;
    }

    const gradesHeading = document.createElement("h4");
    gradesHeading.className = "grades-heading";
    gradesHeading.textContent = "Minimum semester exam marks needed";
    content.appendChild(gradesHeading);

    const gradeList = document.createElement("div");
    gradeList.className = "grade-list";
    const cutoffs = Grading.getGradeCutoffs(
      subject.type,
      validation.average,
      validation.standardDeviation
    );
    cutoffs.forEach((cutoff) => {
      gradeList.appendChild(makeGradeResult(cutoff, validation.internal));
    });
    content.appendChild(gradeList);
    return content;
  }

  function updateSubject(index) {
    const results = document.getElementById(`result-${index}`);
    if (!results || !subjects[index]) return;
    results.replaceChildren(renderResults(subjects[index], index));
  }

  function updateSubjectTitle(index) {
    const card = subjectList.querySelector(`.subject-card[data-index="${index}"]`);
    if (!card) return;
    const title = card.querySelector(".subject-title");
    const removeButton = card.querySelector("[data-action='remove']");
    const name = subjects[index].name || `Subject ${index + 1}`;
    title.textContent = name;
    removeButton.setAttribute("aria-label", `Remove ${name}`);
  }

  function renderSubject(subject, index) {
    const card = document.createElement("article");
    card.className = "subject-card";
    card.dataset.index = String(index);
    card.setAttribute("aria-labelledby", `subject-title-${index}`);

    const header = document.createElement("div");
    header.className = "subject-card-header";
    const title = document.createElement("h3");
    title.className = "subject-title";
    title.id = `subject-title-${index}`;
    title.textContent = subject.name || `Subject ${index + 1}`;

    const removeButton = document.createElement("button");
    removeButton.className = "button button-secondary";
    removeButton.type = "button";
    removeButton.dataset.action = "remove";
    removeButton.dataset.index = String(index);
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", `Remove ${subject.name || `Subject ${index + 1}`}`);
    header.append(title, removeButton);

    const fields = document.createElement("div");
    fields.className = "subject-fields";

    const nameInput = makeInput("text", subject.name, "name", index, undefined, undefined, "Subject name");
    nameInput.maxLength = 80;
    fields.appendChild(makeField("Subject name", nameInput));

    const internalInput = makeInput("number", subject.internal, "internal", index, 0, 50);
    internalInput.step = "1";
    fields.appendChild(makeField("Internal / 50", internalInput));

    const typeInput = document.createElement("select");
    typeInput.dataset.index = String(index);
    typeInput.dataset.field = "type";
    ["Absolute", "Relative"].forEach((type) => {
      const option = document.createElement("option");
      option.value = type;
      option.textContent = type;
      typeInput.appendChild(option);
    });
    typeInput.value = subject.type === "Relative" ? "Relative" : "Absolute";
    fields.appendChild(makeField("Grading type", typeInput));

    const averageInput = makeInput("number", subject.average, "average", index, 0, 100, "Default: 65");
    averageInput.step = "any";
    averageInput.disabled = subject.type !== "Relative";
    fields.appendChild(makeField("Class average / 100", averageInput));

    const sdInput = makeInput("number", subject.sd, "sd", index, 0, 100, "Default: 10");
    sdInput.step = "any";
    sdInput.disabled = subject.type !== "Relative";
    fields.appendChild(makeField("Class SD / 100", sdInput));

    const results = document.createElement("div");
    results.id = `result-${index}`;
    results.className = "subject-results";
    results.setAttribute("aria-live", "polite");
    results.setAttribute("aria-atomic", "true");
    results.appendChild(renderResults(subject, index));

    card.append(header, fields, results);
    return card;
  }

  function renderAllSubjects() {
    subjectList.replaceChildren();
    if (subjects.length === 0) {
      const empty = document.createElement("p");
      empty.className = "empty-state";
      empty.textContent = "No subjects yet. Add a subject to get started.";
      subjectList.appendChild(empty);
      return;
    }
    subjects.forEach((subject, index) => {
      subjectList.appendChild(renderSubject(subject, index));
    });
  }

  function saveAndUpdate(index) {
    SubjectStorage.saveSubjects(subjects);
    updateSubject(index);
  }

  subjectList.addEventListener("input", (event) => {
    const target = event.target;
    if (!target || !target.dataset) return;
    const index = Number(target.dataset.index);
    const field = target.dataset.field;
    if (!Number.isInteger(index) || !field || !subjects[index]) return;
    if (!["name", "internal", "average", "sd"].includes(field)) return;

    subjects[index][field] = target.value;
    if (field === "name") updateSubjectTitle(index);
    saveAndUpdate(index);
  });

  subjectList.addEventListener("change", (event) => {
    const target = event.target;
    if (!target || !target.dataset || target.dataset.field !== "type") return;
    const index = Number(target.dataset.index);
    if (!Number.isInteger(index) || !subjects[index]) return;

    subjects[index].type = target.value === "Relative" ? "Relative" : "Absolute";
    const card = subjectList.querySelector(`.subject-card[data-index="${index}"]`);
    card.querySelector("[data-field='average']").disabled = subjects[index].type !== "Relative";
    card.querySelector("[data-field='sd']").disabled = subjects[index].type !== "Relative";
    saveAndUpdate(index);
  });

  subjectList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action='remove']");
    if (!button || !subjectList.contains(button)) return;
    const index = Number(button.dataset.index);
    if (!Number.isInteger(index) || !subjects[index]) return;

    subjects.splice(index, 1);
    SubjectStorage.saveSubjects(subjects);
    renderAllSubjects();
    const focusIndex = Math.min(index, subjects.length - 1);
    if (focusIndex >= 0) {
      subjectList.querySelector(`.subject-card[data-index="${focusIndex}"] [data-action='remove']`).focus();
    } else {
      addButton.focus();
    }
  });

  addButton.addEventListener("click", () => {
    subjects.push({
      name: `Subject ${subjects.length + 1}`,
      internal: "0",
      type: "Absolute",
      average: "",
      sd: ""
    });
    SubjectStorage.saveSubjects(subjects);
    renderAllSubjects();
    subjectList.querySelector(".subject-card:last-child [data-field='name']").focus();
  });

  renderAllSubjects();
})();
