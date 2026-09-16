const fs = require('node:fs');
const vm = require('node:vm');

const context = { ASR: {} };
context.window = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync('dist/js/questions.js', 'utf8'), context);

const lines = [
  'BANK SOALAN ARABIC SPEED RACER — SEMAKAN BAHASA ARAB',
  'TOPIK: الإيمان، الوضوء، الغسل، الصلاة',
  'TAHAP: MUDAH',
  'JUMLAH: 100 SOALAN',
  'FORMAT: 10 PERMAINAN × 10 SOALAN',
  ''
];

for (const question of context.ASR.Questions) {
  if (question.number === 1) {
    lines.push('='.repeat(50), `PERMAINAN ${question.game}`, '='.repeat(50), '');
  }
  lines.push(`${question.number}. ${question.question}`);
  question.options.forEach((option, index) => lines.push(`${'ABCD'[index]}. ${option}`));
  lines.push(`JAWAPAN: ${'ABCD'[question.correctAnswer]}`, '');
}

fs.writeFileSync('content/question-bank-reviewed.txt', `${lines.join('\n')}\n`);
console.log(`Exported ${context.ASR.Questions.length} reviewed questions.`);
