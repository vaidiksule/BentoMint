"""Builds the Smallshout pages in /creators/. Run: python3 tools/build_creators.py"""
import json, math, random, re
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent; OUT=ROOT/'creators'; B='https://bentomint.dev/creators/'; MAIL='vaidiksule@gmail.com'

# ---------- the village: 25 houses, one per creator ----------
WALL=['#c98a73','#d9b083','#8fa3b8','#b77f8d','#7f9a94','#cfc3b4']; ROOF=['#3d3a5c','#5a3a4e','#2f4a66','#6b4350']
def shade(h,f): return '#'+''.join(f'{max(0,min(255,int(int(h[i:i+2],16)*f))):02x}' for i in (1,3,5))
def house(n,x,y,s,r,lit):
    w=r.choice([58,66,76]); h=r.choice([46,56,70]); wall=WALL[n%6]; roof=ROOF[(n*3+n//6)%4]; g=r.choice([26,32,38]); tall=h>60
    o=[f'<g class="h{" on" if lit else ""}" data-n="{n}" transform="translate({x:.0f} {y:.0f}) scale({s})">']
    o.append('<g class="sig" fill="none" stroke="#ffe08a" stroke-width="3.5" stroke-linecap="round">'+''.join(f'<path d="M{w*.28-k} {-h-g-22-k*.55}a{k*1.42:.0f} {k*1.42:.0f} 0 0 1 {2*k} 0"/>' for k in (10,19,28))+'</g>')
    o.append(f'<path d="M{w*.28} {-h-6}V{-h-g-14}M{w*.28-9} {-h-g-6}h18M{w*.28-6} {-h-g-12}h12" stroke="#22304f" stroke-width="2.4"/>')
    o.append(f'<rect x="{-w*.36}" y="{-h-g+2}" width="10" height="{g}" fill="{shade(wall,.62)}"/>')
    o.append(f'<path d="M{-w/2} 12V{-h}L0 {-h-g}L{w/2} {-h}V12Z" fill="{wall}"/><path d="M0 {-h-g}L{w/2} {-h}V12H{w*.12}V{-h-g*.76}Z" fill="{shade(wall,.8)}" opacity=".75"/>')
    o.append(f'<path d="M{-w/2-8} {-h+5}L0 {-h-g-5}L{w/2+8} {-h+5}L{w/2+3} {-h+10}L0 {-h-g+6}L{-w/2-3} {-h+10}Z" fill="{roof}"/>')
    ws=[(-w*.3,-h+8),(w*.08,-h+8)]+([(-w*.3,-h+38)] if tall else [])
    for a,b in ws:
        o.append(f'<rect class="glow" x="{a-9:.1f}" y="{b-9}" width="35" height="38" rx="14" fill="#ffd45e"/><rect class="w" x="{a:.1f}" y="{b}" width="17" height="20" rx="1.5"/><path d="M{a+8.5:.1f} {b}v20M{a:.1f} {b+10}h17" stroke="{shade(wall,.5)}" stroke-width="1.8"/>')
    o.append(f'<path d="M{w*.12:.1f} 12V-12a7 7 0 0 1 14 0V12Z" fill="{shade(roof,.8)}"/></g>'); return ''.join(o)
def hill(f,c,extra=''): return '<path d="M0 1000V'+' '.join(('' if i==0 else 'L')+(f'{f(0):.0f}' if i==0 else f'{x} {f(x):.0f}') for i,x in enumerate(range(0,1601,20)))+f'V1000Z" fill="{c}" {extra}/>'
def fir(x,y,s,c):
    return f'<g transform="translate({x:.0f} {y:.0f}) scale({s:.2f})"><path d="M-3 0h6v10h-6z" fill="#1a2433"/><path d="M0 -92L17 -56H9L25 -26H13L32 4H-32L-13 -26H-25L-9 -56H-17Z" fill="{c}"/><path d="M0 -92L17 -56H9L25 -26H13L32 4H4Z" fill="#0a1c2c" opacity=".22"/></g>'
def bush(x,y,s,c): return f'<g transform="translate({x:.0f} {y:.0f}) scale({s:.2f})" fill="{c}"><circle cx="-15" cy="-10" r="17"/><circle cx="5" cy="-20" r="21"/><circle cx="22" cy="-8" r="15"/></g>'
def cloud(x,y,s,o): return f'<path transform="translate({x} {y}) scale({s})" opacity="{o}" d="M0 0c14-3 20-24 44-24 10-22 48-26 62-4 18-12 44-4 46 14 22-4 40 4 52 14 20 0 34 3 44 10H-40c8-7 22-10 40-10Z" fill="#fff"/>'
A=lambda x:672+34*math.sin(x/230+.6)+16*math.sin(x/90)
M=lambda x:772+38*math.sin(x/260+2.6)+10*math.sin(x/80)
F=lambda x:884+34*math.cos((x-800)/300)*-1+8*math.sin(x/70)
def scene(lit_all=False,cls='scene',sky=True):
    r=random.Random(11); o=[f'<svg class="{cls}" viewBox="0 {0 if sky else 470} 1600 {1000 if sky else 530}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">']
    o.append('<defs><linearGradient id="sky" x2="0" y2="1"><stop offset="0" stop-color="#17366b"/><stop offset=".32" stop-color="#2f5c98"/><stop offset=".5" stop-color="#7d95bd"/><stop offset=".6" stop-color="#e3a9a0"/><stop offset=".68" stop-color="#f9d2a0"/></linearGradient></defs>')
    if lit_all: o.append('<style>.sig{opacity:.9}.glow{opacity:.34}.w{fill:#ffe08a}</style>')
    o.append('<rect width="1600" height="1000" fill="url(#sky)"/>')
    for _ in range(60):
        sx,sy=r.randrange(1600),r.randrange(300)
        if 420<sx<1180 and sy>90: continue
        o.append(f'<circle cx="{sx}" cy="{sy}" r="{r.choice([1,1.3,1.8])}" fill="#fff" opacity="{r.choice([.35,.6,.8])}"/>')
    for c in [(90,300,1.25,.16),(1180,250,1.4,.15),(1330,430,.95,.3),(-40,470,1.1,.26),(560,520,.8,.24)]: o.append(cloud(*c))
    # mountains with a lit side
    for bx,by,wd,ht,c in [(140,640,330,190,'#6f7fa8'),(1440,640,380,230,'#6f7fa8'),(430,650,300,120,'#8b8eb0'),(1130,650,330,140,'#8b8eb0'),(770,650,300,95,'#9d97b3')]:
        o.append(f'<path d="M{bx-wd} {by+60}L{bx-wd*.35} {by-ht*.62}L{bx-wd*.2} {by-ht*.55}L{bx} {by-ht}L{bx+wd*.25} {by-ht*.6}L{bx+wd*.4} {by-ht*.66}L{bx+wd} {by+60}Z" fill="{c}"/><path d="M{bx} {by-ht}L{bx+wd*.25} {by-ht*.6}L{bx+wd*.4} {by-ht*.66}L{bx+wd} {by+60}H{bx+wd*.1}L{bx+wd*.12} {by-ht*.4}Z" fill="#f2b7a0" opacity=".22"/>')
    n=0
    def row(f,cnt,s,x0,x1,treec,tn):
        nonlocal n
        gap=(x1-x0)/(cnt-1); items=[]
        for _ in range(tn):
            x=r.randrange(0,1600); items.append((f(x)-4+r.random()*8,'t',x))
        for i in range(cnt):
            x=x0+gap*i+r.uniform(-.14,.14)*gap; items.append((f(x)+2,'h',x))
        for y,k,x in sorted(items):
            if k=='t': o.append(fir(x,y,s*r.uniform(.6,1),treec) if r.random()<.72 else bush(x,y+5,s*.9,treec))
            else: o.append(house(n,x,y,s,r,lit_all)); n+=1
    o.append(hill(A,'#4f7f86')); row(A,9,.66,90,1520,'#33626f',34); o.append(hill(lambda x:A(x)+26,'#467681'))
    o.append(hill(M,'#356673')); row(M,9,.9,50,1560,'#234c5e',26); o.append(hill(lambda x:M(x)+28,'#2d5a69'))
    o.append(hill(F,'#204856')); row(F,7,1.18,110,1490,'#173a49',14); o.append(hill(lambda x:F(x)+34,'#173a49'))
    o.append(hill(lambda x:962-30*abs((x-800)/800)**2+5*math.sin(x/40),'#0f2b3a'))
    for x,s in [(-5,2.5),(75,1.8),(165,1.25),(1605,2.6),(1520,1.7),(1440,1.2)]: o.append(fir(x,1000,s,'#0f2b3a'))
    o.append('</svg>'); assert n==25; return ''.join(o)

FAQ=[('Why small creators?','They cover narrow topics, so more of their viewers may care about an app like yours. They are also easier to reach than big channels. We look for channels that are still posting and still getting views.'),
('What do I get for $49?','A list of 25 YouTube creators who already cover apps like yours. For each one you get the channel link, the video that shows the match, how recently they posted, and a pitch written for that creator.'),
('Do you contact the creators for me?','No. You send the pitches from your own email or account. They are written to be sent as they are, or edited.'),
('Will they say yes?','Some will not reply, and some will ask for a fee. We cannot promise replies, videos or sales. That is why you see 3 matches before you pay anything.'),
('Is this a subscription?','No. It is $49 once per app. Nothing renews.'),
('Which apps does this work for?','Apps, browser extensions, software and online tools that people search for on YouTube. If we cannot find good matches for yours, we will tell you.')]
SAMPLE=[('Design channel with about 9,000 subscribers','Posted 3 days ago','Made a video on the Chrome extensions they use every day.','Hi, your video on the Chrome extensions you use every day is close to what I make. I built BentoMint. It captures a full web page and puts it in a clean frame, ready for a portfolio or a client. Would you try it on one of your redesign videos? I can give you Pro for free. If it doesn’t earn a place in your workflow, tell me why.'),
('AI and web design channel with about 32,000 subscribers','Posted yesterday','Reviewed a Chrome extension 3 months ago, with a discount code for viewers.','Hi, you show a lot of finished sites on the channel, and each one needs a good screenshot. BentoMint is a Chrome extension that captures the full page and frames it in one go. I’d like to give you Pro for free and set up a discount code for your viewers. Do you take on small tools like this, and what do you charge?'),
('Web design channel with about 186,000 subscribers','Posted yesterday','Made two videos on a similar screenshot tool. One has 219,000 views.','Hi, you’ve covered browser-based mockup tools twice, and people clearly watched. BentoMint starts one step earlier: it takes the full-page capture for you, inside Chrome, then frames it. Could it fit your next tools roundup? I can send Pro access and a one-minute demo, so you can decide quickly.')]

def page(slug,title,desc,body,ld,cls=''):
    url=B+(slug+'/' if slug else ''); p='' if not slug else '../'
    return f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="description" content="{desc}"><link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Smallshout"><meta property="og:title" content="{title}"><meta property="og:description" content="{desc}"><meta property="og:url" content="{url}"><meta property="og:image" content="{B}og.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#17366b"><link rel="icon" href="{p}icon.svg" type="image/svg+xml"><link rel="preload" href="{p}gabarito.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="{p}site.css">
<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False)}</script></head><body class="{cls}"><a class="skip" href="#main">Skip to content</a>
<header><a class="logo" href="{p or './'}"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 30V14L16 5l12 9v16Z" fill="currentColor"/><path d="M11 17h10v9H11z" fill="#ffd45e"/></svg>Smallshout</a><nav aria-label="Main"><a href="{p or ''}#sample">See a sample</a><a href="{p or ''}#price">Price</a><a href="{p or ''}#questions">Questions</a></nav></header>
<main id="main">{body}</main>
<footer><div><p class="logo">Smallshout</p><p>Finds small YouTube creators who already cover apps like yours.</p></div><nav aria-label="Footer"><a href="{p or ''}#sample">See a sample</a><a href="{p or ''}#price">Price</a><a href="{p}privacy/">Privacy policy</a><a href="{p}terms/">Terms</a><a href="mailto:{MAIL}">Contact</a></nav><p class="fine">© 2026 Smallshout, from the maker of <a href="https://bentomint.dev/">BentoMint</a>. Not affiliated with YouTube or any creator.</p></footer>
</body></html>
'''
esc=lambda s:s.replace('&','&amp;')
rows=''.join(f'<li><div class="who"><h3>{a}</h3><p class="fresh">{b}</p><p>{c}</p></div><blockquote><p>{d}</p></blockquote></li>' for a,b,c,d in SAMPLE)
home=f'''<section class="hero">{scene()}<div class="pitch"><h1>25 small YouTubers who already cover apps like yours</h1><p class="sub">Paste your app link. We find the creators and write a pitch for each one. 3 are free, all 25 cost $49 once.</p>
<form id="ask" novalidate><div class="step" data-step="1"><label for="url" class="vh">Your app link</label><div class="bar"><input id="url" name="url" inputmode="url" autocomplete="url" autocapitalize="none" spellcheck="false" placeholder="yourapp.com" aria-describedby="msg"><button type="submit">Find my first 3</button></div></div>
<div class="step" data-step="2" hidden><p class="app"><span id="appname"></span><button type="button" id="back">Change link</button></p><div class="two"><div><label for="who">Who is it for?</label><input id="who" name="who" maxlength="200" placeholder="Freelance designers"></div><div><label for="email">Where should we send them?</label><input id="email" name="email" type="email" autocomplete="email" placeholder="you@yourapp.com" aria-describedby="msg"></div></div><button type="submit" id="send">Send me 3 free matches</button></div>
<div class="step" data-step="3" hidden tabindex="-1"><h2>Request saved</h2><p>We’ll email 3 creators for <strong id="doneapp"></strong> to <strong id="donemail"></strong> within 2 working days, each with a pitch you can send.</p></div>
<p id="msg" role="alert"></p></form></div></section>
<section class="sample" id="sample"><div class="head"><h2>A real sample</h2><p>We ran this for BentoMint, our own screenshot extension. The channels are real and the numbers are from December 25, 2026. We hide the names here. You get names and links.</p></div><ul class="rows">{rows}</ul>
<div class="drop"><h3>We checked seven channels and dropped four</h3><p>Two had not posted a video for a year or more. Two were posting often, but recent videos were getting fewer than 50 views. All four had covered similar tools, so a quick search would have put them on your list.</p></div></section>
<section class="price" id="price"><img src="village.svg" alt="" loading="lazy" width="1600" height="530"><div class="deal"><h2>$49 once for all 25</h2><p>See your 3 free matches first. If they are good, we send you a payment link.</p><ul><li>25 YouTube creators who cover apps like yours</li><li>The video that shows why each one fits</li><li>When they last posted</li><li>A pitch written for each creator</li></ul><a class="btn" href="#url">Get 3 free matches</a></div></section>
<section class="faq" id="questions"><h2>Questions</h2><div>{''.join(f'<details><summary>{q}</summary><p>{a}</p></details>' for q,a in FAQ)}</div></section><script src="app.js" defer></script>'''
org={"@type":"Organization","@id":B+"#org","name":"Smallshout","url":B,"email":MAIL}
T='Find small YouTube creators for your app | Smallshout'; D='Paste your app link and get small YouTube creators who already cover apps like yours, with a pitch written for each. 3 matches free, 25 for $49 once.'
(OUT/'index.html').write_text(page('',T,D,home,{"@context":"https://schema.org","@graph":[org,{"@type":"WebSite","name":"Smallshout","url":B},{"@type":"Service","name":"YouTube creator matching for apps","description":D,"provider":{"@id":B+"#org"},"offers":{"@type":"Offer","price":"49","priceCurrency":"USD","description":"25 matched creators with a pitch for each, one-time"}},{"@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in FAQ]}]},'home'))
def doc(slug,name,desc,html):
    (OUT/slug).mkdir(exist_ok=True)
    (OUT/slug/'index.html').write_text(page(slug,f'{name} | Smallshout',desc,f'<article class="doc"><h1>{name}</h1><p>Last updated December 25, 2026</p>{html}</article>',{"@context":"https://schema.org","@type":"WebPage","name":name,"url":B+slug+'/'}))
doc('privacy','Privacy policy','What Smallshout collects, why, and how to have it deleted.',f'''
<h2>What we collect</h2><p>When you ask for matches we save your app link, your email address, what you tell us about your audience, and the date. We use them to find your matches, email them to you and offer you the full list. We do not sell them.</p>
<h2>Creators</h2><p>We look at public YouTube channel information, such as channel names, video titles, view counts and posting dates. If you are a creator and do not want to appear in our lists, email us and we will leave you out.</p>
<h2>Companies that help run this site</h2><ul><li>GitHub Pages hosts the site and may log technical data such as your IP address.</li><li>Supabase stores requests on servers in Sydney, Australia.</li></ul>
<h2>Cookies and tracking</h2><p>These pages set no cookies and have no analytics or advertising trackers.</p>
<h2>Your choices</h2><p>To see, correct or delete what we hold about you, email <a href="mailto:{MAIL}">{MAIL}</a>.</p>
<h2>Children</h2><p>This service is for people running a business and is not meant for children.</p>
<h2>Other products</h2><p>This policy covers the Smallshout pages only. The BentoMint extension has <a href="/privacy.html">its own policy</a>.</p>''')
doc('terms','Terms','The terms for using Smallshout and buying a list.',f'''
<h2>What the service is</h2><p>Smallshout researches public YouTube channels and gives you a list of creators who appear to cover apps like yours, with a draft pitch for each.</p>
<h2>What we do not promise</h2><p>Creators decide for themselves. We do not promise replies, videos, views or sales, and we do not represent any creator. Channel numbers change, so they are correct only for the date shown.</p>
<h2>Price</h2><p>The first 3 matches for an app are free. The full list of 25 costs $49, paid once. You see your 3 matches before you are asked to pay.</p>
<h2>Using your list</h2><p>Contact creators personally and politely, follow the email and advertising laws that apply to you, and do not resell the list. If you pay a creator or give them something free, they usually need to tell their viewers.</p>
<h2>Contact</h2><p>Questions or problems with an order: <a href="mailto:{MAIL}">{MAIL}</a>.</p>''')
(OUT/'village.svg').write_text(scene(True,'v',False))
(OUT/'icon.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#17366b"/><path d="M6 27V14l10-8 10 8v13Z" fill="#fff"/><path d="M11 16h10v8H11z" fill="#ffd45e"/></svg>')
print('built',len(home))
