"""Draws site/og/*.jpg, one share picture per page, from tools/og.json (written by build_site.py). Needs Playwright and Chrome.
Run: python3 tools/build_site.py && python3 tools/make_og.py"""
import json,re,html,io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parent.parent; O=R/'site/og'; O.mkdir(exist_ok=True)
MARK=re.search(r"^MARK='(.*)'$",(R/'tools/build_site.py').read_text(),re.M)[1]; U=(R/'site').as_uri()
KIND={'blog':'Blog','guides':'Free guide','for':'By kind of app','tools':'Free tool'}
page=lambda t,k:f'''<meta charset=utf-8><style>@font-face{{font-family:I;src:url({U}/inter.woff2);font-weight:400 700}}*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;overflow:hidden;position:relative;background:#262b73;color:#fff;font-family:I}}.b{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 100%}}.s{{position:absolute;inset:0;background:linear-gradient(90deg,#1b1f5ef2,#1b1f5ec4 55%,#1b1f5e26 88%)}}.g{{position:absolute;left:62px;top:52px;display:flex;gap:14px;align-items:center;font-weight:700;font-size:36px;letter-spacing:-.04em}}.g svg{{width:60px;height:46px}}h1{{position:absolute;left:62px;top:150px;width:860px;height:350px;display:flex;align-items:center;font-weight:700;letter-spacing:-.045em;line-height:1.02;text-wrap:balance}}p{{position:absolute;left:62px;bottom:52px;font-weight:600;font-size:27px;letter-spacing:-.02em;background:#ffc646;color:#15173a;padding:9px 22px;border-radius:26px}}.f{{position:absolute;right:70px;top:190px;width:210px}}.l{{position:absolute;right:-40px;bottom:-70px;width:430px}}</style><img class=b src="{U}/art/valley.webp"><div class=s></div><img class=l src="{U}/art/right.webp"><img class=f src="{U}/art/bird.webp"><div class=g>{MARK}BentoMint</div><h1><span>{re.sub(r"(\d+-\w+)",r"<span style=white-space:nowrap>\1</span>",html.escape(html.unescape(t)))}</span></h1><p>{k}</p>'''
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--allow-file-access-from-files']);c=b.new_page(viewport={'width':1200,'height':630});f=R/'tools/_og.html'
    for k,t in json.loads((R/'tools/og.json').read_text()):
        f.write_text(page(t,KIND.get(k.split('--')[0],'bentomint.dev') if '--' in k else 'bentomint.dev'));c.goto(f.as_uri());c.wait_for_load_state('networkidle')
        c.evaluate("async()=>{await document.fonts.ready;const h=document.querySelector('h1');let s=92;do{h.style.fontSize=s+'px';s-=2}while(h.firstElementChild.offsetHeight>345&&s>40)}")
        Image.open(io.BytesIO(c.screenshot())).convert('RGB').save(O/f'{k}.jpg',quality=80,optimize=True)
    f.unlink();b.close()
print(len(list(O.glob('*.jpg'))),'pictures')
