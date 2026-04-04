/**
 * Copy ./dist into a temp repo and force-push to branch gh-pages (dist only).
 * Set GITHUB_TOKEN for HTTPS pushes (e.g. CI). Local pushes use your git credentials.
 */
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const os = require('os')

const root = process.cwd()
const dist = path.join(root, 'dist')

function runGit(args, cwd) {
  execFileSync('git', args, { cwd, stdio: 'inherit' })
}

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('Missing dist/index.html — run npm run build first')
  process.exit(1)
}

let remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
  cwd: root,
  encoding: 'utf8',
}).trim()

if (!remote) {
  console.error('No git remote "origin" — add one pointing at your GitHub repo')
  process.exit(1)
}

const token = process.env.GITHUB_TOKEN
if (token && remote.includes('github.com')) {
  if (remote.startsWith('https://github.com/')) {
    remote = `https://x-access-token:${token}@github.com/${remote.slice('https://github.com/'.length)}`
  } else if (remote.startsWith('git@github.com:')) {
    let rest = remote.slice('git@github.com:'.length)
    if (!rest.endsWith('.git')) rest += '.git'
    remote = `https://x-access-token:${token}@github.com/${rest}`
  }
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'slime-ghp-'))

try {
  fs.cpSync(dist, tmp, { recursive: true })
  runGit(['init'], tmp)
  runGit(['checkout', '-b', 'gh-pages'], tmp)
  runGit(['add', '-A'], tmp)
  runGit(
    [
      '-c',
      'user.email=41898282+github-actions[bot]@users.noreply.github.com',
      '-c',
      'user.name=github-actions[bot]',
      'commit',
      '-m',
      'Deploy',
    ],
    tmp,
  )
  execFileSync('git', ['push', '--force', remote, 'HEAD:gh-pages'], {
    cwd: tmp,
    stdio: 'inherit',
  })
  console.log('Published to gh-pages')
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
