from pathlib import Path
import re
import base64
root=Path(__file__).resolve().parent
html=(root/'dist/index.html').read_text(encoding='utf-8')
def inline_style(match):
    css=(root/'dist'/match.group(1)).read_text(encoding='utf-8')
    def inline_font(font_match):
        data=base64.b64encode((root/'dist'/font_match.group(1)).read_bytes()).decode('ascii')
        return "url('data:font/ttf;base64,"+data+"')"
    css=re.sub(r"url\('([^']+\.ttf)'\)",inline_font,css)
    return '<style>\n'+css+'\n</style>'
html=re.sub(r'<link rel="stylesheet" href="([^"]+)">',inline_style,html)
html=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>\n'+(root/'dist'/m.group(1)).read_text(encoding='utf-8')+'\n</script>',html)
notices='\n\n'.join(p.name+'\n'+p.read_text(encoding='utf-8') for p in sorted((root/'dist/licenses').glob('*.txt')))
html=html.replace('</body>','<script type="text/plain" id="thirdPartyLicenses">\n'+notices.replace('</script','<\\/script')+'\n</script>\n</body>')
target=root/'Arabic-Speed-Racer.html'
target.write_text(html,encoding='utf-8')
print(f'Built {target.name} ({target.stat().st_size:,} bytes)')
