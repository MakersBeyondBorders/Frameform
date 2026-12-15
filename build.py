import json
from pathlib import Path
from base64 import b64encode
root=Path(__file__).resolve().parent
src=root/'src'
css='\n'.join((src/(name+'.css')).read_text() for name in ['style','workspace','collection','factory','mirror','modular','reclaim','records','field','easy'])
for k,file in [('REGULAR','400Regular'),('BOLD','700Bold')]:
    css=css.replace(k,b64encode((src/'vendor'/f'{file}.woff').read_bytes()).decode())
license='/*\n'+(src/'vendor/earcut.LICENSE').read_text()+'\n'+(src/'vendor/OFL.txt').read_text()+'*/\n'
js=license+';\n'.join((src/(name+'.js')).read_text() for name in ['vendor/earcut.min','geometry','temples','exports','styles','model','hinges','render','icons','files','workspace','kit','collection','factory','reclaim','mirror-models','mirror','modular','retainer','records','field','easysheet','easy','app'])
stock=json.loads((root/'examples/Green-Shoe-Collection.json').read_text())
js=js.replace('/*GREEN_SHOE_FRAMES*/null',json.dumps(stock,ensure_ascii=True,separators=(',',':')).replace('<',r'\u003c'))
html=(src/'base.html').read_text().replace('/*STYLES*/',css).replace('/*CODE*/',js)
(root/'dist').mkdir(exist_ok=True)
(root/'dist/index.html').write_text(html)
