const SubjectStorage = (() => {
  const STORAGE_KEY = "kle-bbl-calc-v3";

  function loadSubjects() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === null) {
        return null;
      }

      const subjects = JSON.parse(saved);
      if (!Array.isArray(subjects) || subjects.some((subject) =>
        subject === null || typeof subject !== "object" || Array.isArray(subject)
      )) {
        throw new TypeError("Saved subjects must be an array of subject records.");
      }
      return subjects;
    } catch (error) {
      console.warn("Could not load saved subjects.", error);
      return null;
    }
  }

  function saveSubjects(subjects) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(subjects));
    } catch (error) {
      console.warn("Could not save subjects.", error);
    }
  }

  return Object.freeze({ loadSubjects, saveSubjects });
})();
