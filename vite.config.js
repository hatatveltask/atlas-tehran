import { defineConfig, loadEnv } from 'vite'

function atlasPublisher(env) {
  return {
    name: 'atlas-tehran-publisher',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const pathname = (req.url || '').split('?')[0]
        if (pathname !== '/__atlas_publish' && pathname !== '/atlas-tehran/__atlas_publish') return next()
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          return res.end(JSON.stringify({ error: 'روش درخواست پشتیبانی نمی‌شود.' }))
        }
        try {
          if (!env.GITHUB_TOKEN) throw new Error('توکن گیت‌هاب تنظیم نشده است. فایل .env.local را طبق راهنما بسازید.')
          let raw = ''
          for await (const chunk of req) {
            raw += chunk
            if (raw.length > 2_000_000) throw new Error('حجم اطلاعات بیش از حد مجاز است.')
          }
          const data = JSON.parse(raw)
          if (!data || !data.districts) throw new Error('ساختار اطلاعات مناطق معتبر نیست.')

          const owner = env.GITHUB_OWNER || 'hatatveltask'
          const repo = env.GITHUB_REPO || 'atlas-tehran'
          const branch = env.GITHUB_BRANCH || 'main'
          const path = 'public/data/districts.json'
          const api = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`
          const headers = {
            'Accept': 'application/vnd.github+json',
            'Authorization': `Bearer ${env.GITHUB_TOKEN}`,
            'X-GitHub-Api-Version': '2022-11-28',
            'Content-Type': 'application/json'
          }

          const current = await fetch(`${api}?ref=${encodeURIComponent(branch)}`, { headers })
          let sha
          if (current.ok) sha = (await current.json()).sha
          else if (current.status !== 404) {
            const detail = await current.json().catch(() => ({}))
            throw new Error(detail.message || `خطا در خواندن فایل از GitHub (${current.status})`)
          }

          const payload = {
            message: 'به‌روزرسانی اطلاعات اطلس تهران از پنل مدیریت',
            content: Buffer.from(JSON.stringify(data, null, 2), 'utf8').toString('base64'),
            branch
          }
          if (sha) payload.sha = sha
          const updated = await fetch(api, { method: 'PUT', headers, body: JSON.stringify(payload) })
          const result = await updated.json().catch(() => ({}))
          if (!updated.ok) throw new Error(result.message || `GitHub تغییرات را نپذیرفت (${updated.status})`)

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: true, commit: result.commit?.html_url || null }))
        } catch (error) {
          res.statusCode = 400
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: error.message || 'خطای نامشخص در انتشار' }))
        }
      })
    }
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    base: '/atlas-tehran/',
    plugins: [atlasPublisher(env)]
  }
})
