"""Makes a copy of the site that opens from a folder, with no server. Run: python3 tools/make_preview.py OUT"""
import re,shutil,sys
from pathlib import Path
R=Path(__file__).resolve().parent.parent;O=Path(sys.argv[1]);shutil.rmtree(O,ignore_errors=True);O.mkdir(parents=True)
shutil.copytree(R/'site',O/'site')
for f in [R/'index.html']+[p for d in('for','guides','blog','tools/youtube-sponsorship-calculator','privacy','terms') for p in (R/d).rglob('index.html')]:
    r=f.relative_to(R);up='../'*(len(r.parts)-1);s=f.read_text()
    def fix(m):
        a,u=m[1],m[2]
        if u.startswith('/'):return m[0]
        path,h=(u.split('#')+[''])[:2] if '#' in u else (u,'');h='#'+h if h else ''
        if path.startswith(('screenshots','privacy.html')):return f'{a}="https://bentomint.dev/{u}"'
        path=path.split('?')[0]
        if path=='' or path.endswith('/'):path+='index.html'
        return f'{a}="{up}{path}{h}"'
    s=re.sub(r'(href|src|srcset)="/([^"]*)"',fix,s).replace('type="module"','defer').replace(' crossorigin','')
    q=O/r;q.parent.mkdir(parents=True,exist_ok=True);q.write_text(s)
j=O/'site/app.js';j.write_text('(()=>{'+j.read_text().replace("ART='/site/art/'","ART='site/art/'")+'})()')
