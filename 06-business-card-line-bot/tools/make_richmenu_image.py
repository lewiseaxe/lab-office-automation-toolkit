import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]
W, H = 2500, 1686
BLUE, TINT, INK = (47,111,237), (234,240,253), (29,35,48)
img = Image.new('RGB', (W, H), (255,255,255))
d = ImageDraw.Draw(img)
emo = ImageFont.truetype('C:/Windows/Fonts/seguiemj.ttf', 190)
big = ImageFont.truetype('C:/Windows/Fonts/msjhbd.ttc', 112)
small = ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', 62)
cells = [('📷','拍名片','開相機直接拍'),('🖼️','選照片','從相簿一次多張'),('🔍','找人','姓名・公司・場合'),
         ('🗂️','我存的','最近存的名片'),('🏷️','標籤','照分類找人'),('💡','怎麼用','功能說明')]
xs = [0, 833, 1667, 2500]; ys = [0, 843, 1686]
for i,(e,t,s) in enumerate(cells):
    c, r = i%3, i//3
    x0,x1,y0,y1 = xs[c], xs[c+1], ys[r], ys[r+1]
    pad = 18
    primary = i < 2
    d.rounded_rectangle([x0+pad,y0+pad,x1-pad,y1-pad], 48, fill=BLUE if primary else TINT)
    cx = (x0+x1)//2
    t_im = Image.new('RGBA', (600, 600), (0,0,0,0))
    ImageDraw.Draw(t_im).text((50, 50), e, font=emo, embedded_color=True)
    t_im = t_im.crop(t_im.getbbox())
    img.paste(t_im, (cx - t_im.width//2, y0+270 - t_im.height//2), t_im)
    d.text((cx, y0+520), t, font=big, anchor='mm', fill=(255,255,255) if primary else INK)
    d.text((cx, y0+650), s, font=small, anchor='mm', fill=(225,233,252) if primary else (80,92,115))
img.save(out, optimize=True)
