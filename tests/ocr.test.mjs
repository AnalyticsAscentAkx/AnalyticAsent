// On-device text recognition for scanned PDFs, the parts that run without a browser: which pages are images,
// how a page is cut into tiles, how the model's regions become the engine's text items, and the tracking number
// repair. The model itself was checked in Chrome on a rasterised synthetic invoice (see the commit message).
import { ok, eq, section, report } from './assert.mjs'

const AL = await import('./.build/afterlabel.mjs')
const O = AL.ocr
const E = AL.engine

section('scanned PDF detection')
const text = (n) => Array.from({ length: n }, (_, i) => ({ str: `word${i}`, x: 10 * i, y: 700 }))
eq('no items on every page is scanned', O.isScanned([[], [], []]), true)
eq('a stray mark per page still counts as an image', O.isScanned([[{ str: '.', x: 1, y: 1 }], [{ str: 'A', x: 1, y: 1 }]]), true)
eq('a text layer is not scanned', O.isScanned([text(40), text(25)]), false)
eq('image-only pages are listed', O.imageOnlyPages([text(40), [], text(2), text(3)]), [1, 2])
eq('half the pages as images is scanned', O.isScanned([text(40), []]), true)
eq('one image page among three text pages is not', O.isScanned([text(40), [], text(40), text(40)]), false)
eq('an empty PDF is not scanned', O.isScanned([]), false)

section('tiles')
eq('runs cut in the middle of a blank stretch', O.splitAtBlanks([1, 1, 1, 0, 0, 0, 0, 1, 1, 1], 8, 2), [[0, 5], [5, 10]])
eq('gaps narrower than minGap are not cut at', O.splitAtBlanks([1, 1, 1, 1, 1, 0, 1, 1, 1, 1], 8, 2), [[0, 8], [8, 10]])
eq('runs with no ink are dropped', O.splitAtBlanks([0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0], 4, 1).every(([a, b]) => b > a), true)
eq('a short run is one piece', O.splitAtBlanks([1, 0, 1], 10), [[0, 3]])
// A 40 x 20 page: two words on one line, far apart, and a second line.
const W = 40, H = 20
const grey = new Uint8Array(W * H).fill(255)
const ink = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) grey[y * W + x] = 0 }
ink(2, 10, 2, 5)
ink(28, 36, 2, 5)
ink(2, 36, 12, 15)
const tiles = O.planTiles(grey, W, H, 24, 8)
ok('every tile is at most size wide and band tall', tiles.every((t) => t.w <= 24 && t.h <= 8), JSON.stringify(tiles))
ok('no tile cuts the first line between its words', tiles.filter((t) => t.y === 0).every((t) => t.x + t.w <= 28 || t.x >= 10))
ok('every inked pixel is in a tile', (() => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!grey[y * W + x] && !tiles.some((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h)) return false; return true })())
ok('blank rows at the bottom make no tile', tiles.every((t) => t.y < 16))

section('regions to text items')
// Canvas at 2x scale of a 612 x 792 page: x / 2, y = 792 - y / 2.
const toPdf = (x, y) => [x / 2, 792 - y / 2]
const quad = (l, t, r, b) => [l, t, r, t, r, b, l, b]
const items = O.regionsToItems(
  [
    { text: 'Transportation', quad: quad(200, 400, 400, 424) },
    { text: '12.50', quad: quad(900, 403, 960, 425) },
    { text: '9.40', quad: quad(1200, 398, 1250, 421) },
    { text: 'Fuel Surcharge', quad: quad(200, 440, 380, 464) },
    { text: '  ', quad: quad(0, 0, 1, 1) },
    { text: 'bad', quad: [1, 2, 3] },
  ],
  toPdf,
)
eq('blank and malformed regions are dropped', items.length, 4)
const tr = items.find((i) => i.str === 'Transportation')
eq('x is the left edge and width the box width, in PDF points', [tr.x, tr.width], [100, 100])
eq('words on one printed line share a y', new Set(items.filter((i) => i.str !== 'Fuel Surcharge').map((i) => i.y)).size, 1)
eq('that y is the lowest box bottom on the line', tr.y, 792 - 425 / 2)
ok('the next line is lower on the page', items.find((i) => i.str === 'Fuel Surcharge').y < tr.y)
const lines = E.pdfLines([items])
eq('the engine reads them as two lines, in order', lines.map((l) => l.text), ['Transportation 12.50 9.40', 'Fuel Surcharge'])
eq('the converted items are plain PdfTextItems', Object.keys(tr).sort(), ['str', 'width', 'x', 'y'])

section('tracking number repair')
eq('a correct number is unchanged', O.fixTracking('1ZF9A8460310000011 Ground'), '1ZF9A8460310000011 Ground')
eq('12Z is read as 1Z', O.fixTracking('Package 12ZF9A8460310000044'), 'Package 1ZF9A8460310000044')
eq('IZ is read as 1Z, lower case lifted', O.fixTracking('IZf9a8460310000011'), '1ZF9A8460310000011')
eq('one zero too many in a run is dropped', O.fixTracking('11/03/2026 1ZF9A84603100000011'), '11/03/2026 1ZF9A8460310000011')
eq('one too few in a run is added', O.fixTracking('1ZF9A846031000011'), '1ZF9A8460310000011')
eq('the spaced form is kept as one number', O.fixTracking('1Z F9A 846 03 1000 0055'), '1ZF9A8460310000055')
eq('the next word is not taken in', O.fixTracking('1ZF9A84603100000033 Ground Commercial'), '1ZF9A8460310000033 Ground Commercial')
eq('two off is left as read', O.fixTracking('1ZF9A846461011000022'), '1ZF9A846461011000022')
eq('one off with no repeated run is left as read', O.fixTracking('1ZF9A8461234567890X'), '1ZF9A8461234567890X')
eq('text that is not a tracking number is left alone', O.fixTracking('Zone: 102 Billed Weight: 70 lbs'), 'Zone: 102 Billed Weight: 70 lbs')
ok('a repaired number matches the engine', E.UPS_TRACKING_RE.test(O.fixTracking('1ZF9A84603100000011')))

report()
