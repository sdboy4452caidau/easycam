#!/usr/bin/env python3
# EasyCAM build: concatenate the source scripts into app.core.js (needed at start) and app.lazy.js (pages loaded after the first paint), then minify with esbuild.
import re, subprocess, sys, os
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..')
src = open('index.src.html').read()
files = re.findall(r'<script src="([^"]+\.js)"></script>', src)
files = [f for f in files if not f.startswith('http')]
LAZY = ['nest2.js', 'nest3.js', 'grind.js', 'grind2.js', 'edm.js', 'edm3d.js', 'edm2.js', 'calc.js', 'guideart.js', 'guide.js', 'guide2.js', 'fusion_py.js', 'fusion.js']
core = [f for f in files if f not in LAZY]; lazy = [f for f in files if f in LAZY]
def cat(lst):
    out = ['"use strict";']
    for f in lst:
        code = open(f).read()
        out.append(f'\n// ==== {f} ====\n' + code + '\n;')
    return '\n'.join(out)
open('app.core.js', 'w').write(cat(core)); open('app.lazy.js', 'w').write(cat(lazy) + '\nwindow.dispatchEvent(new Event("easycam:lazy"));\n')
esb = '/opt/npm-tools/node_modules/.bin/esbuild'
for n in ['app.core', 'app.lazy']:
    r = subprocess.run([esb, n + '.js', '--minify', '--target=es2020', '--legal-comments=none', '--charset=utf8', '--log-level=warning', '--outfile=' + n + '.min.js'], capture_output=True)
    if r.returncode: print(r.stderr.decode('utf8','replace')[:3000]); sys.exit(1)
    if r.stderr.strip(): print(r.stderr.decode('utf8','replace')[:2000])
    os.remove(n + '.js')
# index.html: CDN scripts + core bundle + lazy loader
head = src[:src.index('<script src="icons.js">')]
tail = src[src.index('<script src="appx.js"></script>') + len('<script src="appx.js"></script>'):]
loader = '''<script src="app.core.min.js"></script>
<script>window.LAZY={done:false,p:null,load(){return this.p||(this.p=new Promise(ok=>{const s=document.createElement('script');s.src='app.lazy.min.js';s.onload=()=>{this.done=true;ok(true)};s.onerror=()=>ok(false);document.head.appendChild(s)}))}};addEventListener('load',()=>setTimeout(()=>LAZY.load(),350));</script>'''
ver0 = re.search(r"version: '([\d.]+)'", open('appx.js').read()).group(1); build0 = re.search(r"build: '([\d.]+)'", open('appx.js').read()).group(1)
loader = loader.replace('app.core.min.js"', 'app.core.min.js?v=' + ver0 + '"').replace("s.src='app.lazy.min.js'", "s.src='app.lazy.min.js?v=" + ver0 + "'")
open('index.html', 'w').write(head + loader + tail)
open('version.json', 'w').write(__import__('json').dumps({'version': ver0, 'build': build0}))
sw = open('sw.js').read(); assets = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './app.core.min.js', './app.lazy.min.js']
ver = re.search(r"version: '([\d.]+)'", open('appx.js').read()).group(1)
sw = re.sub(r"const ASSETS = \[.*?\];", "const ASSETS = " + __import__('json').dumps(assets) + ";", sw, flags=re.S); sw = re.sub(r"easycam-v[\d.]+", "easycam-v" + ver, sw); open('sw.js', 'w').write(sw)
print('core', len(core), 'files', os.path.getsize('app.core.min.js'), 'bytes · lazy', len(lazy), 'files', os.path.getsize('app.lazy.min.js'), 'bytes')
