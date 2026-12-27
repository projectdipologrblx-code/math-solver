import { arithmeticModule } from "./arithmetic.js";
import { percentageModule } from "./percentages.js";
import { statisticsModule } from "./statistics.js";

// Add new topic modules here. Each module exports solve(input) and returns
// a result object or null when it does not recognize the question.
export const modules = [
  percentageModule,
  statisticsModule,
  arithmeticModule
];
