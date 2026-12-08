const Grading = (() => {
  const ABSOLUTE_CUTOFFS = Object.freeze({
    S: 91,
    A: 81,
    B: 71,
    C: 61,
    D: 51,
    E: 40
  });

  function isBlank(value) {
    return value === null || value === undefined || String(value).trim() === "";
  }

  function getGradeCutoffs(type, average, standardDeviation) {
    if (type !== "Relative") {
      return Object.keys(ABSOLUTE_CUTOFFS).map((grade) => ({
        grade,
        minimumTotal: ABSOLUTE_CUTOFFS[grade],
        estimated: false
      }));
    }

    const estimated = isBlank(average) || isBlank(standardDeviation);
    const avg = isBlank(average) ? 65 : Number(average);
    const sd = isBlank(standardDeviation) ? 10 : Number(standardDeviation);
    const relativeCutoffs = {
      S: 91,
      A: Math.ceil(avg + 0.6 * sd),
      B: Math.ceil(avg - 0.25 * sd),
      C: Math.ceil(avg - 1.05 * sd),
      D: Math.ceil(avg - 1.5 * sd),
      E: 40
    };

    return Object.keys(relativeCutoffs).map((grade) => ({
      grade,
      minimumTotal: relativeCutoffs[grade],
      estimated: estimated && grade !== "S" && grade !== "E"
    }));
  }

  function getRequiredMarks(internalMarks, minimumTotal) {
    const requiredOutOf50 = Math.max(minimumTotal - internalMarks, 20);
    return {
      possible: requiredOutOf50 <= 50,
      requiredOutOf50,
      requiredOutOf100: requiredOutOf50 * 2
    };
  }

  function isGradePossible(internalMarks, minimumTotal) {
    return internalMarks + 50 >= minimumTotal;
  }

  return Object.freeze({
    getGradeCutoffs,
    getRequiredMarks,
    isGradePossible
  });
})();
