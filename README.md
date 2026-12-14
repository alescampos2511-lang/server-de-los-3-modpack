# Server de los 3: modpack

Minecraft **26.3** con **NeoForge 26.3.0.119**. Se actualiza solo cada vez que abres el juego.

## Instalación (una sola vez)

1. Instala **[Prism Launcher](https://prismlauncher.org/)** e inicia sesión con tu cuenta de Minecraft.
2. **Agregar instancia** → elige la versión **26.3** → abajo a la derecha, en *Mod loader*, elige **NeoForge** versión **26.3.0.119** → **Aceptar**.
3. Descarga **[packwiz-installer-bootstrap.jar](https://github.com/packwiz/packwiz-installer-bootstrap/releases/download/v0.0.3/packwiz-installer-bootstrap.jar)**.
4. Clic derecho en la instancia → **Carpeta** (o "Abrir carpeta .minecraft") y pega ahí el archivo `packwiz-installer-bootstrap.jar`.
   - Debe quedar junto a las carpetas `saves`, `mods`, etc. Si no existe la carpeta `minecraft`, abre el juego una vez y ciérralo.
5. Clic derecho en la instancia → **Editar** → **Ajustes** → pestaña **Comandos personalizados**:
   - Activa la casilla de **Comandos personalizados**.
   - En **Comando previo al lanzamiento** pega exactamente:

     ```
     "$INST_JAVA" -jar packwiz-installer-bootstrap.jar https://raw.githubusercontent.com/alescampos2511-lang/server-de-los-3-modpack/main/pack.toml
     ```
6. En la misma ventana, pestaña **Java** → **Memoria máxima**: **6144 MB** (o **4096 MB** si tu PC tiene 8 GB de RAM).
7. **Iniciar**. La primera vez aparece una ventanita que descarga todo; tarda un par de minutos.

Listo. Cada vez que abras el juego se bajan solos los cambios del modpack.

## Si tu PC es modesta

- Sin shaders; distancia de renderizado 8–10.
- *Opciones → Video*: gráficos **Rápidos**, nubes apagadas, partículas mínimas.
- En *Opciones → Paquetes de recursos* puedes quitar los más pesados: Armored Legacy, Weskerson's 3D Items y Better Leaves.

## Para quien mantiene el pack

Los mods y packs se definen en `armar_modpack.py` (todo viene de Modrinth):

```sh
python3 armar_modpack.py "../Server de los 3 - 26.3.mrpack" .
```

Regenera este repositorio y un `.mrpack` para importar a mano. Sube la versión (`VERSION`) en cada cambio.
