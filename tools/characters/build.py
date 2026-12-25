"""Tara the rabbit and Megh the bear: original characters, modelled as smooth distance fields and written as skinned GLBs."""
import os
from sdf import *
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../public/models/')
def skeleton(sw=.128, sh=.635, ua=.135, la=.125, ang=38):
    s, c = np.sin(np.radians(ang)), np.cos(np.radians(ang)); B = [('hips', None, (0, .36, 0)), ('spine', 'hips', (0, .45, 0)), ('chest', 'spine', (0, .55, 0)), ('neck', 'chest', (0, .70, 0)), ('head', 'neck', (0, .75, 0))]
    for S, k in (('L', 1), ('R', -1)):
        e = (k * (sw + ua * s), sh - ua * c, 0); w = (k * (sw + (ua + la) * s), sh - (ua + la) * c, .008)
        B += [('armU' + S, 'chest', (k * sw, sh, 0)), ('armL' + S, 'armU' + S, e), ('hand' + S, 'armL' + S, w), ('legU' + S, 'hips', (k * .085, .33, 0)), ('legL' + S, 'legU' + S, (k * .09, .19, .004)), ('foot' + S, 'legL' + S, (k * .092, .065, 0))]
    return B
TIPS = {'head': (0, 1.2, 0), 'handL': (.35, .37, .01), 'handR': (-.35, .37, .01), 'footL': (.095, .03, .1), 'footR': (-.095, .03, .1)}
ALL = ['hips', 'spine', 'chest', 'armUL', 'armUR', 'armLL', 'armLR', 'legUL', 'legUR', 'legLL', 'legLR']
def body(C, girth=1., arm=.05):
    def f(p):
        d = smin(ell(p, (0, .57, 0), (.135 * girth, .15, .118 * girth)), ell(p, (0, .42, .006), (.158 * girth, .145, .142 * girth)), .08)
        for S, k in (('L', 1), ('R', -1)):
            a, e, w = C.pos['armU' + S], C.pos['armL' + S], C.pos['hand' + S]
            d = smin(d, smin(cone(p, a, e, arm, arm * .96), cone(p, e, w, arm * .96, arm), .02), .035)
            d = smin(d, ell(p, w + (w - e) * .22, (arm * 1.22,) * 3), .022)
            d = smin(d, cone(p, (k * .08, .33, 0), (k * .092, .08, 0), .078, .064), .045)
            d = smin(d, ell(p, (k * .098, .048, .038), (.066, .05, .098)), .03)
        return smax(d, .004 - p[:, 1], .01)
    return f
def mix(a, b, t): return a * (1 - t[:, None]) + b * t[:, None]
def sm(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def tara():
    C = Char(skeleton()); FUR, PINK, DRESS, HEM, STAR = '#FFF1E0', '#F59AA6', '#FF7F73', '#FFE2B8', '#FFC64D'
    def hd(p):
        d = smin(ell(p, (0, 1.005, 0), (.292, .252, .258)), ell(p, (0, .93, .03), (.268, .175, .235)), .07)
        for k in (1, -1): d = smin(d, ell(p, (k * .052, .905, .232), (.062, .048, .05)), .035)
        return d
    def ear(p, k, g=0.):
        q = p.copy(); return curve(p * V(1, 1, 1.5), (k * .115, 1.18, -.01), (k * .125, 1.46, -.09), (k * .215, 1.66, -.02), .066 + g, .088 + g, .05 + g, 8, .02)
    def head(p):
        d = smin(hd(p), cone(p, (0, .68, 0), (0, .85, 0), .085, .10), .05)
        for k in (1, -1): d = smin(d, ear(p, k), .04)
        return d
    def col(v):
        c = np.tile(srgb(FUR), (len(v), 1))
        for k in (1, -1):
            e = curve(v * V(1, 1, 0), (k * .117, 1.24, 0), (k * .128, 1.46, 0), (k * .208, 1.62, 0), .022, .046, .018, 8, .02); c = mix(c, np.tile(srgb(PINK), (len(v), 1)), (1 - sm(e, -.004, .010)) * (v[:, 2] > -.012) * (v[:, 1] > 1.22) * .6)
            b = np.exp(-((np.abs(v[:, 0]) - .185) ** 2 + (v[:, 1] - .925) ** 2) / .0022) * (v[:, 2] > .05); c = mix(c, np.tile(srgb('#FF9C98'), (len(v), 1)), np.clip(b, 0, 1) * .55)
        return c
    C.add(head, (-.33, .64, -.32), (.33, 1.76, .33), .0075, 9000, col, 'head')
    C.add(lambda p: ell(p, (0, .952, .276), (.021, .015, .013)), (-.03, .93, .25), (.03, .98, .3), .003, 220, PINK, 'head')
    b = body(C); wt = lambda v: C.weights(v, ALL, TIPS)
    C.add(b, (-.42, -.01, -.2), (.42, .76, .2), .0065, 7000, FUR, wt)
    C.add(lambda p: ell(p, (0, .36, -.165), (.062, .06, .055)) + .004 * np.sin(p[:, 0] * 150) * np.sin(p[:, 1] * 150), (-.09, .28, -.25), (.09, .44, -.08), .005, 500, '#FFFFFF', 'hips')
    def dress(p):                                                                      # flared pinafore with puffed sleeves
        th = np.arctan2(p[:, 0], p[:, 2]); t = np.clip((.52 - p[:, 1]) / .29, 0, 1); R = .128 + .15 * t ** .85 + .016 * t * np.cos(9 * th)
        sk = (np.hypot(p[:, 0], p[:, 2]) - R) * .82; sk = smax(smax(sk, p[:, 1] - .54, .02), .225 + .008 * np.cos(9 * th) - p[:, 1], .012)
        top = smax(ell(p, (0, .575, 0), (.152, .16, .134)), p[:, 1] - .665, .012); d = smin(sk, top, .035)
        for S in 'LR': a, e = C.pos['armU' + S], C.pos['armL' + S]; d = smin(d, ell(p, a + (e - a) * .28, (.082, .076, .078)), .03)
        return d
    def dcol(v):
        c = np.tile(srgb(DRESS), (len(v), 1)); y = v[:, 1] - .008 * np.cos(9 * np.arctan2(v[:, 0], v[:, 2])); c = mix(c, np.tile(srgb(HEM), (len(v), 1)), (1 - sm(y, .262, .272)) * (np.hypot(v[:, 0], v[:, 2]) > .15))
        belt = np.abs(v[:, 1] - .515) < .016; c[belt] = srgb(HEM); return c
    def dw(v):
        W = C.weights(v, ['hips', 'spine', 'chest', 'armUL', 'armUR'], TIPS); I = np.eye(len(C.names), dtype=np.float32); s = sm(-v[:, 1], -.46, -.24)[:, None] * .45; l = np.clip(.5 + v[:, 0:1] / .2, 0, 1); low = (v[:, 1] < .47) & (np.abs(v[:, 0]) < .32); W[low] = I[0]
        return W * (1 - s) + s * (l * I[C.names.index('legUL')] + (1 - l) * I[C.names.index('legUR')])
    C.add(dress, (-.33, .2, -.33), (.33, .72, .33), .006, 11000, dcol, dw)
    for v, n, t, c in flower((0, .56, .139), (0, .1, 1), .034, 5, STAR, '#FFF0C0'): C.addraw(v, n, t, lambda _v, c=c: c, 'chest')
    def star(p):                                                                       # star clip by the ear
        c = V(.17, 1.2, .135); n = V(.45, .55, .7); n = n / np.linalg.norm(n); a = np.cross(V(0, 1, 0), n); a /= np.linalg.norm(a); u = np.cross(n, a); q = p - c; x, y, z = q @ a, q @ u, q @ n
        th = np.arctan2(x, y); r = np.hypot(x, y); w = np.abs(((th * 5 / (2 * np.pi)) % 1) - .5) * 2; return smax(r - (.040 + .034 * w ** 1.3), np.abs(z) - .016, .008) * .8
    C.add(star, (.06, 1.08, .02), (.28, 1.32, .25), .0045, 900, STAR, 'head')
    C.write(OUT + 'tara.glb', .82, facepatch(hd, C, .21, .985, .006))

def megh():
    C = Char(skeleton(.142, .64, .14, .13)); FUR, LIGHT, SCARF, NOSE, SHORT = '#7FA6D6', '#E9F2FA', '#FFB84A', '#33405E', '#3E5C94'
    def hd(p):
        d = smin(ell(p, (0, 1.0, 0), (.305, .258, .262)), ell(p, (0, .93, .02), (.285, .185, .235)), .07)
        return smin(d, ell(p, (0, .905, .215), (.108, .078, .085)), .04)
    def head(p):
        d = smin(hd(p), cone(p, (0, .68, 0), (0, .85, 0), .095, .11), .05)
        for k in (1, -1): d = smin(d, smax(ell(p, (k * .218, 1.205, -.015), (.098, .098, .062)), -ell(p, (k * .222, 1.205, .062), (.058, .058, .035)), .012), .025)
        for i, x in enumerate((-.045, .0, .05)): d = smin(d, curve(p, (x, 1.23, .02), (x * 1.3, 1.31, .035), (x * 1.9 + .02, 1.315 - .012 * i, .085), .034, .028, .010, 4, .01), .02)
        return d
    def col(v):
        c = np.tile(srgb(FUR), (len(v), 1)); m = ell(v, (0, .905, .225), (.108, .078, .085)); c = mix(c, np.tile(srgb(LIGHT), (len(v), 1)), (1 - sm(m, -.002, .016)) * (v[:, 2] > .12))
        for k in (1, -1): e = np.hypot(v[:, 0] - k * .222, v[:, 1] - 1.205); c = mix(c, np.tile(srgb('#F7B9B4'), (len(v), 1)), (1 - sm(e, .046, .058)) * (v[:, 2] > -.005))
        b = np.exp(-((np.abs(v[:, 0]) - .195) ** 2 + (v[:, 1] - .925) ** 2) / .0022) * (v[:, 2] > .05); return mix(c, np.tile(srgb('#F59AA8'), (len(v), 1)), np.clip(b, 0, 1) * .5)
    C.add(head, (-.36, .64, -.32), (.36, 1.4, .34), .0075, 8500, col, 'head')
    C.add(lambda p: ell(p, (0, .945, .292), (.036, .025, .020)), (-.05, .9, .25), (.05, .99, .33), .004, 320, NOSE, 'head')
    b = body(C, 1.09, .056); wt = lambda v: C.weights(v, ALL, TIPS)
    def bcol(v): c = np.tile(srgb(FUR), (len(v), 1)); t = ell(v, (0, .50, .14), (.105, .14, .09)); return mix(c, np.tile(srgb(LIGHT), (len(v), 1)), 1 - sm(t, -.004, .014))
    C.add(b, (-.45, -.01, -.2), (.45, .78, .22), .0065, 8000, bcol, wt)
    C.add(lambda p: ell(p, (0, .37, -.17), (.05, .048, .045)), (-.08, .29, -.24), (.08, .45, -.1), .005, 300, FUR, 'hips')
    sh = lambda p: smax(smax(b(p) - .012, p[:, 1] - .385, .008), .165 - p[:, 1], .008)
    C.add(lambda p: smax(sh(p), np.abs(p[:, 0]) - .205, .01), (-.24, .13, -.2), (.24, .42, .22), .006, 3200, SHORT, wt)
    def scarf(p):
        r = np.hypot(p[:, 0], p[:, 2] * 1.05); d = np.hypot(r - .128, (p[:, 1] - .700 + .05 * p[:, 2]) * .85) - .046 + .004 * np.sin(np.arctan2(p[:, 0], p[:, 2]) * 14 + p[:, 1] * 60)
        d = smin(d, ell(p, (.075, .685, .150), (.042, .04, .034)), .015); tail = curve(p, (.08, .67, .158), (.105, .58, .185), (.095, .47, .182), .03, .038, .042, 6, .01); return smin(d, smax(tail, np.abs(p[:, 2] - .155 - .10 * np.clip(.68 - p[:, 1], 0, .16)) - .016, .008), .012)
    C.add(scarf, (-.22, .4, -.2), (.22, .8, .26), .006, 4200, lambda v: mix(np.tile(srgb(SCARF), (len(v), 1)), np.tile(srgb('#FFF0CF'), (len(v), 1)), ((np.abs(v[:, 1] - .505) < .012) | (np.abs(v[:, 1] - .475) < .008)) * (v[:, 2] > .12) * 1.), 'chest')
    C.write(OUT + 'megh.glb', .88, facepatch(hd, C, .21, .985, .006))
tara(); megh()
