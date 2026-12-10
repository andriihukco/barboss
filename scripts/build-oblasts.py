"""
Builds src/ui/oblasts.json, the low-poly borders of Ukraine's 27 regions for the player map, from Natural Earth's
"Admin 1 - States, Provinces" (public domain, https://www.naturalearthdata.com/). Names are the ones of server/data/places.json.
Run:  python3 -I scripts/build-oblasts.py <path to ne_10m_admin_1_states_provinces without extension> src/ui/oblasts.json
Each ring is simplified separately (Douglas-Peucker, 0.03 degrees, about 3 km), which is far below a pixel on a phone-sized map.
"""
import json, math, struct, sys

NAMES = {'74': 'Чернігівська обл.', '07': 'Волинська обл.', '56': 'Рівненська обл.', '18': 'Житомирська обл.', '32': 'Київська обл.', '21': 'Закарпатська обл.',
         '77': 'Чернівецька обл.', '26': 'Івано-Франківська обл.', '51': 'Одеська обл.', '05': 'Вінницька обл.', '46': 'Львівська обл.', '59': 'Сумська обл.',
         '63': 'Харківська обл.', '09': 'Луганська обл.', '14': 'Донецька обл.', '43': 'Крим', '65': 'Херсонська обл.', '23': 'Запорізька обл.', '40': 'Севастополь',
         '48': 'Миколаївська обл.', '53': 'Полтавська обл.', '68': 'Хмельницька обл.', '61': 'Тернопільська обл.', '12': 'Дніпропетровська обл.', '71': 'Черкаська обл.',
         '35': 'Кіровоградська обл.', '30': 'Київ'}
TOL = 0.03

def dbf(path):
    d = open(path, 'rb').read()
    n, hl, rl = struct.unpack('<xxxxIHH', d[:12])
    fields, o = [], 32
    while d[o] != 0x0D:
        fields.append((d[o:o+11].split(b'\0')[0].decode(), d[o+16])); o += 32
    rows = []
    for i in range(n):
        r = d[hl + i*rl: hl + (i+1)*rl]; p = 1; row = {}
        for name, ln in fields:
            row[name] = r[p:p+ln].decode('utf-8', 'replace').strip('\0 '); p += ln
        rows.append(row)
    return rows

def shp(path):
    d = open(path, 'rb').read(); o = 100; out = []
    while o < len(d):
        _, ln = struct.unpack('>ii', d[o:o+8]); rec = d[o+8:o+8+ln*2]; o += 8 + ln*2
        if struct.unpack('<i', rec[:4])[0] == 0: out.append([]); continue
        nparts, npts = struct.unpack('<ii', rec[36:44])
        parts = list(struct.unpack('<%di' % nparts, rec[44:44+4*nparts])) + [npts]
        pts = struct.unpack('<%dd' % (2*npts), rec[44+4*nparts:44+4*nparts+16*npts])
        out.append([[(pts[2*k], pts[2*k+1]) for k in range(parts[j], parts[j+1])] for j in range(nparts)])
    return out

def dp(pts, tol):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); (ax, ay), (bx, by) = pts[a], pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1e-12
        far, at = 0, -1
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / L
            if d > far: far, at = d, i
        if far > tol: keep[at] = True; stack += [(a, at), (at, b)]
    return [p for p, k in zip(pts, keep) if k]

def ring_dp(ring, tol):
    # A closed ring starts where it ends, so it is cut at its farthest point and the two halves are simplified apart.
    m = max(range(len(ring)), key=lambda i: math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]))
    return dp(ring[:m + 1], tol)[:-1] + dp(ring[m:], tol)

def area(r): return abs(sum(r[i][0] * r[(i+1) % len(r)][1] - r[(i+1) % len(r)][0] * r[i][1] for i in range(len(r)))) / 2

base, out = sys.argv[1], sys.argv[2]
regions = []
for row, rings in zip(dbf(base + '.dbf'), shp(base + '.shp')):
    code = (row.get('iso_3166_2') or '')[3:]
    if not row.get('iso_3166_2', '').startswith('UA-') or code not in NAMES: continue
    keep = []
    for ring in rings:
        s = ring_dp(ring, TOL)
        # A ring that is nothing but a speck at this size is left out; the biggest ring always stays.
        if len(s) >= 4 and (area(s) > 0.004 or not keep): keep.append([[round(x, 2), round(y, 2)] for x, y in s[:-1]])
    regions.append({'n': NAMES[code], 'rings': keep})
regions.sort(key=lambda r: r['n'])
assert len(regions) == 27, len(regions)
json.dump({'source': 'Natural Earth admin-1 (public domain), simplified', 'regions': regions}, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(regions), 'regions,', sum(len(r) for x in regions for r in x['rings']), 'corners')
