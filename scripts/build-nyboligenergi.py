"""Build the new Boligenergi site from the local source pages. Requires Python and lxml.
Run from any directory after changes to the original copy or these templates.
"""
from pathlib import Path
from html import escape
from copy import deepcopy
import re
from lxml import html

root = Path(__file__).resolve().parents[1]
out = root / 'nyboligenergi'
url = '/nyboligenergi.dk'
source = root / 'boligenergi.dk'
home = html.fromstring((root/'boligenergi/index.html').read_text()).find('.//main')
phone = 'tel:+4540935300'
email = 'mailto:boligenergi@mail.dk'
services = ['facadeisolering','efterisolering','gulvvarme','totalrenovering','asbestarbejde']
# Public paths, original page name, short label and photograph.
pages = {
 'facadeisolering': ('facadeisolering','Facadeisolering','media/2025/05/1.-Under.jpg'),
 'efterisolering': ('efterisolering','Efterisolering','images/isolering-1.jpg'),
 'gulvvarme': ('vi-installerer-gulvvarme','Gulvvarme','images/gulvvarme_card.jpg'),
 'totalrenovering': ('totalrenovering','Totalrenovering','media/2023/09/ringsted_01_2.jpg'),
 'asbestarbejde': ('nedtagning-af-asbesttag','Asbestarbejde','images/autoriseret-asbestarbejde.jpg'),
 'referencer': ('se-et-udvalg-af-vores-referencer','Referencer','media/2024/07/2.-Nu.jpg'),
 'om-os': ('benny-jensen','Om os','images/loft.jpg'),
 'kontakt': ('kontakt-os-isolering-med-boligenergi','Kontakt','images/boligenergi-dk-car.jpg'),
 'prisberegner': ('prisberegner','Prisberegner','images/boligenergi-dk-car.jpg'),
 'facadeisolering-herning': ('facadeisolering-herning','Facadeisolering i Herning','media/2025/05/1.-Under.jpg'),
 'privatliv': ('cookies-og-persondatapolitik','Cookies og persondatapolitik','')
}
def href(slug):
    return url+'/'+slug+'/' if slug else url
def dest(link):
    for k,(old,_,_) in pages.items():
        link=link.replace('/boligenergi.dk/'+old+'/',href(k))
    return link.replace('/boligenergi.dk',url).replace('#Prisberegner','#beregner').replace('#kontakt','')
def txt(e):
    return ' '.join(e.text_content().split())
def photo(slug):
    return '/boligenergi/'+pages[slug][2]
def page(slug):
    return html.fromstring((source/pages[slug][0]/'index.html').read_text()).find('.//main')
icons = {
 'arrow':'M3 12h17m-7-7 7 7-7 7',
 'diagonal':'M5 19 19 5M6 5h13v13',
 'back':'M21 12H4m7-7-7 7 7 7',
 'down':'M6 9l6 6 6-6',
 'close':'M5 5l14 14M5 19 19 5',
 'phone':'M7.6 3H4.4A1.5 1.5 0 0 0 3 4.7 18.3 18.3 0 0 0 19.3 21a1.5 1.5 0 0 0 1.7-1.4v-3.1a1.5 1.5 0 0 0-1.2-1.5l-3.5-.8a1.5 1.5 0 0 0-1.5.5l-1.5 1.6a15 15 0 0 1-5.6-5.6l1.6-1.5a1.5 1.5 0 0 0 .5-1.5L9 4.2A1.5 1.5 0 0 0 7.6 3Z',
 'play':'M6 3.5 20 12 6 20.5Z',
 'plus':'M3 12h18M12 3v18',
 'mail':'M2 5h20v14H2zM2 6l10 7L22 6',
 'calc':'M5 2h14v20H5zM8 6h8v3H8zM9 13h.2M12 13h.2M15 13h.2M9 17h.2M12 17h.2M15 17h.2',
 'move':'M8 8l-4 4 4 4m8-8 4 4-4 4',
 'pin':'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 'expand':'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
}
def icon(i):
    return f'<svg aria-hidden="true" class="i i-{i}" viewBox="0 0 24 24"><path d="{icons[i]}"/></svg>'
def link(slug,label=None,kind='line',arrow='arrow'):
    target=slug if slug.startswith(('tel:','mailto:','#','/')) else href(slug)
    return f'<a class="{kind}" href="{target}">{label or pages[slug][1]}{icon(arrow)}</a>'
def tag(s):
    return f'<div class="tag">{s}</div>'
def brand():
    return f'''<a href="{url}" class="brand" aria-label="Boligenergi – forside">
<svg aria-hidden="true" viewBox="0 0 48 44" fill="currentColor">
<path d="M1 17 24 1l23 16v8L24 9 1 25Z"/>
<path d="M6 25 24 12.5 42 25v17H29V27H19v15H6Z"/>
<path fill="var(--terracotta)" d="m22 28 8-5-.2 16-8 3Z"/></svg>Boligenergi</a>'''
def header(slug):
    def item(k):
        current=' aria-current="page"' if k==slug else ''
        return f'<a href="{href(k)}"{current}>{pages[k][1]}</a>'
    return f'''<a class="skip" href="#indhold">Gå til indhold</a>
<header id="top"><div class="wrap bar">
{brand()}
<nav aria-label="Hovedmenu" id="nav">
<details id="services"><summary>Ydelser{icon("down")}</summary><div class="choices">{''.join(item(k) for k in services)}</div></details>
{''.join(item(k) for k in ['referencer','om-os','prisberegner'])}
</nav>
<div class="reach"><a class="phone" aria-label="Ring på 40 93 53 00" href="{phone}">{icon('phone')}<span>40 93 53 00</span></a>
{link('kontakt','Kontakt os','btn','diagonal')}</div>
<button class="menu" type="button" aria-expanded="false" aria-controls="nav" aria-label="Menu"><span></span><span></span></button>
</div></header>'''
def footer():
    return f'''<footer>
<div class="wrap"><div class="foot-top">{brand()}<a class="up" href="#top">Til toppen {icon('arrow')}</a></div>
<div class="foot-content">
<div class="address"><h3>Boligenergi ApS</h3><p>Vellingvej 18<br>8654 Bryrup</p><p>CVR 35650296</p></div>
<div><h3>Ydelser</h3>{''.join(f'<a href="{href(k)}">{pages[k][1]}</a>' for k in services)}</div>
<div><h3>Boligenergi</h3>{''.join(f'<a href="{href(k)}">{pages[k][1]}</a>' for k in ('om-os','referencer','prisberegner','kontakt'))}</div>
<div class="write"><h3>Kontakt os</h3><a href="{phone}">40 93 53 00</a><a href="{email}">boligenergi@mail.dk</a></div>
</div><div class="legal"><span>© Boligenergi ApS</span><a href="{href("privatliv")}">Cookies og persondatapolitik</a></div></div></footer>
<dialog id="viewer" aria-label="Medievisning">
<button class="dismiss circle" aria-label="Luk">{icon("close")}</button>
<div class="screen"></div>
<div class="viewer-nav"><button class="prev circle" aria-label="Forrige billede">{icon("back")}</button>
<span aria-live="polite"></span><button class="next circle" aria-label="Næste billede">{icon("arrow")}</button></div>
</dialog>'''
def save(slug,body):
    folder=(root/'nyboligenergi.dk'/slug) if slug else out
    folder.mkdir(parents=True,exist_ok=True)
    name=pages[slug][1]+' · Boligenergi' if slug else 'Boligenergi · Isolering og energirenovering i hele Danmark'
    mail_script = '<script src="/nyboligenergi/notification.js?v=3" defer></script>' if slug=='prisberegner' else ''
    connect = "'self' https://api.web3forms.com/submit" if slug=='prisberegner' else "'none'"
    doc=f'''<!doctype html>
<html lang="da">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#9b3319">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src {connect}; form-action 'none'; base-uri 'none'; frame-src 'none'; object-src 'none'">
<title>{name}</title>
<link rel="icon" type="image/svg+xml" href="/nyboligenergi/mark.svg?v=red">
<link rel="preload" href="/nyboligenergi/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/nyboligenergi/design.css?v=quote">
{mail_script}<script src="/nyboligenergi/site.js?v=quote{"4" if slug=="prisberegner" else ""}" defer></script>
</head>
<body class="{slug or 'home'}">{header(slug)}
<main id="indhold">{body}</main>
{footer()}
</body></html>'''
    (folder/'index.html').write_text(re.sub(r'[ \t]+\n','\n',doc)+'\n')
def film(src,label='Se filmen',duration=''):
    extra=f'<small>{duration}</small>' if duration else ''
    return f'<button type="button" class="film" data-film="/boligenergi/videos/{src}"><span>{icon("play")}</span>{label}{extra}</button>'
def hero():
    slides=[
      ('/nyboligenergi/villa.webp','Energioptimering af din bolig','Mere varme.<br>Mindre forbrug.','Vi hjælper dig med at sænke energiforbruget og forbedre komforten i din bolig.','prisberegner','Beregn din pris','Optimer-din-bolig.mp4'),
      (photo('efterisolering'),'Efterisolering','Hold bedre<br>på varmen.','Når dit hus er korrekt isoleret, holder det bedre på varmen om vinteren og beskytter mod overophedning om sommeren.','efterisolering','Læs om efterisolering','Boligenergi.dk_.mp4'),
      (photo('facadeisolering'),'Facadeisolering','En ny facade.<br>Et lunere hjem.','Mens Boligenergi arbejder udenfor, kan du fortsætte din dagligdag indenfor, næsten helt uforstyrret.','facadeisolering','Læs om facadeisolering','Skal-vi-hjaelpe-dig.mp4')]
    body=''
    for i,(src,kicker,title,lead,target,cta,video) in enumerate(slides):
        level='h1' if i==0 else 'h2'
        attr='hidden' if i else ''
        fetch='loading="lazy"' if i else 'fetchpriority="high"'
        body+=f'''<div class="slide" {attr}>
<img class="stage" src="{src}" alt="" {fetch}>
<div class="wrap claim">{tag(kicker)}
<{level}>{title}</{level}>
<p>{lead}</p>
<div class="actions">{link(target,cta,'btn')}{film(video)}</div>
</div></div>'''
    return f'''<section class="hero" aria-label="Boligenergi" aria-roledescription="karrusel">
{body}<div class="wrap control-anchor"><div class="controls">
<div class="counter"><span aria-live="polite">01</span><i></i>03</div>
<button class="circle" aria-label="Forrige slide">{icon('back')}</button><button class="circle" aria-label="Næste slide">{icon('arrow')}</button>
</div></div></section>'''

def facts():
    specs=[
      ('Mere end 50 års erfaring','Tømrerfaglig baggrund siden 1971','<path class="wash" d="M25 14h10v20H25z"/><path d="M3 19 23 5l20 14M8 16v24h30V16M15 40V24h8v16M28 23h5v6h-5zM32 11V6h5v9"/>'),
      ('Hele Danmark','Lokale fagfolk i hele landet','<path class="wash" d="M23 7a10 10 0 0 1 10 10c0 6-10 15-10 15s-10-9-10-15A10 10 0 0 1 23 7"/><path d="M34 16c0 8-11 19-11 19S12 24 12 16a11 11 0 0 1 22 0ZM18.5 16a4.5 4.5 0 1 0 9 0 4.5 4.5 0 1 0-9 0M12 29C0 32 2 41 23 41s23-9 11-12"/>'),
      ('Autoriseret asbestarbejde','Sikker nedtagning i Midtjylland','<circle class="wash" cx="26" cy="21" r="10"/><path d="m23 4 16 6v10c0 11-9 18-16 22C16 38 7 31 7 20V10ZM16 22l5 5 10-11"/>'),
      ('Personlig rådgivning','En uforpligtende snak om din bolig','<path class="wash" d="M17 18h23v14h-5l1 6-8-6H17z"/><path d="M30 25H16L7 32l1-7H4V6h26zM11 13h12M11 18h7M35 16h7v18h-4l1 7-10-7H18v-4"/>')
    ]
    return '<div class="facts"><div class="wrap">'+''.join(f'<div><svg aria-hidden="true" viewBox="0 0 46 46">{i}</svg><div><strong>{a}</strong><span>{b}</span></div></div>' for a,b,i in specs)+'</div></div>'
def compare():
    return f'''<section class="project section"><div class="wrap split">
<div>{tag('Før og efter')}<h2>Facaden fik <br>nyt liv i Vanløse.</h2>
<p>En forbedring af husets isolering kan ske udefra, og samtidig får du en flot facade. Vælg mellem over 285 farver til den sidste finish.</p>
{link('referencer','Se alle referencer','line')}</div>
<div class="comparison">
<img loading="lazy" src="/boligenergi/media/2023/08/2720_01_nu.jpg" alt="Hus i Vanløse efter facadeisolering">
<div class="before"><img loading="lazy" src="/boligenergi/media/2023/08/2720_01_foer.jpg" alt="Vanløse før facadeisolering"></div>
<b>Før</b><b>Efter</b>
<span class="handle">{icon("move")}</span>
<input aria-label="Sammenlign før og efter" type="range" min="0" max="100" value="48">
</div>
</div></section>'''
def overview():
    cards=home.xpath('.//div[@class="wd-card"]')
    rows=''
    for i,k in enumerate(services):
        idx=[1,None,2,0,3][i]
        label=pages[k][1]
        if idx is not None:
            c=cards[idx]
            title=txt(c.find('.//h2'))
            summary=txt(c.find('.//p'))
            img=c.find('.//img').get('src')
        else:
            title=label
            summary='Efterisolering er en af de mest effektive og økonomiske metoder til energioptimering af din bolig.'
            img='/boligenergi/images/loft.jpg'
        if k=='totalrenovering':img=photo(k)
        active='open' if i==0 else ''
        rows+=f'''<details class="service" name="service" {active}><summary><small>0{i+1}</small>{title}{icon("plus")}</summary>
<div><p>{summary}</p>{link(k,'Læs mere')}</div>
<img loading="lazy" src="{img}" alt="{title}"></details>'''
    return f'''<section id="ydelser" class="section wrap">{tag('Vores ydelser')}<h2>Spar energi og penge</h2>
<div class="service-list">{rows}</div></section>'''
def call():
    return f'''<section class="call"><div class="wrap">
<div>{tag('Kontakt Boligenergi')}<h2>Skal vi hjælpe dig med at bo varmere og billigere?</h2>
<p>Kontakt os i dag for en uforpligtende snak om energioptimering af din bolig.</p>
<div class="actions">{link('kontakt','Kontakt os','btn inverse','diagonal')}<a class="phone" href="{phone}">{icon("phone")}40 93 53 00</a></div></div>
<svg viewBox="0 0 450 330" fill="none" stroke="currentColor" aria-hidden="true">
<defs><pattern id="roof" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 0v12"/></pattern><g id="window"><path d="M0 0h44v73H0zM22 0v73M0 24h44M0 49h44M-3 74h50"/></g></defs>
<circle cx="301" cy="131" r="105"/><path d="M7 162 122 42l112 120M12 170 122 55l107 115M122 42h197l111 120H234L122 42Z" fill="url(#roof)"/>
<path d="M27 154v147h184V154m0 147h204V162M0 302h450M0 307h450M43 125V55h30v39M41 55h34v-6H41zM0 162h450M24 290h391M55 302v-10m337 10v-10"/>
<use href="#window" x="100" y="106"/><use href="#window" x="52" y="199"/><use href="#window" x="144" y="199"/><use href="#window" x="240" y="199"/><use href="#window" x="345" y="199"/><path d="M295 295V194h40v101m-45 0h49m-51 4h53"/>
</svg></div></section>'''
# Retain the source text, links and media, replacing layout and WordPress widgets.
def clean(node):
    d=deepcopy(node)
    d.tail=None
    for el in d.xpath('.//*[local-name()="svg"]|.//div[@class="wd-icon"]|.//div[contains(@class,"wp-block-spacer")]'):
        el.drop_tree()
    for el in d.iter():
        kind=el.get('class','')
        keep={}
        if el.tag=='a':
            keep['href']=dest(el.get('href',''))
            if 'wp-block-button__link' in kind:keep['class']='line'
        if el.tag=='img':
            keep={'src':el.get('src'), 'alt':el.get('alt') or el.get('title') or '', 'loading':'lazy'}
            for val in ['srcset','sizes','width','height','title']:
                if el.get(val):keep[val]=el.get(val)
        if el.tag=='video':
            keep={'controls':'','playsinline':'','preload':'metadata','src':el.get('src',''),
                  'poster':photo('facadeisolering' if 'Skal-vi' in el.get('src','') else 'totalrenovering')}
        if el.tag=='figure':
            keep['class']='gallery' if 'wp-block-gallery' in kind else 'media'
        if el.tag=='div' and 'wp-block-buttons' in kind:keep['class']='text-links'
        if el.tag=='section':keep['class']='inline-contact'
        el.attrib.clear()
        el.attrib.update(keep)
    for el in d.xpath('.//div[not(@class)]|.//span'):
        el.drop_tag()
    for fig in d.xpath('.//figure[@class="media"][.//img]')+([d] if d.tag=='figure' and d.get('class')=='media' and d.find('.//img') is not None else []):
        img=fig.find('.//img')
        a=img.getparent()
        if a.tag!='a':
            a=html.Element('a',href=img.get('src'))
            img.getparent().replace(img,a)
            a.append(img)
        a.set('class','zoom')
        a.set('aria-label','Vis billede i fuld størrelse')
    if d.get('class')=='gallery':
        for fig in d.findall('figure'):
            img=fig.find('.//img')
            if img is not None and fig.find('figcaption') is None and img.get('title'):
                caption=html.Element('figcaption')
                caption.text=img.get('title')
                fig.append(caption)
    s=html.tostring(d,encoding='unicode',with_tail=False)
    s=re.sub('[📞📍🔗👉✅💡🔨🔧🌱💰🔥🏠💚🌍💬➡️]','',s)
    s=re.sub(r'\s+',' ',s)
    return s.replace('✓','<br>✓').replace('<p><br>','<p>')
def inner(d):
    return ''.join(clean(e) for e in d if e.tag!='hr' and (txt(e) or e.xpath('.//img|.//video')))
def homebody():
    cols=home.xpath('.//*[@class="entry-content"]/div')
    intro=txt(home.xpath('.//*[@class="hero-section-inner"]/p')[0])
    blocks=''
    for i in [3,1,2]:
        body=clean(cols[i])
        doc=html.fromstring(body)
        fig=doc.find('.//figure')
        if fig is None:continue
        visual=html.tostring(fig,encoding='unicode',with_tail=False)
        fig.drop_tree()
        if i==2:
            for n in doc.xpath('.//h3|.//h2|.//p'):
                if txt(n).startswith(('Skal vi hjælpe dig','Kontakt os i dag')):n.drop_tree()
        target={1:'asbestarbejde',2:'om-os',3:'efterisolering'}[i]
        cta=link(target,'Læs mere om '+pages[target][1].lower()) if i!=3 else link('prisberegner','Beregn din pris på facadeisolering her')
        blocks+=f'<section class="story split"><div>{visual}</div><div class="prose">{html.tostring(doc,encoding="unicode")}{cta}</div></section>'
    # The long film plays in the full-size player directly above this text.
    conclusion=deepcopy(cols[8])
    conclusion.find('.//figure').drop_tree()
    return hero()+facts()+overview()+compare()+f'''
<section class="wrap section stories">{blocks}</section>
<section class="film-band"><video muted loop playsinline preload="none" poster="{photo("facadeisolering")}" aria-hidden="true" src="/boligenergi/videos/Header-video-6.mp4"></video>
<div class="wrap">{tag('Om Boligenergi')}<h2>Energioptimering og efterisolering med Boligenergi</h2>
<p>{intro}</p>{film('Boligenergi.dk_.mp4','Mød Boligenergi','02:15')}</div>
<button class="motion circle" aria-label="Sæt baggrundsfilm på pause">Ⅱ</button></section>
<div class="wrap home-outro prose">{clean(conclusion)}<div>{clean(cols[10])}
<p>{txt(home.xpath('.//div[@class="wd-card"]')[-1].find('.//p'))}</p>{link("kontakt","Kontakt os")}</div></div>'''+call()

def calculator():
    return f'''<section id="beregner" class="wrap">
<form id="estimate" method="post" class="quote">
<fieldset class="project-fields">
<legend>Hvad koster facadeisolering?</legend>
<p>Vælg isoleringstykkelse og slutpuds. Indtast det antal kvadratmeter, der skal isoleres, uden vinduer og døre.</p>
<fieldset><legend>Facadeisolering</legend><div class="thickness">
{''.join(f'<label><input type="radio" name="mm" value="{mm}" {"checked" if mm==100 else ""} required><span>{mm} mm</span></label>' for mm in [50,100,150,200])}
</div></fieldset>
<label for="finish">Slutpuds</label>
<select id="finish" name="finish" required><option value="silikone">1,5 mm. indfarvet silikone slutpuds</option><option value="glat">Indfarvet glatpuds</option></select><small>Vælg mellem 285 farver</small>
<label for="area">Antal kvadratmeter</label>
<div class="meters"><input id="area" name="area" type="number" step="0.01" min="0.01" max="100000" value="100" required inputmode="decimal"><span>m²</span></div>
</fieldset>
<div class="estimate">
<div id="pending" role="status">{tag('Prisoverslag')}<h2>Få en pris på din facade</h2>
<p>Prisberegneren er midlertidigt lukket. Ring til os, så hjælper vi dig med et overslag.</p>
<a class="btn inverse" href="{phone}">Ring 40 93 53 00{icon("arrow")}</a></div>
<div id="request-panel" hidden>
{tag('Prisoverslag')}
<fieldset class="contact-fields"><legend>Dine kontaktoplysninger</legend>
<label for="full-name">Navn</label>
<input id="full-name" name="fullName" autocomplete="name" required minlength="2" maxlength="100">
<label for="customer-email">E-mail</label>
<input id="customer-email" name="email" type="email" autocomplete="email" required maxlength="200">
<label for="customer-phone">Telefonnummer</label>
<input id="customer-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required maxlength="24">
<div hidden><label for="company-site">Hjemmeside</label><input id="company-site" name="website" autocomplete="off" tabindex="-1"></div>
</fieldset>
<p>Du får et vejledende prisoverslag her på siden. Når du vælger »Vis min pris«, sender vi dine kontaktoplysninger, dine valg og prisoverslaget til Boligenergi på mail via Web3Forms, så vi kan følge op på din forespørgsel. Vi gemmer en krypteret kopi hos Cloudflare i 12 måneder. <a href="{href('privatliv')}" target="_blank" rel="noopener">Læs om persondata</a>.</p>
<button class="btn inverse" type="submit" disabled><span>Vis min pris</span>{icon("arrow")}</button>
<div class="request-status" role="status" aria-live="polite"></div>
<noscript>Slå JavaScript til for at bruge beregneren, eller ring på 40 93 53 00.</noscript>
</div>
<section id="quote-result" hidden tabindex="-1" aria-labelledby="price-title">
{tag('Prisoverslag')}<h2 id="price-title">Din pris ekskl. moms</h2>
<output></output>
<div class="breakdown"><span></span><span></span></div>
<div class="vat"><span>Inkl. 25 % moms</span><strong></strong></div>
<p>Tak for din forespørgsel. Prisen er vejledende. Kontakt os, hvis du ønsker et konkret tilbud.</p>
<button type="button" class="btn inverse" id="edit-request">Ret beregning{icon("back")}</button>
</section>
</div></form></section>'''

def cases(d):
    groups={}
    top=''
    current=None
    for el in d.xpath('.//*[@class="acf-innerblocks-container"]/*'):
        text=txt(el)
        if el.tag=='h2' and re.match(r'\d{4} ',text):
            current=text
            groups.setdefault(current,[])
        elif current:groups[current].append(clean(el))
        else:top+=clean(el)
    options='<option value="">Alle byer</option>'
    projects=''
    for i,(name,content) in enumerate(groups.items()):
        options+=f'<option value="{i}">{name}</option>'
        projects+=f'<section class="case" data-group="{i}"><h2>{name}</h2><div class="prose">{"".join(content)}</div></section>'
    return f'''<div class="wrap"><div class="case-top"><div class="prose">{top}</div>
<label>Vis referencer fra<select id="town">{options}</select></label></div>
<div id="cases">{projects}</div></div>'''
def article(slug,d):
    chunks=[]
    notes=[]
    for part in d.xpath('.//*[@class="entry-content"]/*'):
        if 'content-right-side' in part.get('class',''):
            for box in part.xpath('.//*[@class="acf-innerblocks-container"]'):
                for el in box:
                    if el.get('id')=='Prisberegner':continue
                    if txt(el) or el.xpath('.//img|.//video'):chunks.append(clean(el))
            for el in part.xpath('.//*[contains(@class,"right-side-elements__element")]'):
                notes.append(el)
        elif txt(part) or part.xpath('.//img|.//video'):chunks.append(clean(part))
    doc=html.fromstring('<article>'+''.join(chunks)+'</article>')
    headings=doc.xpath('.//h2')
    toc=''
    for n,h in enumerate(headings):
        h.set('id',f'del-{n+1}')
        toc+=f'<a href="#del-{n+1}">{escape(txt(h))}</a>'
    extra=''
    for el in notes:
        title=el.find('.//h2')
        if title is None:title=el.find('.//h3')
        if title is None:continue
        label=escape(txt(title))
        title.drop_tree()
        extra+=f'<details><summary>{label}{icon("plus")}</summary><div>{inner(el)}</div></details>'
    side=tag('På denne side')+toc if len(headings)>1 else ''
    side+=link('kontakt','Kontakt os','btn','diagonal') if slug!='kontakt' else link('prisberegner','Beregn pris','btn')
    prose=html.tostring(doc,encoding='unicode')
    if slug=='gulvvarme':
        prose=prose.replace('href="/boligenergi/media/2023/09/gulvvarme_04-1440x1920.jpg"', 'href="/boligenergi/media/2023/09/gulvvarme_04.jpg"')
    if slug=='facadeisolering':
        prose=prose.replace('</article>', '<figure class="media"><a href="/boligenergi/media/2025/05/3.-Foer.jpg" class="zoom"><img loading="lazy" src="/boligenergi/media/2025/05/3.-Foer.jpg" alt="Gavl før facadeisolering"></a></figure></article>')
    body=cases(d) if slug=='referencer' else f'''<div class="wrap reading"><aside><nav aria-label="Indholdsfortegnelse">{side}</nav></aside><div class="prose">{prose}</div></div>'''
    if extra:body+=f'<section class="wrap more"><div>{tag("Mere fra Boligenergi")}</div><div class="prose">{extra}</div></section>'
    return body
def subpage(slug):
    d=page(slug)
    label=pages[slug][1]
    if slug=='privatliv':
        notice=d.get_element_by_id("wutborg-privatliv")
        notice.getparent().replace(notice,html.fromstring('''<div>
<p><strong>Prisberegneren på Wutborg</strong></p>
<p>Når du vælger »Vis min pris«, sender vi dit navn, din e-mailadresse, dit telefonnummer og oplysningerne om din facade og dit prisoverslag til Boligenergis administrator. Vi bruger oplysningerne til at behandle din forespørgsel og kontakte dig om opgaven.</p>
<p>Web3Forms sender hele forespørgslen på mail til Boligenergi. Web3Forms og modtagerens mailudbyder behandler oplysningerne i læsbar form. Når din browser sender beskeden direkte til Web3Forms, kan tjenesten se din IP-adresse og tekniske oplysninger om browseren.</p>
<p>Wutborg gemmer desuden en krypteret kopi hos Cloudflare. Administratoren kan åbne kopien med sin personlige nøgle i 12 måneder. Udløbne kopier slettes ved næste prisforespørgsel. Denne frist gælder kun kopien på Wutborg. Mailen slettes ikke automatisk efter 12 måneder. Vi begrænser misbrug med en pseudonymiseret tæller pr. IP-adresse i intervaller på ti minutter.</p>
<p>Du kan kontakte Boligenergi på <a href="mailto:boligenergi@mail.dk">boligenergi@mail.dk</a>, hvis du har spørgsmål om dine oplysninger.</p>
<p>Boligenergi bruger ikke analyse- eller markedsføringscookies på Wutborg. Nedenfor kan du læse virksomhedens politik for den oprindelige hjemmeside. Afsnit om bl.a. Google Analytics, køb og de oprindelige kontaktformularer gælder ikke denne version på Wutborg.</p></div>'''))
        title=d.find('.//h2')
        title.drop_tree()
        return f'<div class="wrap privacy">{tag("Boligenergi")}<h1>Information om sidens cookies og persondatapolitik</h1></div>'+article(slug,d)
    intro=d.xpath('.//*[@class="hero-section-inner"]')[0]
    title=escape(txt(intro.find('h1')))
    lead=''.join(clean(p) for p in intro.findall('p'))
    crumb=f'<div class="trail"><a href="{url}">Forside</a><span>/</span>{label}</div>'
    media=f'<img src="{photo(slug)}" alt="" fetchpriority="high">'
    cta=link('kontakt','Kontakt os','btn','diagonal')
    if slug=='kontakt':
        cta=f'<div class="contact-list"><a href="{phone}">{icon("phone")}40 93 53 00</a><a href="{email}">{icon("mail")}boligenergi@mail.dk</a><span>{icon("pin")}Vellingvej 18, 8654 Bryrup</span></div>'
    if slug=='prisberegner':
        return f'<div class="wrap price-head">{crumb}<h1>{title}</h1>{lead}</div>'+calculator()+article(slug,d)+call()
    if slug=='referencer':cta=link('#cases','Se projekterne','btn')
    if slug=='facadeisolering-herning':
        media='<video controls muted loop playsinline preload="metadata" poster="/boligenergi/images/isolering-1.jpg" src="/boligenergi/videos/Bolig-Energi-Web-Film.webm"></video>'
    if slug.startswith('facadeisolering'):
        cta=link('prisberegner','Beregn din pris','btn')
    return f'''<section class="intro"><div class="wrap">
<div>{crumb}<h1>{title}</h1>{lead}{cta}</div>
<div class="intro-photo">{media}</div></div></section>'''+article(slug,d)+('' if slug=='kontakt' else call())

if __name__=='__main__':
    save('',homebody())
    for slug in pages:save(slug,subpage(slug))
