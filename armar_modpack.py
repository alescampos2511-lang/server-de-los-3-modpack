"""Arma el modpack "micrasito" (Minecraft 26.3 + Fabric) desde Modrinth, resolviendo dependencias.

Uso: python3 armar_modpack.py <salida.mrpack> [carpeta_packwiz]
- <salida.mrpack>: archivo para importar a mano en Prism o la app de Modrinth.
- [carpeta_packwiz]: formato packwiz para la auto-actualización (se publica en GitHub).
"""
import hashlib, json, os, shutil, sys, urllib.parse, urllib.request, zipfile

NAME, AUTHOR, VERSION = "micrasito", "BurritoMojoJojo", "2.0.9"
MC, LOADER, FABRIC_LOADER = "26.3", "fabric", "0.20.1"
OPTIONS_VERSION = 5023  # versión de datos de options.txt en 26.3
MODS = ["fabric-api", "lithium", "ferrite-core", "chunky", "spark", "sodium", "entityculling", "immediatelyfast",
        "travelersbackpack", "xaeros-minimap", "xaeros-world-map", "jei", "jade",
        "appleskin", "waystones", "simple-voice-chat",
        "moonrise-opt", "clumps", "packet-fixer", "dynamic-fps", "moreculling", "badoptimizations",
        "sodium-extra", "reeses-sodium-options", "iris", "sodium-shadowy-path-blocks", "lambdynamiclights",
        "entity-model-features", "entitytexturefeatures", "fusion-connected-textures", "inventory-essentials",
        # Sin versión Fabric 26.3: Sophisticated Storage (se usan cofres normales), Furnitury, GraveStone y AI Improvements.
        "pneumono_gravestones",  # tumbas con bloque real (en ambos lados); antes Universal Graves, que dependía de Polymer
        "mouse-tweaks", "controlling", "rightclickharvest", "ambientsounds", "naturalist", "immersive-paintings", "zoomify",
        "modernfix-mvus", "rrls", "alternate-current", "particle-core",
        "minecraftcapes", "wavey-capes",
        "litematica", "litematica-printer",  # en vez de BuildPrint; leen schematics/castillo.schem
        "freecam", "modmenu", "trade-cycling"]
# Solo en el servidor aunque Modrinth diga que van en ambos lados (los clientes que lo quieran lo ponen a mano).
SERVER_ONLY: set[str] = set()
# Solo en el cliente aunque Modrinth diga que van en ambos lados.
# Moonrise en el servidor tumba el server con Naturalist (NPE en naturalist$includeMobParts al revisar
# spawns de peces; pasó el 20 y el 24 de dic.) y no se lleva con mods de Polymer.
CLIENT_ONLY: set[str] = {"moonrise-opt"}
# Paquetes de recursos (solo cliente), activos de fábrica.
# En orden de prioridad: el primero queda arriba del todo y el último (la base) abajo.
RESOURCEPACKS = ["mandalas-gui-dark-mode", "armored-legacy", "visual-armor-trims", "better-lanterns",
                 "remodeled-doors", "rays-3d-ladders", "rays-3d-rails", "better-leaves", "fancy-crops",
                 "os-colorful-grasses", "fresh-flower-pots", "mt-ct-d", "vanilla-exp"]
# Sin versión para 26.3: se fija una versión concreta y el pack se marca como aceptado aunque sea "incompatible".
PINNED = {"mandalas-gui-dark-mode": "Z2ajDlEE"}  # Mandala's GUI - Dark mode 2.1 (1.21.6-1.21.11)
# Dependencias de otro loader que algunos jars multiloader declaran de más (Zoomify pide Kotlin for Forge).
IGNORED_DEPS = {"kotlin-lang-forge"}
UA = {"User-Agent": "mrpack-builder/1.0"}


def get(path, **params):
    q = "?" + urllib.parse.urlencode({k: json.dumps(v) for k, v in params.items()}) if params else ""
    return json.load(urllib.request.urlopen(urllib.request.Request(
        "https://api.modrinth.com/v2" + path + q, headers=UA), timeout=30))


entries, seen, report = [], set(), []


def add(pid, via=None, pack=False):
    proj = get(f"/project/{pid}")
    if proj["id"] in seen or proj["slug"] in IGNORED_DEPS:
        return
    seen.add(proj["id"])
    if proj["slug"] in PINNED:
        vers = [get(f"/version/{PINNED[proj['slug']]}")]
    else:
        vers = get(f"/project/{proj['id']}/version", loaders=["minecraft"] if pack else [LOADER], game_versions=[MC])
    if not vers:
        sys.exit(f"ERROR: {proj['slug']} no tiene versión {LOADER} {MC}")
    v = ([x for x in vers if x["version_type"] == "release"] or vers)[0]
    f = next((x for x in v["files"] if x["primary"]), v["files"][0])
    if pack:
        client, server = True, False
    else:
        client, server = proj["client_side"] != "unsupported", proj["server_side"] != "unsupported"
        if proj["slug"] in SERVER_ONLY:
            client, server = False, True
        if proj["slug"] in CLIENT_ONLY:
            client, server = True, False
    entries.append({"slug": proj["slug"], "title": proj["title"], "project_id": proj["id"], "version_id": v["id"],
                    "folder": "resourcepacks" if pack else "mods", "filename": f["filename"], "url": f["url"],
                    "hashes": f["hashes"], "size": f["size"], "client": client, "server": server})
    report.append(f"{proj['title'][:34]:34} {v['version_number'][:28]:28} {v['version_type']:8} "
                  f"cliente={'sí' if client else 'no'} servidor={'sí' if server else 'no'}"
                  + (f"  (requerido por {via})" if via else ""))
    for d in v["dependencies"]:
        if d["dependency_type"] == "required" and d.get("project_id"):
            add(d["project_id"], proj["title"])


def options_txt():
    """Solo la lista de packs activos; en options.txt el primero queda abajo y el último arriba."""
    files = {e["slug"]: e["filename"] for e in entries if e["folder"] == "resourcepacks"}
    slugs = [get(f"/project/{p}")["slug"] if p not in files else p for p in RESOURCEPACKS]
    activos = ["vanilla", "mod_resources"] + ["file/" + files[s] for s in reversed(slugs)]
    incompatibles = ["file/" + files[s] for s in reversed(slugs) if s in PINNED]
    return (f"version:{OPTIONS_VERSION}\n"
            f"resourcePacks:{json.dumps(activos, ensure_ascii=False, separators=(',', ':'))}\n"
            f"incompatibleResourcePacks:{json.dumps(incompatibles, ensure_ascii=False, separators=(',', ':'))}\n")


def write_mrpack(out):
    # Cliente "required" siempre: Prism ofrece desactivar los "optional" al importar.
    files = [{"path": f"{e['folder']}/{e['filename']}", "hashes": e["hashes"],
              "env": {"client": "required" if e["client"] else "unsupported",
                      "server": "required" if e["server"] else "unsupported"},
              "downloads": [e["url"]], "fileSize": e["size"]} for e in entries]
    index = {"formatVersion": 1, "game": "minecraft", "versionId": VERSION, "name": NAME,
             "summary": f"Minecraft {MC} Fabric: optimización, mochilas, mapas y calidad de vida",
             "files": files, "dependencies": {"minecraft": MC, "fabric-loader": FABRIC_LOADER}}
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("modrinth.index.json", json.dumps(index, indent=2))
        z.writestr("overrides/options.txt", options_txt())


def toml_str(s):
    return json.dumps(s, ensure_ascii=False)  # una cadena JSON es una cadena básica TOML válida


def write_packwiz(folder):
    for sub in ("mods", "resourcepacks"):
        shutil.rmtree(os.path.join(folder, sub), ignore_errors=True)
    written = {}

    def put(rel, text, **extra):
        path = os.path.join(folder, rel)
        os.makedirs(os.path.dirname(path) or folder, exist_ok=True)
        data = text.encode()
        with open(path, "wb") as fh:
            fh.write(data)
        written[rel] = (hashlib.sha256(data).hexdigest(), extra)

    for e in entries:
        side = "both" if e["client"] and e["server"] else ("client" if e["client"] else "server")
        put(f"{e['folder']}/{e['slug']}.pw.toml",
            f"name = {toml_str(e['title'])}\nfilename = {toml_str(e['filename'])}\nside = \"{side}\"\n\n"
            f"[download]\nurl = {toml_str(e['url'])}\nhash-format = \"sha512\"\nhash = \"{e['hashes']['sha512']}\"\n\n"
            f"[update]\n[update.modrinth]\nmod-id = \"{e['project_id']}\"\nversion = \"{e['version_id']}\"\n",
            metafile=True)
    put("options.txt", options_txt(), preserve=True)  # solo la primera vez; no pisa los ajustes de cada quien
    # Planos para Litematica: se generan aparte (ver castillo/README.md) y aquí solo se indexan.
    sdir = os.path.join(folder, "schematics")
    for name in sorted(os.listdir(sdir)) if os.path.isdir(sdir) else []:
        with open(os.path.join(sdir, name), "rb") as fh:
            written[f"schematics/{name}"] = (hashlib.sha256(fh.read()).hexdigest(), {})

    index = "hash-format = \"sha256\"\n"
    for rel in sorted(written):
        digest, extra = written[rel]
        index += f"\n[[files]]\nfile = {toml_str(rel)}\nhash = \"{digest}\"\n"
        index += "".join(f"{k} = true\n" for k, val in extra.items() if val)
    index_bytes = index.encode()
    with open(os.path.join(folder, "index.toml"), "wb") as fh:
        fh.write(index_bytes)
    with open(os.path.join(folder, "pack.toml"), "w") as fh:
        fh.write(f"name = {toml_str(NAME)}\nauthor = {toml_str(AUTHOR)}\nversion = \"{VERSION}\"\n"
                 f"pack-format = \"packwiz:1.1.0\"\n\n[index]\nfile = \"index.toml\"\nhash-format = \"sha256\"\n"
                 f"hash = \"{hashlib.sha256(index_bytes).hexdigest()}\"\n\n"
                 f"[versions]\nminecraft = \"{MC}\"\nfabric = \"{FABRIC_LOADER}\"\n")


for m in MODS:
    add(m)
for rp in RESOURCEPACKS:
    add(rp, pack=True)

write_mrpack(sys.argv[1])
if len(sys.argv) > 2:
    write_packwiz(sys.argv[2])
print("\n".join(report))
print(f"\nVersión {VERSION}: {len(entries)} archivos -> {sys.argv[1]}" + (f" y {sys.argv[2]}" if len(sys.argv) > 2 else ""))
