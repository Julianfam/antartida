import os,base64,json
d='src/models'; G={f[:-4]:base64.b64encode(open(os.path.join(d,f),'rb').read()).decode() for f in sorted(os.listdir(d)) if f.endswith('.glb')}
open('src/models.js','w').write('// Modelos glTF incrustados (meshopt + webp) para que funcione desde file://. Créditos en CREDITS.md.\nwindow.PN_GLB='+json.dumps(G,separators=(',',':'))+';\n')
print(list(G), os.path.getsize('src/models.js')//1024,'KB')
