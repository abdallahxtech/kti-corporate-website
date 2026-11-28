"""Offline source sanity checks (no third-party dependencies)."""
from pathlib import Path
import re
from html.parser import HTMLParser
root=Path(__file__).resolve().parents[1]
class Links(HTMLParser):
    def __init__(self): super().__init__();self.refs=[]
    def handle_starttag(self,tag,attrs):
        for name,value in attrs:
            if name in ('href','src') and value:self.refs.append(value)
for name in ('index.html','privacy.html','terms.html','404.html'):
    p=root/name; assert p.exists(),f'Missing {name}'
    parser=Links();parser.feed(p.read_text())
    for ref in parser.refs:
        if ref.startswith('/') and not ref.startswith('//'):
            assert (root/ref.lstrip('/')).exists(),f'Broken {name} link: {ref}'
for name in ('Dockerfile','nginx.conf','styles.css','config.js','script.js','assets/brand/kti-logo.png','assets/visuals/refinery-hero.svg'):
    assert (root/name).exists(),name
html=(root/'index.html').read_text()
assert len(re.findall(r'data-portal=',html))==3
assert 'mailto:' in (root/'script.js').read_text()
assert 'publishCredentialLogos: false' in (root/'config.js').read_text()
assert 'starlink.kti.ae' in html
assert 'starlink.kti.ae/careers' in html and 'id="careers"' in html, 'careers menu/section'
assert (root/'functions/api/enquiry.js').exists(), 'enquiry function'
fn=(root/'functions/api/enquiry.js').read_text()
assert '/website/form/crm.lead' in fn and 'NDT_SERVICES' in fn and 'TPI_SERVICES' in fn
assert not re.search(r'env\.(\w*(KEY|TOKEN|PASS|SECRET)\w*)', fn), 'no secrets read by the function'
assert 'name="website"' in html, 'honeypot field'
b=(root/'build.sh').read_text()
assert 'pending-credentials' not in b.split('cp ')[-1] and 'cp -R assets dist/assets' in b
for f in ('cloudflare/_headers','cloudflare/robots.txt','cloudflare/sitemap.xml','functions/_middleware.js'):
    assert (root/f).exists(), f
print('PASS: required files, static local references, three logins, lead form, careers link, Odoo enquiry function and safe credential default')
