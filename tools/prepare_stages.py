"""Build the offline stage gallery from the game's extracted background directory.

Usage: python tools/prepare_stages.py path/to/backgrounds
Only read the scene textures; do not include CGs or other game files.
"""
from base64 import b64encode
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
import re
import sys

from PIL import Image

OUT = Path(__file__).resolve().parents[1] / 'app' / 'assets' / 'stages'
EXTRAS = {'Grid_001': ('g01', '网格 01'), 'Grid_002': ('g02', '网格 02'),
          'SolidColor': ('white', '纯白'), 'Transparent': ('clear', '透明')}


def scene_id(stem):
    if stem in EXTRAS:
        return EXTRAS[stem]
    scene, variant = stem.split('_')[1:]
    return f'{scene}_{variant}', f'场景 {int(scene):02d} · {int(variant):02d}'


def encode(entry):
    index, png = entry
    key, name = scene_id(png.stem)
    full = OUT / f'b{key}.js'
    thumbnail = BytesIO()
    with Image.open(png) as image:
        width, height = image.size
        stream = BytesIO()
        image.save(stream, 'WEBP', quality=92, method=4, lossless=png.stem in EXTRAS)
        with Image.open(stream) as decoded:
            decoded.load()
            if decoded.size != image.size:
                raise ValueError(f'Size mismatch: {png}')
            if image.mode == 'RGBA' and image.getchannel('A').tobytes() != decoded.convert('RGBA').getchannel('A').tobytes():
                raise ValueError(f'Alpha mismatch: {png}')
        # Drawing a file: image directly can taint canvas. Load only the requested
        # background as a data URI through a classic script, as for actor packs.
        payload = b64encode(stream.getvalue()).decode('ascii')
        full.write_text(f"window.stageImage({index}, 'data:image/webp;base64,{payload}');\n", encoding='ascii')
        image.thumbnail((320, 180), Image.Resampling.LANCZOS)
        image.save(thumbnail, 'WEBP', quality=82, method=4)
    preview = b64encode(thumbnail.getvalue()).decode('ascii')
    return dict(name=name, src=f'assets/stages/{full.name}', thumb='data:image/webp;base64,' + preview,
                width=width, height=height)


def main(source):
    paths = sorted(p for p in source.glob('*.png') if p.stem in EXTRAS or re.fullmatch(r'Background_\d{3}_\d{3}', p.stem))
    if len(paths) != 62:
        raise ValueError(f'Expected 62 background textures in {source}, got {len(paths)}')
    OUT.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        items = list(pool.map(encode, enumerate(paths)))
    data = json.dumps(items, ensure_ascii=False, indent=2)
    (OUT / 'list.js').write_text(f'window.STAGE_BACKGROUNDS = {data};\n', encoding='utf-8')
    print(f'Built {len(items)} backgrounds and thumbnails in {OUT}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
