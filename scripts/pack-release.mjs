#!/usr/bin/env node
// 构建并整理发布产物到 dist/：
//   dist/dsh-raccoon-connect-<version>.tgz   —— npm 安装包（pnpm pack 生成）
//   dist/dsh-raccoon-connect/                —— 可上传/可检查的完整源码与清单目录
//   dist/index.json                          —— 插件市场索引（market/index.json）
//   dist/MANIFEST.json                       —— 本次产物的文件清单与大小
// 用法：node scripts/pack-release.mjs（或 npm run build / pnpm run build）

import { spawnSync } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const dist = join(root, 'dist')
const name = pkg.name
const version = pkg.version
// 作用域包名 @scope/name 在 pnpm pack 时会生成 scope-name-version.tgz
// 统一转换：去掉 @，把 / 换成 -
const tgzSafeName = name.replace(/^@/, '').replace(/\//g, '-')
const tgzName = `${tgzSafeName}-${version}.tgz`

// 1. 清理并创建 dist/
rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })

// 2. 找到 pnpm（优先 DSH 自带运行时，其次 PATH）
function findPnpm() {
  const home = homedir()
  const candidates = [
    process.env.DSH_PNPM,
    join(home, '.dsh', 'dsh-runtimes', 'dsh-primary-runtime', 'dependencies', 'pnpm', 'bin', 'pnpm.mjs'),
  ].filter(Boolean)
  for (const c of candidates) if (existsSync(c)) return { cmd: process.execPath, prefix: [c] }
  const probe = spawnSync('pnpm', ['--version'], { stdio: 'ignore' })
  if (probe.status === 0) return { cmd: 'pnpm', prefix: [] }
  return null
}

const pnpm = findPnpm()
if (!pnpm) {
  console.error('找不到 pnpm：请设置环境变量 DSH_PNPM 指向 pnpm.mjs，或安装 pnpm 后再运行。')
  process.exit(1)
}

// 3. 用 pnpm pack 生成 tgz 到 dist/
//    node 直跑 pnpm.mjs 时不需要 shell；只有走 PATH 里的 pnpm 命令才在 Windows 上包一层 cmd
const packArgs = [...pnpm.prefix, 'pack', '--pack-destination', dist]
const pack = spawnSync(pnpm.cmd, packArgs, {
  cwd: root,
  encoding: 'utf8',
  shell: pnpm.cmd === 'pnpm' && process.platform === 'win32',
})
if (pack.status !== 0) {
  console.error(pack.stdout || '')
  console.error(pack.stderr || '')
  console.error('pnpm pack 失败。')
  process.exit(pack.status ?? 1)
}
const tgzPath = join(dist, tgzName)
if (!existsSync(tgzPath)) {
  console.error(`打包完成但未找到预期产物：${tgzPath}`)
  process.exit(1)
}

// 4. 复制完整源码与清单目录（含 package.json / cordis.patch.yml / market/index.json）
const stage = join(dist, name)
const entries = [
  'package.json',
  'cordis.patch.yml',
  'client.js',
  'lib',
  'assets',
  'locale',
  'docs',
  'market',
  'scripts',
  'README.md',
  'PRIVACY.md',
  'RELEASE_NOTES.md',
  'LICENSE',
]
mkdirSync(stage, { recursive: true })
for (const entry of entries) {
  const src = join(root, entry)
  if (!existsSync(src)) {
    console.error(`缺少发布文件/目录：${entry}`)
    process.exit(1)
  }
  cpSync(src, join(stage, entry), { recursive: true })
}

// 5. 生成市场索引副本（dist/index.json）与产物清单（dist/MANIFEST.json）
cpSync(join(root, 'market', 'index.json'), join(dist, 'index.json'))

function walkFiles(dir) {
  const out = []
  for (const entry of readdirSync(dir).sort()) {
    const full = join(dir, entry)
    const st = statSync(full)
    if (st.isDirectory()) out.push(...walkFiles(full))
    else out.push(full)
  }
  return out
}

const files = walkFiles(dist).map((file) => {
  const rel = relative(dist, file).replaceAll('\\', '/')
  const buf = readFileSync(file)
  return {
    path: rel,
    bytes: buf.length,
    sha256: createHash('sha256').update(buf).digest('hex'),
  }
})
const manifest = {
  name,
  version,
  builtAt: new Date().toISOString(),
  node: process.version,
  artifacts: {
    tarball: tgzName,
    sourceDir: `${name}/`,
    marketIndex: 'index.json',
  },
  files,
}
writeFileSync(join(dist, 'MANIFEST.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8')

// 6. 自检：关键清单文件都在 dist 中
const required = [
  tgzName,
  `${name}/package.json`,
  `${name}/cordis.patch.yml`,
  `${name}/client.js`,
  `${name}/lib/index.js`,
  `${name}/market/index.json`,
  'index.json',
  'MANIFEST.json',
]
for (const rel of required) {
  if (!existsSync(join(dist, rel))) {
    console.error(`构建自检失败：缺少 ${rel}`)
    process.exit(1)
  }
}

console.log(`构建成功：${name}@${version}`)
console.log(`  安装包：dist/${tgzName}`)
console.log(`  源码目录：dist/${name}/（${entries.length} 项）`)
console.log(`  市场索引：dist/index.json`)
console.log(`  产物清单：dist/MANIFEST.json（共 ${files.length + 1} 个文件）`)
