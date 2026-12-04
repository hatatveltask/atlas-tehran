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
          return res.end('Method not allowed')
        }
        try {
          if (!env.GITHUB_TOKEN) throw new Error('GITHUB_TOKEN تنظیم نشده است')
          let body = ''
          for await (const chunk of req) body += chunk
          const data = JSON.parse(body)
          const owner = env.GITHUB_OWNER || 'hatatveltask'
          const repo = env.GITHUB_REPO || 'atlas-tehran'
          const branch = env.GITHUB_BRANCH || 'main'
          const path = 'public/data/districts.json'
          const api = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`
          const headers = {
            Authorization: `Bearer ${env.GITHUB_TOKEN}`,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json'
          }
          const old = await fetch(`${api}?ref=${branch}`, { headers })
          const oldFile = old.ok ? await old.json() : null
          const result = await fetch(api, {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              message: 'Update district data',
              content: Buffer.from(JSON.stringify(data, null, 2)).toString('base64'),
              branch,
              ...(oldFile?.sha ? { sha: oldFile.sha } : {})
            })
          })
          if (!result.ok) throw new Error(await result.text())
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true }))
        } catch (error) {
          res.statusCode = 500
          res.end(error.message)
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
