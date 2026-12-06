# Builds the pixel-art "??" logo (static/favicon.svg): python3 scripts/pixel-logo.py static/favicon.svg
# One rect per run of same-colored pixels on a 16x16 grid; edit GLYPH or COLORS and re-run.
import sys
GLYPH = [
    ".###.",
    "##.##",
    "...##",
    "...##",
    "..##.",
    ".##..",
    ".##..",
    ".....",
    ".##..",
    ".##..",
]
N = 16
grid = [[None] * N for _ in range(N)]
# Tile: the whole grid, with stepped (pixel-rounded) corners
for y in range(N):
    for x in range(N):
        corner = (x in (0, N - 1) and y in (0, 1, N - 2, N - 1)) or (y in (0, N - 1) and x in (0, 1, N - 2, N - 1))
        if not corner:
            grid[y][x] = 'T'
def stamp(ox, oy, color):
    for gy, row in enumerate(GLYPH):
        for gx, ch in enumerate(row):
            if ch == '#':
                grid[oy + gy][ox + gx] = color
# Shadow one pixel down and right, then the glyphs
for ox in (2, 9):
    stamp(ox + 1, 4, 'S')
for ox in (2, 9):
    stamp(ox, 3, 'G')
COLORS = {'T': '#1e293b', 'S': '#7f1d1d', 'G': '#f05252'}
rects = []
for y in range(N):
    x = 0
    while x < N:
        c = grid[y][x]
        if c is None:
            x += 1; continue
        start = x
        while x < N and grid[y][x] == c:
            x += 1
        rects.append(f'<rect x="{start}" y="{y}" width="{x - start}" height="1" fill="{COLORS[c]}"/>')
svg = ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'
       '<title>Skill Issue</title>' + ''.join(rects) + '</svg>\n')
open(sys.argv[1], 'w').write(svg)
print('\n'.join(''.join({'T': '·', 'S': 's', 'G': '#', None: ' '}[c] for c in row) for row in grid))
print(len(svg), 'bytes')
