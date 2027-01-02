# Fonts for the PDF ticket

`board.ttf`, `regular.ttf` and `bold.ttf` are fixed weights of Anek Tamil by Ek Type
(SIL Open Font License, see `app/fonts/OFL-LICENSE.txt`). PDF files cannot use the
website's variable fonts, so these were made from `app/fonts/*.woff2` with Python's
fontTools: `instancer` fixed the weight and width, and `merge` joined the Latin and
Tamil files into one font, so ₹ and Tamil names print correctly.

| File | Weight | Width |
| --- | --- | --- |
| board.ttf | 800 | 78 |
| regular.ttf | 450 | 100 |
| bold.ttf | 700 | 100 |
