const format = value => {
  if (!Number.isFinite(value)) throw new Error("The result is outside the supported numerical range.");
  return Number(value.toPrecision(12)).toString();
};

export const statisticsModule = {
  name: "Basic statistics",
  solve(input) {
    const match = input.trim().match(/^(?:find the )?(?:mean|average) of\s+(.+?)\??$/i);
    if (!match) return null;
    const values = match[1].split(/[\s,]+/).filter(Boolean).map(Number);
    if (!values.length || values.some(value => !Number.isFinite(value))) {
      throw new Error("Enter a list of numbers separated by commas or spaces.");
    }
    const sum = values.reduce((total, value) => total + value, 0);
    const mean = sum / values.length;
    return {
      answer: format(mean),
      engine: "JavaScript",
      steps: [
        `Add the values: ${values.join(" + ")} = ${format(sum)}.`,
        `Divide the sum by ${values.length} values.`,
        `Mean = ${format(mean)}.`
      ]
    };
  }
};
