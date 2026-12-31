"""Personajes originales en pixel art. Cuadros de 24 x 29 (5 filas de aire arriba), ocho por personaje:
0-1 en reposo, 2-3 dormido, 4-5 caminando, 6-7 festejo.

Escribe una sola lámina, src/ui/art/personajes.png: tres filas (paletas) por personaje, en el orden de CAST,
y las filas de paleta más cercanas a cada color de hábito en src/ui/art/paletas.ts.
Uso: python scripts/arte/personajes.py && npm run format
"""
import colorsys, math, pathlib
from PIL import Image
N=24
TOP=5   # aire arriba para saltos, flamas y monedas
H=N+TOP
INK='#1b1836'
class G:
    def __init__(s): s.p={}
    def put(s,x,y,c):
        if 0<=x<N and -TOP<=y<N:
            if c is None: s.p.pop((x,y),None)
            else: s.p[(x,y)]=c
    def rect(s,x0,y0,x1,y1,c):
        for y in range(y0,y1+1):
            for x in range(x0,x1+1): s.put(x,y,c)
    def rr(s,x0,y0,x1,y1,c,r=1):
        for y in range(y0,y1+1):
            for x in range(x0,x1+1):
                dx=min(x-x0,x1-x); dy=min(y-y0,y1-y)
                if dx+dy<r: continue
                s.put(x,y,c)
    def ell(s,cx,cy,rx,ry,c,only=False):
        for y in range(-TOP,N):
            for x in range(N):
                if ((x-cx)/rx)**2+((y-cy)/ry)**2<=1.0:
                    if only and (x,y) not in s.p: continue
                    s.put(x,y,c)
    def clip(s,cond,c):
        for (x,y) in list(s.p):
            if cond(x,y): s.p[(x,y)]=c
    def map(s,x,y,rows,m):
        for j,r in enumerate(rows):
            for i,ch in enumerate(r):
                if ch in m: s.put(x+i,y+j,m[ch])
    def outline(s,c=INK):
        o=set()
        for (x,y) in s.p:
            for dx,dy in((1,0),(-1,0),(0,1),(0,-1)):
                q=(x+dx,y+dy)
                if q not in s.p and 0<=q[0]<N and -TOP<=q[1]<N:o.add(q)
        for q in o:s.p[q]=c
    def swap(s,a,b):
        for k,v in s.p.items():
            if v==a:s.p[k]=b
class P:
    def __init__(s,i):
        s.i=i; k,f=i//2,i%2; s.f=f
        s.sleep=k==1; s.walk=k==2; s.joy=k==3; s.idle=k==0
        s.dy={0:0,1:1,2:2,3:2,4:0,5:-1,6:-1,7:-3}[i]
def eyes(g,p,xl,xr,y,c=INK,w='#ffffff',big=True):
    if p.sleep:
        for x in(xl,xr): g.rect(x-(0 if x==xl else 0),y+2,x+1,y+2,c)
        return
    if p.joy:
        for x in(xl,xr): g.put(x-1,y+1,c);g.put(x,y,c);g.put(x+1,y,c);g.put(x+2,y+1,c)
        return
    for x in(xl,xr):
        g.rect(x,y,x+1,y+2,c)
        if big:g.put(x,y,w)
def feet(g,p,xl,xr,y,c,base=21):
    """Piernas cortas: alternan al caminar, se despegan al festejar."""
    if p.sleep: return
    a,b=(0,0)
    if p.walk: a,b=((1,0) if p.f else (0,1))
    if p.joy and p.f: base-=2
    for x,d in((xl,a),(xr,b)):
        g.rect(x,y,x+1,base-d,c); g.put(x+2,base-d,c)

# ---------- Brío: un cerillo que corre. Se enciende al cumplir.
def brio(p):
    g=G();d=p.dy
    wood,wd,wl='#f2cf98','#d9a765','#ffe9c2'; red,rd,rl='#e5423c','#a92a3c','#ff8a6b'
    if p.sleep:
        # apoyado, más bajito
        g.rr(8,11,14,21,wood); g.rect(13,12,14,20,wd); g.rect(9,12,9,17,wl)
        g.ell(11,8.4,4.6,4.2,red); g.clip(lambda x,y:g.p[(x,y)]==red and x>=14,rd); g.put(9,6,rl);g.put(8,7,rl)
        eyes(g,p,9,12,13); 
        g.rect(7,21,15,21,wd); g.outline(); return g
    g.rr(9,9+d,14,18+d,wood); g.rect(13,10+d,14,18+d,wd); g.rect(10,10+d,10,15+d,wl)
    if p.joy:
        o,y,w='#ff7a1a','#ffd23f','#fff6d0'; k=p.f
        g.ell(11.5,6+d,4.5,4.2,o)
        g.map(9,-1+d+(0 if k else 0),(['..o...','.oo.o.','ooooo.','oooooo'] if k else ['...o..','.o.oo.','.ooooo','oooooo']),{'o':o})
        g.ell(11.5,7+d,2.9,2.7,y); g.ell(11.5,8+d,1.4,1.5,w)
        g.rect(9,9+d,14,9+d,rd)
    else:
        g.ell(11.5,6+d,4.4,4.2,red); g.clip(lambda x,y:g.p[(x,y)]==red and (x>=15 or (x>=14 and y>=7+d)),rd)
        g.put(9,4+d,rl);g.put(9,3+d,rl);g.put(10,3+d,rl)
    # banda deportiva
    eyes(g,p,10,13,12+d)
    # brazos
    if p.joy: g.rect(6,9+d,7,10+d,wd);g.put(8,11+d,wd);g.rect(16,9+d,17,10+d,wd);g.put(15,11+d,wd)
    elif p.walk: g.rect(6,14+d,8,14+d,wd);g.put(6,13+d,wd);g.rect(15,14+d,17,14+d,wd);g.put(17,15+d,wd)
    else: g.rect(8,14+d,8,16+d,wd);g.rect(15,14+d,15,16+d,wd)
    feet(g,p,9,13,19+d,red); g.outline(); return g

# ---------- Folio: polilla con alas de libro abierto. Aletea al leer.
def folio(p):
    g=G(); pg,ps,ln='#fbf7ea','#d8cfe6','#8d86c9'; bd,bs='#4a43a8','#332d7c'
    d={0:0,1:-1,2:3,3:3,4:0,5:-1,6:-1,7:-2}[p.i]
    up = p.f==1 and not p.sleep
    if p.sleep:   # alas cerradas, como libro parado
        g.rr(5,9,17,21,bd); g.rect(5,10,6,20,bs); g.rect(16,10,17,20,pg); g.rect(16,12,17,12,ps);g.rect(16,15,17,15,ps);g.rect(16,18,17,18,ps)
        g.rect(8,11,14,11,'#ffd56b'); g.rect(8,19,14,19,'#ffd56b'); eyes(g,p,8,12,13,'#ffffff')
        g.put(9,7,bd);g.put(8,6,'#ff8fb0');g.put(13,7,bd);g.put(14,6,'#ff8fb0');g.put(9,8,bd);g.put(13,8,bd); g.outline()
        return g
    # alas
    if not up:
        L=['.pppppp','ppppppp','plllllp','ppppppp','pllllpp','ppppppp','pllllpp','.sssppp','..sssss']
        y0=6
    else:
        L=['pppp...','pppppp.','pllllpp','ppppppp','plllllp','.pppppp','.plllpp','..sssss','...ssss']
        y0=3
    m={'p':pg,'l':ln,'s':ps}
    g.map(2,y0+d,L,m); g.map(15,y0+d,[r[::-1] for r in L],m)
    # cuerpo
    g.ell(11.5,11.5+d,3.6,4.2,bd); g.rr(10,14+d,13,19+d,bd); g.rect(10,16+d,13,16+d,ps); g.rect(10,18+d,13,18+d,ps)
    g.clip(lambda x,y:g.p[(x,y)]==bd and x>=14,bs)
    # antenas
    for x,y in((9,6),(8,5),(14,6),(15,5)): g.put(x,y+d,bd)
    g.put(7,4+d,'#ff8fb0');g.put(16,4+d,'#ff8fb0')
    if p.joy: eyes(g,p,9,13,10+d,'#ffffff')
    else:
        for x in(9,13): g.rect(x,10+d,x+1,12+d,'#ffffff'); g.rect(x+(0 if x==9 else 0),11+d,x+1,12+d,INK); g.put(x,11+d,INK)
        g.put(9,10+d,'#ffffff')
    g.outline(); return g

# ---------- Jarro: jarrito de barro. El agua sube con cada vaso.
def jarro(p,level=None):
    g=G();d=p.dy
    c,cs,cl='#cf6a3f','#9c4030','#ee9a68'; wa,wl='#4db4f0','#bfe8ff'
    top=(5 if not p.sleep else 5)+d
    g.ell(11,14.5+d,7.2,6.0 if not p.sleep else 5.2,c); g.rr(7,top+1,15,top+5,c); g.rect(6,top,16,top+1,c)
    g.clip(lambda x,y:g.p[(x,y)]==c and (((x-9.6)/7.2)**2+((y-13-d)/6.6)**2>1) and x>9,cs)
    # asa
    for x,y in((18,9),(19,9),(20,10),(20,11),(20,12),(19,13),(18,14)): g.put(x,y+d,cs)
    g.put(18,10+d,cs)
    # agua en la boca
    g.rect(7,top,15,top,wa); g.rect(8,top,10,top,wl)
    # greca pintada
    for i,x in enumerate(range(5,18)):
        if (x,18+d) in g.p and g.p[(x,18+d)]!=INK: g.put(x,18+d if i%2 else 17+d,'#ffe2b8')
    g.put(6,11+d,cl);g.put(5,12+d,cl);g.put(5,13+d,cl);g.put(8,7+d,cl)
    eyes(g,p,8,13,11+d); 
    if not p.sleep: g.put(11,14+d,INK);g.put(10,14+d,INK)
    if p.sleep: g.p={k:v for k,v in g.p.items() if k[1]<=21}
    else: feet(g,p,7,13,20+d,cs)
    if p.joy:
        s=[(6,1),(10,-1),(15,1),(12,2)] if p.f else [(8,0),(13,0),(5,3),(17,3)]
        for x,y in s: g.put(x,top+y-3,wa);g.put(x,top+y-2,wa);g.put(x+1,top+y-2,wl)
    g.outline(); return g

# ---------- Canto: tres piedras de río en equilibrio. Flota cuando medita.
def canto(p):
    g=G(); a,as_,al='#a9a3c4','#7a7299','#d3cfe6'; b,bs='#8b9cc0','#5f6f99'; m='#79c08a'
    h={0:0,1:0,2:0,3:0,4:-1,5:0,6:-2,7:-4}[p.i]; w={5:1,4:-1}.get(p.i,0); q=1 if p.i==1 else 0
    if p.sleep:
        g.ell(11.5,19,8.6,3.2,b);g.clip(lambda x,y:g.p[(x,y)]==b and y>=20,bs)
        g.ell(11.5,13.4,6.4,4.0,a);g.clip(lambda x,y:g.p[(x,y)]==a and (y>=16 or x>=16),as_)
        g.rect(8,11,10,11,al); eyes(g,p,8,13,12); g.ell(12,8.6,3.2,1.6,b); 
        g.outline(); return g
    g.ell(11.5,19.2+h*0.5,7.6,2.7,b);g.clip(lambda x,y:g.p[(x,y)]==b and y>=20+h*0.5,bs)
    c2=13+h+q
    g.ell(11.5+w,c2,6.4,4.2,a);g.clip(lambda x,y:g.p[(x,y)]==a and (((x-10-w)/6.6)**2+((y-c2+1.4)/4.2)**2>1) and y>c2-1,as_)
    g.rect(7+w,int(c2)-3,9+w,int(c2)-3,al);g.put(6+w,int(c2)-2,al)
    c3=6.6+h*1.25+q
    g.ell(11.5-w,c3,3.6,2.4,b);g.clip(lambda x,y:g.p[(x,y)]==b and y>=c3+1 and y<c3+4,bs)
    # brote
    y=int(c3-3); g.put(11-w,y,m);g.put(11-w,y-1,m);g.put(12-w,y-2,m);g.put(13-w,y-2,m);g.put(10-w,y-1,m)
    # ojos serenos: cerrados en reposo, abiertos al caminar
    yy=int(c2)
    if p.idle:
        for x in(8,13): g.put(x,yy-1,INK);g.put(x+2,yy-1,INK);g.put(x+1,yy,INK)
    else: eyes(g,p,8+w,13+w,yy-1)
    g.outline()
    if p.joy:
        for x in ((5,9,13,17) if p.f else (7,11,15)): g.put(x,22,al)
    return g

# ---------- Cuerda: juguete de hojalata. Su llave gira cuando hay plan.
def cuerda(p):
    g=G();d=p.dy; t,ts,tl='#3fb6a8','#22807f','#8ff0db'; k='#ffc93c'; r='#ef5b4c'
    o=1 if p.sleep else 0
    # llave (detrás)
    y=12+d
    turn=p.f if not p.sleep else 0
    if turn: g.rect(19,y-2,21,y-1,k);g.rect(19,y+2,21,y+3,k);g.rect(18,y,20,y+1,k)
    else: g.rect(18,y,19,y+1,k);g.rect(20,y-1,21,y+2,k);g.put(21,y,None) if False else None
    g.rr(5,5+d+o,17,18+d+o,t,2); g.rect(15,7+d+o,17,16+d+o,ts); g.rect(7,18+d+o,15,18+d+o,ts); g.rect(6,7+d+o,6,11+d+o,tl);g.rect(7,6+d+o,9,6+d+o,tl)
    # pantalla de cara
    g.rr(7,8+d+o,14,13+d+o,'#fdf6df')
    eyes(g,p,8,12,9+d+o)
    # rejilla y botones
    for x in(8,10,12): g.put(x,15+d+o,INK);g.put(x,16+d+o,INK)
    g.put(14,16+d+o,r)
    # antena
    g.rect(11,3+d+o,11,4+d+o,ts); g.rect(10,1+d+o,12,2+d+o,r if not(p.joy and p.f) else k)
    if p.sleep: g.rect(5,21,17,21,ts)
    else:
        feet(g,p,7,13,19+d,ts)
        if p.joy: g.rect(3,6+d,4,9+d,ts);g.rect(2,5+d,3,6+d,k)
        else: g.rect(3,11+d,4,15+d,ts)
    g.outline(); return g

# ---------- Morralla: monedero de cordón. Suena cuando apartas o anotas.
def morralla(p):
    g=G();d=p.dy; c,cs,cl='#e0a02e','#a8671f','#ffd56b'; st='#c8433f'; co='#ffe27a'
    s=1 if p.sleep else 0
    g.ell(11.5,15.2+d-s,7.6,5.8,c); g.rect(8,8+d,15,10+d,c)
    for x,y in((7,6),(8,7),(9,6),(10,7),(11,6),(12,7),(13,6),(14,7),(15,7),(16,6),(8,6),(15,6),(12,6),(10,6)): g.put(x,y+d,c)
    g.clip(lambda x,y:g.p[(x,y)]==c and y>=11 and (((x-9.8)/7.6)**2+((y-13.4-d)/6.2)**2>1),cs)
    g.rect(7,9+d,16,9+d,st); g.put(17,10+d,st);g.put(18,11+d,st);g.put(18,12+d,st)
    g.put(6,13+d,cl);g.put(6,14+d,cl);g.put(7,12+d,cl)
    # parche
    eyes(g,p,8,13,13+d-s)
    if not p.sleep: 
        if p.joy: g.rect(10,16+d,12,17+d,INK); g.put(11,17+d,'#ff8a8a')
        else: g.rect(10,17+d,12,17+d,INK)
        feet(g,p,7,14,20+d,cs)
    else: g.p={k:v for k,v in g.p.items() if k[1]<=21}
    if p.joy:
        for x,y in ([(8,-1),(14,0)] if p.f else [(10,1),(15,3)]): g.rect(x,y+3+d,x+1,y+4+d,co);g.put(x+1,y+4+d,'#e0a02e')
    g.outline(); return g

# ---------- Quinqué: lámpara de noche. Su flama tiene cara.
def quinque(p):
    g=G();d=p.dy; b,bs,bl='#7b4fa3','#553276','#b88be0'; gl,gs='#d9ecff','#b3cdf0'; o,y,w='#ff8a2a','#ffd23f','#fff3c4'
    s=1 if p.sleep else 0
    g.rr(6,16+d-s,17,20+d-s,b); g.rect(14,17+d-s,17,20+d-s,bs); g.rect(7,17+d-s,9,17+d-s,bl)
    g.rr(6,5+d,17,15+d,gl,2); g.rect(16,7+d,17,14+d,gs)
    g.rr(8,3+d,15,4+d,b); g.rect(10,2+d,13,2+d,b)
    # asa
    if not p.sleep:
        for x in range(9,15): g.put(x,d,bs)
        g.put(8,1+d,bs);g.put(15,1+d,bs)
    if p.sleep:
        g.rr(9,12+d,14,14+d,'#8e94bd'); g.rect(10,13+d,10,13+d,INK);g.rect(13,13+d,13,13+d,INK)
    else:
        k=p.f; R=(4.2,3.9) if p.joy else (3.4,3.4)
        g.ell(11.5,11+d,R[0],R[1],o if not p.joy else y); g.ell(11.5,12+d,R[0]-1.2,R[1]-1,y if not p.joy else w)
        g.put(11+k,7+d,o);g.put(11,8+d,o);g.put(12,8+d,o); g.put(11+k,6+d,o if p.joy else gl)
        if p.joy:
            for x in(9,12): g.put(x,12+d,INK);g.put(x+1,11+d,INK);g.put(x+2,12+d,INK) if x==12 else g.put(x+2,12+d,INK)
        else:
            for x in(10,13): g.rect(x,11+d,x,12+d,INK)
    if not p.sleep: feet(g,p,7,14,21+d if d<0 else 21,bs)
    g.outline()
    if p.joy:
        for x,yy in ([(2,6),(21,6),(1,12),(22,12)] if p.f else [(3,4),(20,4),(2,9),(21,9)]): g.put(x,yy,y);g.put(x,yy+1,y)
    return g

# ---------- Candado: guardián de los límites. Cerrado mientras no te pasas.
def candado(p):
    g=G();d=p.dy; c,cs,cl='#4f6fd6','#33479c','#9db4ff'; st,ss='#c3c9dd','#8b92b3'; k='#ffc93c'
    s=1 if p.sleep else 0
    lift=0 if not p.idle else 2   # en reposo, arco abierto; al cumplir, cerrado
    yy=3+d+s
    if p.sleep: lift=2
    # arco
    for y in range(yy,10+d+s): 
        g.rect(7,y,8,y,st)
        if not lift or y<yy+3: g.rect(14,y,15,y,ss)
    g.rect(8,yy-1,14,yy,st); g.rect(12,yy-1,14,yy,ss)
    g.rr(4,9+d+s,18,19+d+s,c,2); g.rect(16,11+d+s,18,17+d+s,cs); g.rect(6,19+d+s,16,19+d+s,cs); g.rect(6,10+d+s,9,10+d+s,cl);g.rect(5,11+d+s,5,14+d+s,cl)
    # cejas firmes
    if not p.sleep and not p.joy:
        for x,y in((7,11),(8,11),(9,12),(15,11),(14,11),(13,12)): g.put(x,y+d,INK)
        for x in(8,13): g.rect(x,13+d,x+1,14+d,'#ffffff'); g.rect(x+(1 if x==8 else 0),13+d,x+(1 if x==8 else 0),14+d,INK)
    else: eyes(g,p,7,13,11+d+s)
    # cerradura como boca
    g.rect(11,16+d+s,11,17+d+s,INK); g.put(11,16+d+s,k)
    if not p.sleep: 
        feet(g,p,7,13,20+d,cs)
        if p.joy: g.rect(2,8+d,3,11+d,cs);g.rect(20,8+d,21,11+d,cs)
        else: g.rect(2,13+d,3,16+d,cs);g.rect(19,13+d,20,16+d,cs)
    g.outline(); return g

# ---------- Penca: nopal joven. Florece cuando cumples.
def penca(p):
    g=G();d=p.dy; c,cs,cl='#58b368','#2f7d56','#a5e08d'; f,fd='#ff6fa3','#d63f7e'; sp='#f4ffd8'
    s=1 if p.sleep else 0
    g.ell(11,14+d-s,6.2,6.8 if not s else 6.0,c); g.ell(17,8.5+d+(2 if s else 0),2.9,3.4,c); g.ell(5.2,8.5+d+s,2.2,2.8,c)
    g.clip(lambda x,y:g.p[(x,y)]==c and x>=6 and x<=17 and y>=8+d and (((x-9.4)/6.2)**2+((y-12.6-d)/7)**2>1) and x+y>22+d,cs)
    g.clip(lambda x,y:g.p[(x,y)]==c and x>=19,cs)
    for x,y in((8,9),(6,13),(14,18),(9,18),(17,7),(5,8),(12,8)): g.put(x,y+d,sp)
    g.put(7,10+d,cl);g.put(6,11+d,cl)
    eyes(g,p,8,13,12+d-s)
    if not p.sleep: g.rect(10,16+d,12,16+d,INK) if p.joy else g.put(11,16+d,INK)
    if p.joy:
        fx,fy=11,5+d
        for x,y in((-2,0),(-1,-1),(0,-2),(1,-1),(2,0),(-1,1),(0,1),(1,1),(-2,-1),(2,-1),(-1,0),(1,0),(0,-1)): g.put(fx+x,fy+y,f)
        g.put(fx,fy,'#ffe27a');g.put(fx-1,fy+1,fd);g.put(fx+1,fy+1,fd)
        if p.f: g.rect(17,3+d,18,4+d,f)
        else: g.rect(17,4+d,18,4+d,f)
    else: g.rect(11,6+d-s+(1 if s else 0),12,7+d-s,fd)
    if p.sleep: g.p={k:v for k,v in g.p.items() if k[1]<=21}
    else: feet(g,p,7,12,20+d,cs)
    g.outline(); return g

CAST=dict(brio=brio,jarro=jarro,folio=folio,canto=canto,cuerda=cuerda,morralla=morralla,quinque=quinque,candado=candado,penca=penca)
def hexrgb(h): return tuple(int(h[i:i+2],16) for i in(1,3,5))+(255,)
def img(g):
    im=Image.new('RGBA',(N,H),(0,0,0,0))
    for (x,y),c in g.p.items(): im.putpixel((x,y+TOP),hexrgb(c))
    return im
def sheet(fn):
    s=Image.new('RGBA',(N*8,H),(0,0,0,0))
    for i in range(8): s.paste(img(fn(P(i))),(i*N,0))
    return s
def variant(im,k):
    """Cambio de paleta para repetidos, como el jugador 2."""
    if not k: return im
    o=im.copy()
    for x in range(o.width):
        for y in range(o.height):
            r,g,b,a=o.getpixel((x,y))
            h,sa,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
            if a and sa>.25 and v>.3:
                h=(h+[0,.42,.72][k])%1
                o.putpixel((x,y),tuple(int(c*255+.5) for c in colorsys.hsv_to_rgb(h,sa*.92,v))+(255,))
    return o
COLORES=dict(anil='#2f62d9',barro='#d4530f',petroleo='#0a8a80',maiz='#a87200',jamaica='#cf3482',nopal='#3a8526',bugambilia='#7a48d6',grana='#cf2f36')
def tono(im):
    """Tono dominante de un personaje: promedio circular de sus pixeles con color."""
    x=y=0
    for r,g,b,a in im.getdata():
        h,sa,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
        if a and sa>.25 and v>.3: x+=math.cos(h*math.tau)*sa; y+=math.sin(h*math.tau)*sa
    return math.atan2(y,x)/math.tau%1
def cerca(ims,hexa):
    h=colorsys.rgb_to_hsv(*[c/255 for c in hexrgb(hexa)[:3]])[0]
    d=[min(abs(tono(i)-h),1-abs(tono(i)-h)) for i in ims]
    return d.index(min(d))
if __name__=='__main__':
    out=pathlib.Path(__file__).resolve().parents[2]/'src/ui/art'
    hoja=Image.new('RGBA',(N*8,H*3*len(CAST)),(0,0,0,0)); filas={}
    for j,(k,fn) in enumerate(CAST.items()):
        base=sheet(fn); tres=[variant(base,i) for i in range(3)]
        for i,s in enumerate(tres): hoja.paste(s,(0,(j*3+i)*H))
        filas[k]=[cerca(tres,c) for c in COLORES.values()]
    hoja.save(out/'personajes.png',optimize=True)
    (out/'paletas.ts').write_text('/** Generado por scripts/arte/personajes.py: paleta (0 a 2) de cada personaje según el color del hábito, en el orden de COLORS. */\nexport const PALETAS = '+str({k:''.join(map(str,v)) for k,v in filas.items()})+'\n')
