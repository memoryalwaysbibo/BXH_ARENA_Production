"""Regenerate public player card thumbnails with ImageMagick after artwork changes."""
from pathlib import Path
import hashlib,json,subprocess
out=Path('assets/card-art')
out.mkdir(exist_ok=True)
manifest={}
for pattern,width in [('title-*.webp',480),('hunter-ranks/license-v911/*.png',384),('rank-badges/*.webp',160)]:
 for src in sorted(Path('assets').glob(pattern)):
  data=src.read_bytes() if width==160 else subprocess.check_output(['convert',str(src),'-resize',str(width)+'x>','-strip','-quality','90','webp:-'])
  key=hashlib.sha256(data).hexdigest()
  if width!=160:(out/(key+'.webp')).write_bytes(data)
  manifest[str(src)]=key
Path('modules/main-app/card-art.js').write_text('window.BXHCardArt='+json.dumps(manifest,indent=2)+';\n')
