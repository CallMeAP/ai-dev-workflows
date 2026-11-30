const tri = t => 1 - Math.abs((((t % 2) + 2) % 2) - 1)
const f = x => Math.max(0, Math.min(7, Math.round(-2.6 + 6 * tri(x / 13 + 0.3) + 3.4 * tri(x / 4.7 + 0.6) + 0.9 * Math.sin(x * 1.9))))
let s = ''
for (let x = 0; x < 160; x++) s += ' ▁▂▃▄▅▆▇'[f(x)]
console.log('|' + s + '|')
