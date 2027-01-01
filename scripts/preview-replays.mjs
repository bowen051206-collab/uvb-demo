// Local, read-only projection of one review archive. Nothing is written to the site.
import {createServer} from 'node:http'
import archiveReader from '../replay-archive.js'
import {readFile, realpath} from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root = await realpath(fileURLToPath(new URL('../', import.meta.url)))
const archive = process.argv[2]
if (!archive) throw Error('Usage: node scripts/preview-replays.mjs <ReviewCurrent.html>')
const page = await readFile(archive, 'utf8')
const snapshot = archiveReader.readArchive(page)
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json','.wav':'audio/wav','.mp3':'audio/mpeg','.zip':'application/zip','.md':'text/plain; charset=utf-8','.py':'text/plain; charset=utf-8'}
const origin = 'http://127.0.0.1:8791'
const prefix = '/uvb-demo/'

const server = createServer(async (req,res) => {
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cross-Origin-Resource-Policy','same-origin')
  res.setHeader('Referrer-Policy','no-referrer')
  const stop = status => { res.writeHead(status); res.end() }
  if (req.headers.host !== new URL(origin).host || req.headers['sec-fetch-site'] === 'cross-site') return stop(403)
  if (!['GET','HEAD'].includes(req.method)) return stop(405)
  try {
    const url = new URL(req.url,origin)
    if (url.pathname === '/favicon.ico') return stop(204)
    if (!url.pathname.startsWith(prefix)) return stop(404)
    const file = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html'
    let body, type
    if (file.startsWith('_preview/')) {
      if (req.headers['sec-fetch-site'] !== 'same-origin' || (req.headers.origin && req.headers.origin !== origin)) return stop(403)
      let obj
      if (file === '_preview/status') obj = {replays:true, cases:true, review:false, budget:false}
      if (file === '_preview/case') {
        const p = url.searchParams
        const q = p.get('question'), arm = p.get('arm')
        if (!/^Q(?:0[1-9]|1\d|2[0-5])$/.test(q) || !/^Q\d{2}C\d{2}(?:-\d+)?$/.test(arm)) return stop(400)
        obj = archiveReader.projectCase(snapshot,q,arm)
      }
      if (file === '_preview/replay') {
        const p = url.searchParams
        const q = p.get('question'), arm = p.get('arm'), model = p.get('model')
        if (!/^Q(?:0[1-9]|1\d|2[0-5])$/.test(q) || !/^Q\d{2}C\d{2}(?:-\d+)?$/.test(arm)) return stop(400)
        obj = archiveReader.projectReplay(snapshot,q,arm,model,{includeClips:p.get('clips')!=='0'})
      }
      if (!obj) return stop(404)
      body = JSON.stringify(obj)
      type = types['.json']
    } else {
      if (!/^(?:[a-z0-9-]+\.(?:html|js|css)|(?:audio|data|examples|packages|standard|templates)\/(?:[\w-]+\/)*[\w.-]+\.(?:wav|mp3|json|md|zip|py))$/i.test(file)) return stop(404)
      const source = await realpath(path.join(root,file))
      if (!source.startsWith(root + path.sep)) return stop(404)
      body = await readFile(source)
      type = types[path.extname(source)]
    }
    res.writeHead(200,{'Content-Type':type,'Content-Length':Buffer.byteLength(body)})
    res.end(req.method === 'HEAD' ? undefined : body)
  } catch { stop(404) }
})
server.listen(8791,'127.0.0.1',() => console.log(origin + prefix))
