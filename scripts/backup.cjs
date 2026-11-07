#!/usr/bin/env node
/**
 * 搬石上山 — 数据备份脚本
 *
 * 用法：node scripts/backup.cjs
 *
 * 做什么：
 *   1. 读取项目 .env 里的 Supabase 配置（URL + anon key）
 *   2. 交互输入你的邮箱和密码（密码隐藏输入，不落盘、不出现在命令行里）
 *   3. 登录后把 7 张业务表的数据全部导出（分页拉取，无遗漏）
 *   4. 顺带下载章节里上传的图片（公开 storage 桶）
 *   5. 保存到 backups/backup-<时间戳>/ 目录
 *
 * 要求：Node 18+（内置 fetch），无需安装任何依赖
 */

const fs = require('node:fs')
const path = require('node:path')
const { stdin, stdout } = process

const ROOT = path.resolve(__dirname, '..')

// ============ .env 读取 ============

function loadEnv() {
  const envPath = path.join(ROOT, '.env')
  if (!fs.existsSync(envPath)) {
    console.error(`❌ 找不到 .env 文件：${envPath}`)
    process.exit(1)
  }
  const env = {}
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '')
  }
  return env
}

// ============ 输入读取器 ============
// TTY：逐字符 raw mode，密码不回显、支持退格
// 非 TTY（管道/CI）：降级为一次性读 stdin 按行取

function createRawReader() {
  stdin.setRawMode(true)
  stdin.resume()
  stdin.setEncoding('utf8')
  let resolver = null
  let currentLine = ''
  let echo = false
  let prompt = ''

  stdin.on('data', (chunk) => {
    for (const ch of chunk) {
      if (ch === '\r' || ch === '\n') {
        const line = currentLine
        currentLine = ''
        stdout.write('\n')
        if (resolver) {
          const r = resolver
          resolver = null
          r(line)
        }
      } else if (ch === '\u0003') {
        process.exit(130) // Ctrl+C
      } else if (ch === '\u007f' || ch === '\b') {
        currentLine = currentLine.slice(0, -1)
        if (echo) stdout.write('\b \b')
      } else if (ch >= ' ') {
        currentLine += ch
        if (echo) stdout.write(ch)
      }
    }
  })

  return {
    ask(question, hidden = false) {
      return new Promise((resolve) => {
        echo = !hidden
        prompt = question
        stdout.write(question)
        resolver = resolve
      })
    },
  }
}

function createPipeReader() {
  let lines = []
  try {
    lines = fs.readFileSync(0, 'utf8').split(/\r?\n/)
  } catch { /* 空输入 */ }
  let idx = 0
  return {
    ask(question) {
      stdout.write(question)
      return Promise.resolve((lines[idx++] ?? '').trim())
    },
  }
}

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

// ============ 主流程 ============

async function main() {
  const env = loadEnv()
  const url = env.VITE_SUPABASE_URL
  const anonKey = env.VITE_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    console.error('❌ .env 里缺少 VITE_SUPABASE_URL 或 VITE_SUPABASE_ANON_KEY')
    process.exit(1)
  }

  console.log('')
  console.log('📦 搬石上山 · 数据备份')
  console.log(`项目地址：${url}`)
  console.log('')

  const reader = stdin.isTTY ? createRawReader() : createPipeReader()
  const email = await reader.ask('邮箱：')
  const password = await reader.ask('密码：', true)
  if (!email || !password) {
    console.error('❌ 邮箱和密码不能为空')
    process.exitCode = 1
    return
  }

  // 1. 登录
  console.log('⏳ 正在登录…')
  const loginRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!loginRes.ok) {
    let msg = `HTTP ${loginRes.status}`
    try {
      const err = await loginRes.json()
      msg = err.msg || err.error_description || msg
    } catch { /* ignore */ }
    console.error(`❌ 登录失败：${msg}`)
    process.exitCode = 1
    return
  }
  const { access_token: token, user } = await loginRes.json()
  console.log(`✅ 登录成功：${user.email} (${user.id})`)

  const authHeaders = { apikey: anonKey, Authorization: `Bearer ${token}` }

  // 2. 分页拉取一张表
  async function fetchTable(table) {
    const rows = []
    let from = 0
    const pageSize = 1000
    for (;;) {
      const res = await fetch(`${url}/rest/v1/${table}?select=*`, {
        headers: { ...authHeaders, Range: `${from}-${from + pageSize - 1}` },
      })
      if (!res.ok) {
        throw new Error(`表 ${table} 拉取失败：HTTP ${res.status} ${(await res.text()).slice(0, 300)}`)
      }
      const page = await res.json()
      rows.push(...page)
      if (page.length < pageSize) break
      from += pageSize
    }
    return rows
  }

  // 3. 导出数据
  const TABLES = ['stones', 'quick_notes', 'collections', 'export_logs', 'books', 'chapters', 'stone_categories']
  const data = {}
  const summary = {}
  console.log('⏳ 正在导出数据…')
  for (const table of TABLES) {
    const rows = await fetchTable(table)
    data[table] = rows
    summary[table] = rows.length
    console.log(`   ${table.padEnd(18)} ${String(rows.length).padStart(4)} 行`)
  }

  // 4. 准备备份目录
  const backupDir = path.join(ROOT, 'backups', `backup-${stamp()}`)
  const imagesDir = path.join(backupDir, 'images')
  fs.mkdirSync(imagesDir, { recursive: true })

  // 5. 下载图片（chapters.images 里的公开 URL）
  const imageUrls = [...new Set((data.chapters || []).flatMap((c) => c.images || []))]
    .filter((u) => typeof u === 'string' && u.includes('book-images/'))
  let imageCount = 0
  if (imageUrls.length > 0) {
    console.log('⏳ 正在下载图片…')
    for (const img of imageUrls) {
      const idx = img.indexOf('book-images/')
      const rel = decodeURIComponent(img.slice(idx + 'book-images/'.length))
      const filePath = path.join(imagesDir, ...rel.split('/'))
      try {
        const res = await fetch(img)
        if (!res.ok) {
          console.warn(`   ⚠️ 下载失败 ${rel}（HTTP ${res.status}）`)
          continue
        }
        fs.mkdirSync(path.dirname(filePath), { recursive: true })
        fs.writeFileSync(filePath, Buffer.from(await res.arrayBuffer()))
        imageCount++
      } catch (e) {
        console.warn(`   ⚠️ 下载失败 ${rel}（${e.message}）`)
      }
    }
    console.log(`   ✅ 图片 ${imageCount}/${imageUrls.length} 张已保存`)
  } else {
    console.log('   没有需要下载的图片')
  }

  // 6. 写备份文件
  const meta = {
    backup_time: new Date().toISOString(),
    project_url: url,
    user_email: user.email,
    user_id: user.id,
    row_counts: summary,
    image_count: imageCount,
    notes: '数据来自 Supabase REST API；恢复时需先建表（见 supabase/migrations/）再导入。',
  }
  fs.writeFileSync(path.join(backupDir, 'data.json'), JSON.stringify(data, null, 2), 'utf8')
  fs.writeFileSync(path.join(backupDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8')

  // 7. 汇总
  const sizeKB = (fs.statSync(path.join(backupDir, 'data.json')).size / 1024).toFixed(1)
  console.log('')
  console.log('🎉 备份完成！')
  console.log(`   备份目录：${backupDir}`)
  console.log(`   data.json：${sizeKB} KB · 图片 ${imageCount} 张`)
  console.log('   内容清单：')
  for (const table of TABLES) console.log(`     - ${table}: ${summary[table]} 行`)
}

main().catch((e) => {
  console.error('❌ 备份失败：', e.message)
  process.exitCode = 1
})
