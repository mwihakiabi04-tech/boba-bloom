import os
import glob
import subprocess

OUT_DIR = os.path.abspath("public/drinks")
os.makedirs(OUT_DIR, exist_ok=True)

# Remove legacy vector SVG illustrations
for svg in glob.glob(os.path.join(OUT_DIR, "*.svg")):
    os.remove(svg)

IMG = {
    "hero": "src/assets/images/boba_hero_editorial_1796368392414.jpg",
    "brown_sugar": "src/assets/images/drink_brown_sugar_boba_1796368391989.jpg",
    "taro": "src/assets/images/drink_taro_milk_tea_1796369297799.jpg",
    "thai": "src/assets/images/drink_thai_milk_tea_1796369299073.jpg",
    "passion": "src/assets/images/drink_passion_fruit_tea_1796368392807.jpg",
    "straw_matcha": "src/assets/images/drink_strawberry_matcha_1796368392712.jpg",
    "caramel_latte": "src/assets/images/drink_caramel_latte_1796368393491.jpg",
    "oreo": "src/assets/images/drink_oreo_boba_1796369298383.jpg",
    "creme_brulee": "src/assets/images/drink_creme_brulee_boba_1796369299477.jpg",
    "coconut_cloud": "src/assets/images/drink_coconut_cloud_boba_1796369299574.jpg",
    "mango_smoothie": "src/assets/images/drink_mango_smoothie_1796368393695.jpg",
    "blueberry_smoothie": "src/assets/images/drink_blueberry_smoothie_1796369300118.jpg",
}

def get_dims(path):
    out = subprocess.check_output(["identify", "-format", "%w %h", path], text=True).strip()
    w, h = out.split()
    return int(w), int(h)

def make_drink_photo(
    slug,
    src_key,
    hue=100,
    sat=100,
    bri=100,
    tint_color=None,
    tint_strength=0,
    mask_cx=600,
    mask_cy=500,
    mask_rx=180,
    mask_ry=220,
    flop=False,
    crop="1120x840+40+28",
    contrast=False,
):
    src = IMG[src_key]
    w, h = get_dims(src)
    dst = os.path.join(OUT_DIR, f"{slug}.jpg")

    # Build feathered mask tightly around beverage liquid so cafe stone & background stay natural
    mask_path = "/tmp/bb_mask.png"
    mod_path = "/tmp/bb_mod.png"

    subprocess.run([
        "convert", "-size", f"{w}x{h}", "xc:black",
        "-fill", "white",
        "-draw", f"ellipse {mask_cx},{mask_cy} {mask_rx},{mask_ry} 0,360",
        "-blur", "0x20",
        mask_path,
    ], check=True)

    mod_cmd = ["convert", src, "-modulate", f"{bri},{sat},{hue}"]
    if tint_color and tint_strength > 0:
        mod_cmd += ["-fill", tint_color, "-colorize", f"{tint_strength}%"]
    if contrast:
        mod_cmd += ["-brightness-contrast", "-8x14"]
    mod_cmd.append(mod_path)
    subprocess.run(mod_cmd, check=True)

    comp_cmd = ["convert", src, mod_path, mask_path, "-composite"]
    if flop:
        comp_cmd.append("-flop")
    comp_cmd += ["-crop", crop, "+repage", "-resize", "1200x900!", "-unsharp", "0x0.6+0.5+0", "-quality", "91", dst]
    subprocess.run(comp_cmd, check=True)

# 31 distinct photorealistic drink variations across all categories
# (The other 11 drinks use the 11 raw studio photos directly)
SPECS = [
    # --- MILK TEAS (5 variants; classic-brown-sugar, taro, thai use raw studio photos) ---
    dict(
        slug="original-pearl-milk-tea",
        src_key="thai",
        hue=100, sat=35, bri=106,
        tint_color="#C9996B", tint_strength=28,
        mask_cx=600, mask_cy=480, mask_rx=135, mask_ry=195,
        flop=True, crop="1110x832+45+32",
    ),
    dict(
        slug="honeydew-milk-tea",
        src_key="taro",
        hue=100, sat=15, bri=106,
        tint_color="#98D88E", tint_strength=38,
        mask_cx=600, mask_cy=545, mask_rx=155, mask_ry=180,
        flop=True, crop="1100x825+50+35",
    ),
    dict(
        slug="matcha-milk-tea",
        src_key="taro",
        hue=100, sat=15, bri=96,
        tint_color="#5E914C", tint_strength=46,
        mask_cx=600, mask_cy=545, mask_rx=155, mask_ry=180,
        flop=False, crop="1130x848+35+24",
    ),
    dict(
        slug="hokkaido-milk-tea",
        src_key="creme_brulee",
        hue=100, sat=60, bri=103,
        tint_color="#DFB88C", tint_strength=18,
        mask_cx=600, mask_cy=520, mask_rx=185, mask_ry=205,
        flop=True, crop="1100x825+50+35",
    ),
    dict(
        slug="strawberry-milk-tea",
        src_key="taro",
        hue=100, sat=15, bri=104,
        tint_color="#F098AE", tint_strength=38,
        mask_cx=600, mask_cy=545, mask_rx=155, mask_ry=180,
        flop=True, crop="1110x832+45+32",
    ),

    # --- FRUIT TEAS (7 variants; passion-fruit-green-tea uses raw studio photo) ---
    dict(
        slug="mango-jasmine-tea",
        src_key="passion",
        hue=95, sat=118, bri=105,
        tint_color="#F8C23A", tint_strength=14,
        mask_cx=600, mask_cy=520, mask_rx=162, mask_ry=190,
        flop=True, crop="1120x840+40+28",
    ),
    dict(
        slug="strawberry-peach-tea",
        src_key="passion",
        hue=100, sat=35, bri=102,
        tint_color="#F27E7A", tint_strength=34,
        mask_cx=600, mask_cy=520, mask_rx=162, mask_ry=190,
        flop=False, crop="1090x818+55+38",
    ),
    dict(
        slug="lychee-rose-tea",
        src_key="passion",
        hue=100, sat=25, bri=110,
        tint_color="#F4B2C4", tint_strength=36,
        mask_cx=600, mask_cy=520, mask_rx=162, mask_ry=190,
        flop=True, crop="1100x825+50+35",
    ),
    dict(
        slug="watermelon-green-tea",
        src_key="passion",
        hue=100, sat=25, bri=98,
        tint_color="#EC4B5C", tint_strength=42,
        mask_cx=600, mask_cy=520, mask_rx=162, mask_ry=190,
        flop=True, crop="1080x810+60+42",
    ),
    dict(
        slug="pineapple-passion-tea",
        src_key="passion",
        hue=104, sat=125, bri=108,
        tint_color="#FCE15C", tint_strength=14,
        mask_cx=600, mask_cy=520, mask_rx=162, mask_ry=190,
        flop=False, crop="1080x810+60+40",
    ),
    dict(
        slug="blueberry-lemon-tea",
        src_key="passion",
        hue=100, sat=20, bri=94,
        tint_color="#7B5CA8", tint_strength=44,
        mask_cx=600, mask_cy=520, mask_rx=162, mask_ry=190,
        flop=True, crop="1100x825+50+35",
    ),
    dict(
        slug="kiwi-green-tea",
        src_key="passion",
        hue=100, sat=25, bri=100,
        tint_color="#89C448", tint_strength=38,
        mask_cx=600, mask_cy=520, mask_rx=162, mask_ry=190,
        flop=False, crop="1100x825+50+35",
    ),

    # --- MATCHA COLLECTION (5 variants; iced-strawberry-matcha uses raw studio photo) ---
    dict(
        slug="classic-iced-matcha-latte",
        src_key="coconut_cloud",
        hue=100, sat=15, bri=98,
        tint_color="#598E46", tint_strength=44,
        mask_cx=640, mask_cy=545, mask_rx=165, mask_ry=150,
        flop=False, crop="1110x832+45+32",
    ),
    dict(
        slug="mango-matcha-latte",
        src_key="straw_matcha",
        hue=100, sat=25, bri=108,
        tint_color="#F7B832", tint_strength=56,
        mask_cx=605, mask_cy=695, mask_rx=138, mask_ry=120,
        flop=False, crop="1090x818+55+38",
    ),
    dict(
        slug="coconut-matcha-latte",
        src_key="coconut_cloud",
        hue=100, sat=15, bri=103,
        tint_color="#6E9E58", tint_strength=36,
        mask_cx=640, mask_cy=535, mask_rx=165, mask_ry=135,
        flop=True, crop="1080x810+60+42",
    ),
    dict(
        slug="brown-sugar-matcha",
        src_key="straw_matcha",
        hue=100, sat=25, bri=88,
        tint_color="#743E16", tint_strength=54,
        mask_cx=605, mask_cy=695, mask_rx=138, mask_ry=120,
        flop=False, crop="1120x840+40+28",
    ),
    dict(
        slug="vanilla-matcha-latte",
        src_key="coconut_cloud",
        hue=100, sat=15, bri=104,
        tint_color="#78A862", tint_strength=34,
        mask_cx=640, mask_cy=545, mask_rx=165, mask_ry=150,
        flop=True, crop="1100x825+50+35",
    ),

    # --- SPECIALTY COFFEE (7 variants; iced-caramel-latte uses raw studio photo) ---
    dict(
        slug="spanish-latte",
        src_key="caramel_latte",
        hue=100, sat=75, bri=106,
        tint_color="#E8D3BA", tint_strength=16,
        mask_cx=605, mask_cy=470, mask_rx=175, mask_ry=255,
        flop=True, crop="1110x832+45+32",
    ),
    dict(
        slug="vanilla-cold-brew",
        src_key="caramel_latte",
        hue=98, sat=80, bri=74,
        tint_color="#2C180E", tint_strength=34,
        mask_cx=605, mask_cy=530, mask_rx=160, mask_ry=215,
        flop=False, crop="1090x818+55+38", contrast=True,
    ),
    dict(
        slug="mocha-frappe",
        src_key="oreo",
        hue=98, sat=95, bri=88,
        tint_color="#533222", tint_strength=24,
        mask_cx=610, mask_cy=520, mask_rx=155, mask_ry=195,
        flop=True, crop="1100x825+50+35",
    ),
    dict(
        slug="iced-americano",
        src_key="caramel_latte",
        hue=98, sat=90, bri=64,
        tint_color="#23120A", tint_strength=42,
        mask_cx=605, mask_cy=470, mask_rx=170, mask_ry=265,
        flop=True, crop="1080x810+60+42", contrast=True,
    ),
    dict(
        slug="hazelnut-latte",
        src_key="caramel_latte",
        hue=102, sat=92, bri=98,
        tint_color="#B47C4E", tint_strength=18,
        mask_cx=605, mask_cy=470, mask_rx=170, mask_ry=255,
        flop=False, crop="1120x840+40+28",
    ),
    dict(
        slug="brown-sugar-espresso-latte",
        src_key="brown_sugar",
        hue=98, sat=90, bri=90,
        tint_color="#4B2816", tint_strength=20,
        mask_cx=605, mask_cy=520, mask_rx=185, mask_ry=215,
        flop=True, crop="1100x825+50+35", contrast=True,
    ),
    dict(
        slug="classic-cappuccino",
        src_key="creme_brulee",
        hue=100, sat=68, bri=102,
        tint_color="#C9996F", tint_strength=18,
        mask_cx=600, mask_cy=500, mask_rx=195, mask_ry=205,
        flop=False, crop="1080x810+60+42",
    ),

    # --- SIGNATURE BOBA (3 variants; oreo, creme-brulee, coconut-cloud use raw studio photos) ---
    dict(
        slug="brown-sugar-tiger-milk",
        src_key="brown_sugar",
        hue=98, sat=115, bri=96,
        tint_color="#5C2D12", tint_strength=14,
        mask_cx=605, mask_cy=520, mask_rx=185, mask_ry=215,
        flop=True, crop="960x720+120+90", contrast=True,
    ),
    dict(
        slug="strawberry-cheesecake-boba",
        src_key="oreo",
        hue=115, sat=125, bri=104,
        tint_color="#EB7D95", tint_strength=28,
        mask_cx=610, mask_cy=530, mask_rx=155, mask_ry=195,
        flop=True, crop="1110x832+45+32",
    ),
    dict(
        slug="chocolate-fudge-milk-tea",
        src_key="brown_sugar",
        hue=96, sat=88, bri=80,
        tint_color="#3E1E12", tint_strength=34,
        mask_cx=605, mask_cy=510, mask_rx=185, mask_ry=220,
        flop=True, crop="1090x818+55+38", contrast=True,
    ),

    # --- REFRESHERS & SMOOTHIES (4 variants; mango-smoothie & blueberry-smoothie use raw studio photos) ---
    dict(
        slug="strawberry-banana-smoothie",
        src_key="mango_smoothie",
        hue=74, sat=112, bri=102,
        tint_color="#F48A9E", tint_strength=24,
        mask_cx=608, mask_cy=560, mask_rx=185, mask_ry=225,
        flop=True, crop="1110x832+45+32",
    ),
    dict(
        slug="peach-iced-refresher",
        src_key="passion",
        hue=90, sat=112, bri=106,
        tint_color="#F7A172", tint_strength=18,
        mask_cx=600, mask_cy=520, mask_rx=175, mask_ry=205,
        flop=True, crop="1090x818+55+38",
    ),
    dict(
        slug="pineapple-coconut-smoothie",
        src_key="mango_smoothie",
        hue=104, sat=75, bri=110,
        tint_color="#FAF0D2", tint_strength=22,
        mask_cx=608, mask_cy=560, mask_rx=185, mask_ry=225,
        flop=False, crop="1080x810+60+42",
    ),
    dict(
        slug="passion-fruit-refresher",
        src_key="mango_smoothie",
        hue=99, sat=122, bri=104,
        tint_color="#F9BC2C", tint_strength=16,
        mask_cx=608, mask_cy=560, mask_rx=185, mask_ry=225,
        flop=True, crop="1080x810+60+40",
    ),
]

for spec in SPECS:
    make_drink_photo(**spec)
    print(f"Created realistic photo: {spec['slug']}.jpg")

print(f"Successfully built {len(SPECS)} realistic JPG drink photos.")
