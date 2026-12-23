#!/usr/bin/env python3
"""Pictures for the preset gallery: python3 tools/thumbs.py [--all] [file ...]

Opens Entoptica in headless Chrome and saves thumbs/<preset>.jpg (240 x 150) for every preset, drawn on the built-in picture. Makes only the missing ones; --all redoes them. Needs: pip install playwright pillow,
and Google Chrome (set CHROME to its path). Run it after adding a preset.
"""
import base64, functools, http.server, io, os, sys, threading, time
from playwright.sync_api import sync_playwright
from PIL import Image
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); out = os.path.join(root, 'thumbs'); os.makedirs(out, exist_ok=True)
only = [a for a in sys.argv[1:] if a != '--all']
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=root)); threading.Thread(target=srv.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{srv.server_port}/'
SHOT = """(name) => { const p = entoptica.pic, P = p.named(name), slow = P.rd_on || P.py_on, s = p.makeSim(P, 480, 300, true), c = document.createElement('canvas');
  entoptica.time = 1.3; for (let i = 0; i < (slow ? 180 : P.fb_amt > 0 ? 70 : 2); i++) p.stepSim(s, 1 / 60);
  p.drawSim(s, c); p.freeSim(s); entoptica.trimComposers(2); return c.toDataURL('image/png').split(',')[1]; }"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    g = b.new_page(viewport={'width': 320, 'height': 240}); g.set_default_timeout(300000)
    g.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'blob:', 'data:')) else r.abort())
    g.add_init_script("window.requestAnimationFrame = (f) => String(f).includes('this.frame(') ? 0 : setTimeout(() => f(performance.now()), 16)")   # no live drawing meanwhile
    g.goto(url); g.wait_for_function('window.entoptica && entoptica.pic')
    for id, file in g.evaluate('async () => { const m = await import("/ui/onpicture.js"), q = await import("/engine/params.js"); return Object.keys(q.PRESETS).map((n) => [n, m.fileOf(n)]); }'):
        to = f'{out}/{file}.jpg'
        if (only and file not in only) or (os.path.exists(to) and not only and '--all' not in sys.argv): continue
        t = time.time(); im = Image.open(io.BytesIO(base64.b64decode(g.evaluate(SHOT, id)))).convert('RGB').resize((240, 150), Image.LANCZOS)
        im.save(to, quality=82, optimize=True, progressive=True); print(file, f'{time.time() - t:.1f}s', flush=True)
    b.close()
