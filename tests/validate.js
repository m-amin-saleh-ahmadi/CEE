const fs = require("node:fs");
const questions = JSON.parse(fs.readFileSync("data/questions.json", "utf8"));
if (!Array.isArray(questions) || questions.length === 0) throw new Error("Question bank is empty");
const ids = new Set();
for (const q of questions) {
  if (!q.id || ids.has(q.id)) throw new Error("Missing or duplicate question id: " + q.id);
  ids.add(q.id);
  if (!q.discipline || !q.topic || !q.question || !q.solution) throw new Error("Missing required question fields: " + q.id);
  if (!Array.isArray(q.options) || q.options.length !== 4) throw new Error("Each question must have four options: " + q.id);
  if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) throw new Error("Invalid correct-answer index: " + q.id);
  for (const option of q.options) {
    if (!option.text || !option.explanation) throw new Error("Each option needs text and an explanation: " + q.id);
  }
}
for (const path of ["index.html", "assets/style.css", "assets/app.js", "data/questions.json"]) {
  if (!fs.existsSync(path) || fs.statSync(path).size === 0) throw new Error("Missing site file: " + path);
}
console.log("NEB validation passed: " + questions.length + " questions, four options and explanations per question.");
