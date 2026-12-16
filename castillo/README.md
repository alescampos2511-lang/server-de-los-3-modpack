# Castillo

- `plano.html`: el plano interactivo (la misma página del artifact).
- `schem.js`: genera `../schematics/castillo.schem` con el mismo código de la página.
- `leer_schem.py`: lee el `.schem` desde cero y dibuja `vista_sur.png` y `vista_arriba.png` para revisarlo.
- `iso.py`: vista isométrica del `.schem`, completa o de un pedazo y hasta cierta altura (para ver las granjas por dentro).

Para regenerar después de cambiar el plano:

```sh
python3 -c "import re;h=open('plano.html').read();open('/tmp/s.js','w').write(re.findall(r'<script>([\s\S]*?)</script>',h)[-1])"
node schem.js /tmp/s.js ../schematics/castillo.schem
python3 -I leer_schem.py ../schematics/castillo.schem
python3 -I iso.py ../schematics/castillo.schem iso.png                    # todo
python3 -I iso.py ../schematics/castillo.schem hierro.png 128 144 9 25 10 11   # x0 x1 z0 z1 escala y-máxima
```

Luego sube `VERSION` en `armar_modpack.py`, actualiza el hash del `.schem` en `index.toml` y el del índice en `pack.toml`.
