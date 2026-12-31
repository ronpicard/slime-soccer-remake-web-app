/** Fail before a deploy if dist/ would load source files or absolute asset paths. */
const fs = require('fs')
const path = require('path')

const html = fs.readFileSync(path.join('dist', 'index.html'), 'utf8')
if (html.includes('main.tsx')) {
  console.error('dist/index.html still references main.tsx')
  process.exit(1)
}
if (!html.includes('./assets/')) {
  console.error('dist/index.html is missing relative ./assets/ paths')
  process.exit(1)
}
console.log('dist/index.html looks right')
