// One challenge: a spec, a broken solution, a fix that only sounds right, a real fix, and test inputs.
// The real fix also says what the right answer is, so no answer is written by hand.
export const c = (id, task, [buggy, fake, real], cases) => ({ id, task, buggy, fake, real, cases });
export const source = (ch, fn = ch.buggy) => `// ${ch.task}\nexport const solve = ${fn.toString()};\n`;
export const level = (number, area, list) => list.map((ch) => ({ ...ch, level: number, area }));
