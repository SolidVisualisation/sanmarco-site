# Box art and poster for the store, cut from JM's title artwork. usage: python3 make-art.py <artwork 1536x1024> <output folder>
# The round picture and the name are scaled apart; the arcade texts (1UP, HIGH SCORE, INSERT COIN) are left out.
import sys
from PIL import Image, ImageChops
src = Image.open(sys.argv[1]).convert('RGB'); out = sys.argv[2]
BG = src.getpixel((250, 500))
def part(box, k):
    a = src.crop(box); return a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
def art(name, W, H, km, kt, top, lap):
    im = Image.new('RGB', (W, H), BG)
    for a, y in ((part((355, 20, 1160, 622), km), top), (part((205, 630, 1330, 880), kt), top + round(602 * km) - lap)):
        x = (W - a.width) // 2; layer = Image.new('RGB', (W, H), BG); layer.paste(a, (x, y)); im = ImageChops.lighter(im, layer)
    im.save(f'{out}/{name}.png')
art('box-art-1080x1080', 1080, 1080, 1.2, 0.96, 45, 6)
art('poster-720x1080', 720, 1080, 0.885, 0.64, 165, 4)
