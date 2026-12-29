"""Puts REAL photos on the website.

1. Save pictures in the "photos" folder, named:
   burger, sandwich, pizza, roll, chowmein, drink          (the dishes)
   tomato, onion, cheese, leaf, chili, olive, capsicum   (the floating ingredients)
   as .png, .jpg or .webp
2. pip install pillow "rembg[cpu]"     (rembg removes backgrounds; not needed for transparent PNGs)
3. python tools/photos.py

Only use your own photos or ones licensed for commercial use.
"""
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "apps/customer/src/showcase/assets"
# sheet cell -> ingredient. Cells 3, 5 and 8 are leaves.
CELLS = ["tomato", "onion", "cheese", "leaf", "chili", "leaf", "olive", "capsicum", "leaf"]


def find(name):
    return next((p for p in (ROOT / "photos").glob(f"{name}.*") if p.suffix.lower() in (".png", ".jpg", ".jpeg", ".webp")), None)


def cutout(path, size, fill):
    image = Image.open(path).convert("RGBA")
    if image.getchannel("A").getextrema()[0] == 255:  # no transparency yet
        try:
            from rembg import remove
        except ImportError:
            raise SystemExit(f'{path.name} has a background. Run: pip install "rembg[cpu]"')
        image = remove(image)
    image = image.crop(image.getchannel("A").point(lambda a: 255 if a > 20 else 0).getbbox())
    image.thumbnail((int(size * fill),) * 2, Image.LANCZOS)
    scale = size * fill / max(image.size)  # also enlarges small pictures
    image = image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)
    square = Image.new("RGBA", (size, size))
    square.paste(image, ((size - image.width) // 2, (size - image.height) // 2))
    return square


def depth(image, size):
    soft = image.getchannel("A").resize((size, size)).filter(ImageFilter.GaussianBlur(size // 30))
    detail = image.convert("L").resize((size, size)).filter(ImageFilter.GaussianBlur(3))
    return Image.blend(soft, detail, 0.18).convert("RGB")


for dish in ["burger", "sandwich", "pizza", "roll", "chowmein", "drink"]:
    if path := find(dish):
        image = cutout(path, 1200, 0.92)
        image.save(OUT / f"food-{dish}.webp", quality=90)
        depth(image, 600).save(OUT / f"food-{dish}-height.png", optimize=True)
        image.resize((200, 200)).save(OUT / f"thumb-{dish}.webp")
        print("Updated", dish)

sheet = Image.open(OUT / "bits-food.webp").convert("RGBA")
changed = False
for i, name in enumerate(CELLS):
    if path := find(name):
        sheet.paste(cutout(path, 640, 0.9), ((i % 3) * 640, (i // 3) * 640))
        changed = True
if changed:
    sheet.save(OUT / "bits-food.webp", quality=88)
    depth(sheet, 960).save(OUT / "bits-food-height.png", optimize=True)
    print("Updated floating ingredients")
