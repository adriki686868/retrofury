# Monuments et arbres dans le style maison Retrofury (même règles que taj.py) :
# formes simples biseautées, ombrage plat, palette courte par pays, fenêtres chaudes émissives + 1 liseré néon.
# Usage : python3 monuments.py <dossier de sortie> [nom ...]   (sans nom : tout)
import bpy, math, random, sys, os
OUT = sys.argv[1]; WANT = set(sys.argv[2:])
def srgb(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(((x+0.055)/1.055)**2.4 if x>0.04045 else x/12.92 for x in c)
MATS={}
def mat(h, emit=0.0, rough=0.8):
    k=(h,emit)
    if k in MATS: return MATS[k]
    m=bpy.data.materials.new(f'm_{h}_{emit}'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*srgb(h),1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=0
    if emit: b.inputs['Emission Color'].default_value=(*srgb(h),1); b.inputs['Emission Strength'].default_value=emit
    MATS[k]=m; return m
GLOW=lambda: mat('ffc27a',2.5); NEON=lambda: mat('22e8ff',6.0); NEONP=lambda: mat('ff4fa3',6.0)
def _fin(o,m,bev):
    if bev: md=o.modifiers.new('b','BEVEL'); md.width=bev; md.segments=1; md.limit_method='ANGLE'
    o.data.materials.append(m); return o
def box(sx,sy,sz,loc,m,bev=0.06,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object
    o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(scale=True,rotation=False); return _fin(o,m,bev)
def cone(r,h,loc,m,v=8,r2=None,rot=(0,0,0),bev=0):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=loc,rotation=rot); return _fin(bpy.context.object,m,bev)
def blob(r,loc,m,scale=(1,1,1),sub=1,seed=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=r,location=loc); o=bpy.context.object
    o.scale=scale; bpy.ops.object.transform_apply(scale=True)
    rnd=random.Random(seed)
    for v in o.data.vertices: v.co*= rnd.uniform(0.85,1.12)
    o.data.materials.append(m); return o
def pyr(w,h,loc,m,rot=0):  # pyramide à base carrée posée sur loc
    return cone(w/math.sqrt(2),h,(loc[0],loc[1],loc[2]+h/2),m,v=4,r2=0,rot=(0,0,math.pi/4+rot))
def gable(w,d,h,loc,m,axis='y'):  # toit à deux pans, faîtage le long de axis, base posée sur loc
    import bmesh
    me=bpy.data.meshes.new('g'); bm=bmesh.new(); x=w/2; y=d/2
    if axis=='y': P=[(-x,-y,0),(x,-y,0),(0,-y,h),(-x,y,0),(x,y,0),(0,y,h)]
    else: P=[(-y,-x,0),(-y,x,0),(-y,0,h),(y,-x,0),(y,x,0),(y,0,h)]
    V=[bm.verts.new(p) for p in P]
    for f in [(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)]: bm.faces.new([V[i] for i in f])
    bm.normal_update(); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me)
    o=bpy.data.objects.new('g',me); bpy.context.collection.objects.link(o); o.location=loc; o.data.materials.append(m); return o
def tube(a,b,r,m,v=6,r2=None):  # cylindre de a à b
    ax=[b[i]-a[i] for i in range(3)]; L=math.sqrt(sum(c*c for c in ax)); mid=[(a[i]+b[i])/2 for i in range(3)]
    o=cone(r,L,mid,m,v=v,r2=r2)
    o.rotation_mode='QUATERNION'
    from mathutils import Vector
    o.rotation_quaternion=Vector((0,0,1)).rotation_difference(Vector(ax).normalized()); return o
def new():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
def export(name):
    objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); o=bpy.context.object
    for p in o.data.polygons: p.use_smooth=False
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,name+'.glb'),use_selection=True,export_apply=True,export_yup=True)
    print('OK',name,sum(len(p.vertices)-2 for p in o.data.polygons),'tri')

B={}
def build(f): B[f.__name__]=f; return f

@build
def no_stavkirke():  # église en bois debout (Norvège)
    W=mat('5a3626'); R=mat('2e2622'); T=mat('c8553d'); S=mat('e9eef2')
    box(10,16,0.6,(0,0,0.3),S,bev=0.1)
    box(7,13,5,(0,0,3.1),W); gable(8.4,14,3,(0,0,5.6),R)
    for sx in (-1,1): box(2.2,13.6,2.4,(sx*4.4,0,1.8),W); gable(3.0,14.2,1.2,(sx*4.6,0,3.0),R,axis='y')
    box(5,5,4,(0,0,9.6),W); gable(6,6,2.2,(0,0,11.6),R); gable(6,6,2.2,(0,0,11.6),R,axis='x')
    box(3,3,3,(0,0,14.3),W); cone(2.4,7,(0,0,19.3),R,v=4,r2=0,rot=(0,0,math.pi/4))
    for (x,y,z) in [(0,7.2,8.4),(0,-7.2,8.4),(0,3.1,13.2),(0,-3.1,13.2)]:
        cone(0.35,1.6,(x,y,z),T,v=4,rot=(0.9 if y>0 else -0.9,0,0))  # têtes de dragon
    box(1.6,0.2,2.6,(0,-6.6,1.9),GLOW(),bev=0)
    for z in (4.0,):
        for x in (-2.2,2.2): box(0.7,0.15,1.1,(x,-6.55,z),GLOW(),bev=0)
    box(7.2,0.12,0.14,(0,-6.62,5.55),NEON(),bev=0)

@build
def ca_inukshuk():
    G=mat('9a9ca6'); G2=mat('7f8390'); S=mat('e9eef2')
    blob(3,(0,0,-0.9),S,scale=(1.3,0.9,0.35),seed=3)
    box(1.3,1.1,3.2,(-1.3,0,1.6),G,bev=0.18); box(1.3,1.1,3.2,(1.3,0,1.6),G2,bev=0.18)
    box(4.6,1.4,1.0,(0,0,3.7),G2,bev=0.2)
    box(2.2,1.3,2.0,(0,0,5.2),G,bev=0.2)
    box(7.5,1.0,0.8,(0,0,6.6),G2,bev=0.2,rot=(0,0.04,0))
    box(1.6,1.2,1.4,(0,0,7.7),G,bev=0.2)
    box(4.2,0.1,0.12,(0,-0.75,3.4),NEON(),bev=0)

@build
def is_hallgrimskirkja():
    C=mat('e4e2dc'); C2=mat('c9c7c1'); R=mat('5d6670'); D=mat('2b2440')
    box(14,40,0.6,(0,8,0.3),mat('7d8a7a'),bev=0)
    # tour centrale + gradins en colonnes de chaque côté (façade vers -y)
    box(6,6,52,(0,0,26.6),C); pyr(6.4,14,(0,0,52.6),C2)
    box(0.8,0.2,7,(0,-3.05,46),D,bev=0); cone(0.9,0.2,(0,-3.1,49),GLOW(),v=12,rot=(math.pi/2,0,0))
    for side in (-1,1):
        for k,h in enumerate([40,30,22,15,9]):
            x=side*(3.6+k*1.6); box(1.6,4.6+0.0*k,h,(x,0.6,h/2+0.6),C if k%2 else C2,bev=0.15)
    box(16,26,13,(0,16,7.1),C); gable(17,26,6,(0,16,13.6),R)
    cone(7,12,(0,29,6.6),C,v=10); 
    for x in (-1.2,1.2): box(0.6,0.2,14,(x,-3.06,12),GLOW(),bev=0)
    box(2.2,0.2,3.6,(0,-3.1,2.4),GLOW(),bev=0)
    box(6.2,0.15,0.16,(0,-3.15,20),NEON(),bev=0)

@build
def nz_tekapo():  # église du Bon Pasteur, pierre et lac
    S=mat('b6a58a'); S2=mat('9a8a72'); R=mat('4a4c52'); G=mat('b9a35a')
    box(14,16,0.5,(0,0,0.25),G,bev=0)
    box(5.5,9,4.2,(0,0,2.6),S,bev=0.12); gable(6.6,10,4.2,(0,0,4.7),R)
    box(2.6,2.2,3.2,(0,4.9,2.1),S2,bev=0.1); gable(3.2,2.6,1.8,(0,4.9,3.7),R)
    box(1.0,0.8,1.6,(0,-4.6,9.3),S2,bev=0.06); gable(1.3,1.1,0.9,(0,-4.6,10.1),R)
    box(5.6,0.2,0.15,(0,-4.62,4.6),NEON(),bev=0)
    box(2.4,0.15,1.8,(0,-4.56,2.8),GLOW(),bev=0)
    for y in (-2.5,0,2.5):
        for sx in (-1,1): box(0.15,0.8,1.4,(sx*2.78,y,2.8),GLOW(),bev=0)

@build
def eg_dromadaires():
    F=mat('c99a5b'); F2=mat('a87a45'); Rd=mat('c8553d'); Bl=mat('2f6fd6'); D=mat('3a2a22')
    def camel(x,y,yaw,s=1.0):
        c,sn=math.cos(yaw),math.sin(yaw)
        P=lambda dx,dy,dz:(x+(dx*c-dy*sn)*s,y+(dx*sn+dy*c)*s,dz*s)
        blob(1.0*s,P(0,0,2.6),F,scale=(1.6,0.8,0.75),seed=int(x*7+y))
        blob(0.8*s,P(0,0,3.4),F2,scale=(0.9,0.75,0.9),seed=2)  # bosse
        box(1.5*s,1.7*s,0.12*s,P(0,0,3.15),Rd,bev=0,rot=(0,0,yaw))
        tube(P(1.3,0,2.8),P(2.1,0,4.2),0.28*s,F,v=6)
        blob(0.4*s,P(2.4,0,4.25),F,scale=(1.4,0.8,0.8),seed=5)
        for dx in (-0.9,0.9):
            for dy in (-0.35,0.35): tube(P(dx,dy,2.2),P(dx*1.05,dy,0),0.16*s,F2,v=5,r2=0.12*s)
        box(0.9*s,0.05*s,0.1*s,P(0,-0.85,2.9),NEONP(),bev=0,rot=(0,0,yaw))
    camel(0,0,0.0); camel(-5.2,1.2,0.15,0.95); camel(-10.4,2.6,0.3,0.9)
    blob(3,(-5,1.3,-1.3),mat('e0c48a'),scale=(2.6,1.0,0.5),seed=9)

@build
def jp_pagode():  # pagode Chureito (5 niveaux)
    Rd=mat('d9352b'); Wt=mat('f3efe6'); Rf=mat('3a3043'); Au=mat('e8b84a',rough=0.4); St=mat('8d8a86')
    box(12,12,1.0,(0,0,0.5),St,bev=0.15)
    z=1.0; w=7.0
    for k in range(5):
        h=2.6 if k==0 else 2.0
        box(w*0.72,w*0.72,h,(0,0,z+h/2),Wt if k==0 else Rd,bev=0.06)
        if k==0:
            for a in range(4): box(1.2,0.15,1.4,(0,-w*0.36-0.02,z+1.0),GLOW(),bev=0,rot=(0,0,a*math.pi/2))
        z+=h
        cone(w*0.95,0.9,(0,0,z+0.25),Rf,v=4,r2=w*0.45,rot=(0,0,math.pi/4))
        box(w*1.33,w*1.33,0.12,(0,0,z-0.2),Rd,bev=0)
        z+=0.7; w*=0.85
    box(w*1.1,0.1,0.12,(0,-w*0.6,z-0.2),NEON(),bev=0) if False else None
    cone(0.25,6,(0,0,z+3),Au,v=6)
    for i in range(7): cone(0.55-i*0.04,0.15,(0,0,z+1+i*0.6),Au,v=8)
    box(10.6,0.12,0.14,(0,-5.33,2.6+1.0+0.55),NEON(),bev=0)

@build
def eg_pyramides():
    Sd=mat('e0b46a'); Sd2=mat('c9964f'); Cap=mat('f3e7c8'); D=mat('3a2a22')
    def stepped(w,h,loc):  # pyramide lisse (Gizeh), pointe claire
        pyr(w,h,loc,Sd); pyr(w*0.16,h*0.16,(loc[0],loc[1],loc[2]+h*0.84),Cap)
        box(w*1.04,w*1.04,0.6,(loc[0],loc[1],0.3),Sd2,bev=0.2)
    stepped(46,30,(0,0,0)); stepped(34,22,(-42,26,0)); stepped(20,13,(-66,46,0))
    # sphinx devant (vers -y)
    x0,y0=22,-28
    box(5,14,4.4,(x0,y0+3,2.2),Sd2,bev=0.3)
    for dx in (-1.5,1.5): box(1.4,6,1.2,(x0+dx,y0-6,0.6),Sd,bev=0.2)
    box(3.4,3.2,4,(x0,y0-3.4,5.8),Sd,bev=0.25)  # tête
    box(4.6,2.0,3.2,(x0,y0-2.6,5.6),mat('3c6fb0'),bev=0.2)  # némès bleu
    box(2.8,0.8,1.0,(x0,y0-5.2,5.0),Sd2,bev=0.1)
    for dx in (-0.7,0.7): box(0.5,0.1,0.25,(x0+dx,y0-5.05,6.6),GLOW(),bev=0)
    box(46.5,0.15,0.18,(0,-23.3,0.4),NEON(),bev=0)

@build
def tr_baobab():
    Bk=mat('9b7b64'); Bk2=mat('85674f'); Lf=mat('4f8a3b')
    cone(1.9,9,(0,0,4.5),Bk,v=9,r2=1.4,bev=0)
    cone(2.3,1.2,(0,0,0.6),Bk2,v=9,r2=1.9)
    rnd=random.Random(2)
    for k in range(7):
        a=k/7*math.tau+rnd.uniform(-.2,.2); L=rnd.uniform(2.2,3.4)
        p0=(math.cos(a)*0.8,math.sin(a)*0.8,8.6); p1=(math.cos(a)*L,math.sin(a)*L,10.2+rnd.uniform(0,1.2))
        tube(p0,p1,0.35,Bk,v=5,r2=0.18)
        blob(1.0,p1,Lf,scale=(1.3,1.3,0.6),seed=k)

@build
def tr_banian():
    Bk=mat('8a6a50'); Lf=mat('2f7a3e'); Lf2=mat('3e8f47')
    cone(1.3,6,(0,0,3),Bk,v=8,r2=1.0)
    rnd=random.Random(5)
    for k in range(9):
        a=k/9*math.tau+rnd.uniform(-.2,.2); r=rnd.uniform(3.5,6.5)
        p=(math.cos(a)*r,math.sin(a)*r)
        tube((p[0]*0.2,p[1]*0.2,5.5),(p[0],p[1],6.6),0.35,Bk,v=5,r2=0.25)
        tube((p[0],p[1],6.6),(p[0]*1.02,p[1]*1.02,0),0.16,Bk,v=5)  # racines aériennes
        blob(2.6,(p[0],p[1],7.6+rnd.uniform(0,0.8)),Lf if k%2 else Lf2,scale=(1.3,1.3,0.55),seed=k)
    blob(3.4,(0,0,8.4),Lf,scale=(1.3,1.3,0.6),seed=11)

@build
def tr_olivier():
    Bk=mat('7c7266'); Lf=mat('8a9a6a'); Lf2=mat('9aa87c')
    tube((0,0,0),(0.4,0.2,1.6),0.5,Bk,v=7,r2=0.42); tube((0.4,0.2,1.6),(-0.2,0.1,2.8),0.42,Bk,v=7,r2=0.3)
    tube((0.4,0.2,1.6),(1.3,-0.3,2.9),0.3,Bk,v=6,r2=0.2)
    for k,(x,y,z,r) in enumerate([(-0.4,0.2,3.6,1.5),(1.4,-0.4,3.4,1.3),(0.5,0.9,4.0,1.3),(0.4,-0.6,4.3,1.2)]):
        blob(r,(x,y,z),Lf if k%2 else Lf2,scale=(1.2,1.2,0.8),seed=k)

# ---------- Lot 2 : Égypte, Madagascar, Afrique du Sud ----------
@build
def eg_felouque():
    Wd=mat('8a5a34'); Sl=mat('f3efe6'); Wt=mat('2f7fb8',rough=0.2)
    blob(6,(0,0,-0.6),Wt,scale=(1.6,1.0,0.12),seed=1)
    cone(1.0,7,(0,0,0.5),Wd,v=6,r2=0.6,rot=(0,math.pi/2,0)); box(6,1.6,0.3,(0,0,0.9),Wd,bev=0.1)
    cone(0.12,9,(0.5,0,5.3),Wd,v=5)
    import bmesh
    me=bpy.data.meshes.new('s'); bm=bmesh.new(); V=[bm.verts.new(p) for p in [(0.6,0,1.4),(3.2,0,1.6),(-0.6,0,9.6)]]; bm.faces.new(V); bm.to_mesh(me)
    o=bpy.data.objects.new('s',me); bpy.context.collection.objects.link(o); o.data.materials.append(Sl)
    o2=o.copy(); o2.data=o.data.copy(); o2.location.y=0.05; bpy.context.collection.objects.link(o2)
    box(5.6,0.1,0.12,(0,-0.85,1.0),NEON(),bev=0)

@build
def eg_campement():
    Tn=mat('4a3328'); Tn2=mat('c8553d'); Sd=mat('e0c48a'); Fi=mat('ff8a3d',4.0)
    blob(6,(0,0,-1.0),Sd,scale=(2.0,1.4,0.3),seed=2)
    for x,y,r in [(-4,0,0.0),(3,1,0.4),(0,-4,-0.3)]:
        gable(4.6,6,2.4,(x,y,0),Tn if x else Tn2,axis='y'); box(1.2,0.1,1.4,(x,y-3.02,0.7),GLOW(),bev=0)
    cone(0.6,0.5,(0,0,0.25),mat('6b6158'),v=8); cone(0.35,1.0,(0,0,0.9),Fi,v=5,r2=0)
    for k in range(3): blob(0.6,(6+k*1.3,-3,0.5),mat('8a6a50'),scale=(1,0.7,0.6),seed=k)
    box(4.4,0.1,0.12,(-4,-3.05,2.2),NEON(),bev=0)

@build
def eg_mosquee():  # minaret et coupole du Caire
    St=mat('d8c3a0'); St2=mat('b9a07a'); Dm=mat('3c8f7a'); Au=mat('e8b84a',rough=0.4)
    box(14,12,7,(0,0,3.5),St); box(14.4,12.4,0.6,(0,0,7.3),St2,bev=0.1)
    cone(4.5,1.4,(0,0,8.3),St2,v=12); blob(4.4,(0,0,9.2),Dm,scale=(1,1,1.1),sub=2,seed=0); cone(0.2,2,(0,0,14.3),Au,v=6)
    x,y=8.5,-4
    box(3,3,10,(x,y,5),St); cone(1.6,12,(x,y,16),St,v=8,r2=1.3); box(3.6,3.6,0.6,(x,y,10.3),St2,bev=0.1)
    cone(1.9,0.6,(x,y,22.3),St2,v=8); cone(1.0,5,(x,y,25),St,v=8,r2=0.7); cone(0.9,2.4,(x,y,28.7),Dm,v=8,r2=0); cone(0.12,1.6,(x,y,30.6),Au,v=5)
    for k in range(5): box(1.2,0.15,2.4,(-5+k*2.5,-6.05,2.6),GLOW(),bev=0)
    box(14.2,0.12,0.14,(0,-6.2,6.4),NEON(),bev=0)

@build
def mg_baobabs():  # allée de baobabs
    Bk=mat('9b7b64'); Lf=mat('4f8a3b'); Gr=mat('b5764a')
    box(8,40,0.3,(0,0,0.15),Gr,bev=0)
    rnd=random.Random(7)
    for i,y in enumerate([-16,-8,0,8,16]):
        for sx in (-1,1):
            x=sx*5.5; h=rnd.uniform(13,17); r=rnd.uniform(1.2,1.6)
            cone(r,h,(x,y,h/2),Bk,v=8,r2=r*0.75)
            for k in range(5):
                a=k/5*math.tau+rnd.uniform(-.3,.3); L=rnd.uniform(1.5,2.4)
                p1=(x+math.cos(a)*L,y+math.sin(a)*L,h+rnd.uniform(0.6,1.4))
                tube((x,y,h-0.4),p1,0.25,Bk,v=5,r2=0.12); blob(0.8,p1,Lf,scale=(1.3,1.3,0.55),seed=i*10+k)

@build
def mg_arbre_geant():
    Bk=mat('6b4a33'); Lf=mat('2f7a3e'); Lf2=mat('3e8f47'); Vn=mat('5aa04a')
    cone(2.2,16,(0,0,8),Bk,v=9,r2=1.3)
    for k in range(5):
        a=k/5*math.tau; tube((math.cos(a)*1.6,math.sin(a)*1.6,2.0),(math.cos(a)*4,math.sin(a)*4,0),0.6,Bk,v=5,r2=0.3)
    rnd=random.Random(3)
    for k in range(8):
        a=k/8*math.tau; r=rnd.uniform(3,6); p=(math.cos(a)*r,math.sin(a)*r,15+rnd.uniform(0,3))
        tube((0,0,13),p,0.45,Bk,v=5,r2=0.25); blob(3.2,p,Lf if k%2 else Lf2,scale=(1.2,1.2,0.6),seed=k)
    blob(4,(0,0,19),Lf,scale=(1.3,1.3,0.6),seed=9)
    for k in range(3): blob(0.35,(1.5*math.cos(k*2),1.5*math.sin(k*2),9+k*1.5),mat('ffb347',3.0),seed=k)  # fleurs chaudes

@build
def mg_paillote():
    Wd=mat('a0673a'); Th=mat('e0b45c'); Sd=mat('f1d9a7')
    blob(6,(0,0,-0.8),Sd,scale=(1.6,1.3,0.2),seed=4)
    box(6,5,0.4,(0,0,1.0),Wd,bev=0.08)
    for sx in (-2.6,2.6):
        for sy in (-2.1,2.1): cone(0.15,3.6,(sx,sy,1.0+1.8-0.6),Wd,v=6); cone(0.15,1.0,(sx,sy,0.4),Wd,v=6)
    cone(4.8,2.6,(0,0,5.0),Th,v=4,r2=0.2,rot=(0,0,math.pi/4))
    box(4.2,0.1,1.2,(0,-2.4,1.9),GLOW(),bev=0); box(5.8,0.1,0.12,(0,-2.55,3.7),NEONP(),bev=0)

@build
def mg_cases_rouges():  # maisons hautes en terre rouge (Hautes Terres)
    Er=mat('b8583c'); Er2=mat('a04a32'); Rf=mat('d9a35a'); Wd=mat('6b4a33')
    for i,(x,y,f) in enumerate([(0,0,2),(7,2,2),(-6,3,1),(3,-6,1)]):
        h=2.8*f; box(5,4,h,(x,y,h/2),Er if i%2 else Er2,bev=0.1); gable(5.6,4.6,2.6,(x,y,h),Rf,axis='x')
        box(5.2,0.6,0.15,(x,y-2.3,2.9),Wd,bev=0) if f>1 else None
        for k in range(f): box(0.8,0.1,1.0,(x-1.2,y-2.03,1.4+2.8*k),GLOW(),bev=0); box(0.8,0.1,1.0,(x+1.2,y-2.03,1.4+2.8*k),GLOW(),bev=0)
    box(5.2,0.1,0.12,(0,-2.1,5.5),NEON(),bev=0)

@build
def za_phare():  # phare du Cap
    Wt=mat('f3efe6'); Rd=mat('d9352b'); Rk=mat('6b6158'); Gl=mat('ffe08a',5.0)
    blob(5,(0,0,-1.4),Rk,scale=(1.4,1.2,0.5),seed=6)
    for k in range(5): cone(1.8-k*0.18,4,(0,0,2+k*4),Wt if k%2==0 else Rd,v=10,r2=1.8-(k+1)*0.18)
    cone(1.3,0.4,(0,0,22.2),Rk,v=10); cone(0.8,1.6,(0,0,23.2),Gl,v=8); cone(1.0,1.2,(0,0,24.6),Rd,v=8,r2=0.1)
    box(3,4,2.6,(2.6,0,1.3),Wt,bev=0.08); gable(3.4,4.4,1.2,(2.6,0,2.6),Rd)
    box(1.0,0.1,1.2,(2.6,-2.03,1.4),GLOW(),bev=0); cone(1.82,0.15,(0,0,4.05),NEON(),v=10)

@build
def za_lodge():  # lodge de safari
    Wd=mat('8a5a34'); Th=mat('c9a45a'); Cv=mat('e9dcc0'); Gr=mat('a59a52')
    box(16,10,0.3,(0,0,0.15),Gr,bev=0)
    box(8,5,0.6,(0,0,1.6),Wd,bev=0.08)
    for sx in (-3.6,3.6):
        for sy in (-2.2,2.2): cone(0.18,1.6,(sx,sy,0.8),Wd,v=6); cone(0.12,3.2,(sx,sy,3.5),Wd,v=6)
    box(7,4,2.4,(0,0,3.1),Cv,bev=0.1); cone(6.2,2.6,(0,0,5.6),Th,v=4,r2=0.3,rot=(0,0,math.pi/4))
    for x in (-5.5,5.5): gable(3,3.6,2.4,(x,3,0.3),Cv,axis='y')
    box(5,0.1,1.4,(0,-2.03,3.0),GLOW(),bev=0); box(7.6,0.12,0.12,(0,-2.6,1.95),NEON(),bev=0)

@build
def za_ferme_cap():  # ferme cap-hollandaise
    Wt=mat('f3efe6'); Th=mat('5a4a3a'); Gn=mat('3c6b4a'); Vn=mat('5a8a3a')
    box(16,6,4,(0,0,2),Wt,bev=0.1); gable(16.6,6.6,3,(0,0,4),Th,axis='x')
    box(4,1.2,6.6,(0,-3.3,3.3),Wt,bev=0.1)
    import bmesh
    for k in range(3): box(4.2-k*1.2,1.0,0.8,(0,-3.4,6.9+k*0.8),Wt,bev=0.1)  # pignon à volutes simplifié
    for x in (-6,-3.5,3.5,6): box(1.0,0.1,1.6,(x,-3.03,2.1),GLOW(),bev=0); box(1.2,0.1,1.8,(x,-3.05,2.1),Gn,bev=0) if False else None
    box(1.4,0.1,2.4,(0,-3.92,1.2),GLOW(),bev=0)
    for r in range(4): box(1.0,12,1.0,(-6+r*4,14,0.5),Vn,bev=0.2)  # rangs de vigne
    box(15.8,0.12,0.12,(0,-3.08,3.9),NEON(),bev=0)

@build
def za_eolienne():  # pompe éolienne du Karoo
    Mt=mat('9aa0a8'); Mt2=mat('d9352b'); Wt=mat('2f6fd6',rough=0.3); St=mat('b5a48a')
    for sx in (-1,1):
        for sy in (-1,1): tube((sx*1.6,sy*1.6,0),(sx*0.3,sy*0.3,10),0.08,Mt,v=4)
    for z in (3,6.5): box(2.4-z*0.2,0.06,0.06,(0,-1.6+z*0.13,z),Mt,bev=0); box(0.06,2.4-z*0.2,0.06,(1.6-z*0.13,0,z),Mt,bev=0)
    for k in range(12):
        a=k/12*math.tau; tube((0,-0.6,10.5),(math.cos(a)*2.4,-0.6,10.5+math.sin(a)*2.4),0.12,Mt2 if k%2 else Mt,v=4,r2=0.3)
    box(0.1,3.4,1.2,(0,1.8,10.5),Mt2,bev=0)
    cone(2.6,1.6,(4,1,0.8),St,v=12); cone(2.4,0.1,(4,1,1.55),Wt,v=12)
    box(4.8,0.1,0.12,(4,-1.5,1.4),NEON(),bev=0)

# ---------- Lot 3 : Argentine, Mexique, Canada ----------
@build
def ar_estancia():
    Wt=mat('f3efe6'); Rf=mat('c8553d'); Wd=mat('8a5a34'); Gr=mat('7aa04a')
    box(20,14,0.3,(0,0,0.15),Gr,bev=0)
    box(12,6,3.6,(0,0,2.1),Wt,bev=0.1); gable(12.8,6.8,2.2,(0,0,3.9),Rf,axis='x')
    box(12,1.8,0.2,(0,-3.9,3.0),Rf,bev=0)
    for x in (-5,-2.5,0,2.5,5): cone(0.12,2.8,(x,-4.7,1.7),Wd,v=6)
    for x in (-4,-1.3,1.3,4): box(1.0,0.1,1.6,(x,-3.03,2.0),GLOW(),bev=0)
    cone(1.4,4,(8,4,2.3),Wd,v=8); cone(1.6,1.2,(8,4,4.9),Rf,v=8,r2=0.1)  # réservoir
    for k in range(6): box(0.15,0.15,1.2,(-9+k*1.6,-6.5,0.9),Wd,bev=0)
    box(9,0.12,0.12,(0,-6.5,1.3),Wd,bev=0)
    box(11.8,0.12,0.12,(0,-3.08,3.6),NEON(),bev=0)

@build
def ar_caminito():  # La Boca : maisons de tôle colorées
    cols=['f2c14e','4d9de0','e15554','3bb273','f78154','7768ae','22b8c9']
    Rf=mat('9aa0a8')
    rnd=random.Random(8); x=-12
    for i in range(7):
        w=rnd.uniform(3,4); f=rnd.randint(1,3); h=2.8*f
        box(w,5,h,(x+w/2,0,h/2),mat(cols[i%7]),bev=0.06); gable(w+0.3,5.4,1.2,(x+w/2,0,h),Rf,axis='y')
        for k in range(f):
            box(0.8,0.1,1.2,(x+w/2,-2.53,1.5+2.8*k),GLOW(),bev=0)
            if k: box(w*0.8,0.8,0.1,(x+w/2,-2.9,2.8*k),mat(cols[(i+3)%7]),bev=0)
        x+=w+0.1
    box(x+12,0.12,0.12,(-12+(x+12)/2,-2.6,2.8),NEONP(),bev=0)

@build
def ar_christ_andes():
    St=mat('8d8a86'); Br=mat('6f8f7a'); Rk=mat('6b6158')
    blob(4,(0,0,-1),Rk,scale=(1.3,1.3,0.5),seed=4)
    cone(2.4,3,(0,0,1.5),St,v=8,r2=1.8); cone(1.6,4,(0,0,5),St,v=8,r2=1.0); box(1.4,1.4,1.0,(0,0,7.5),St,bev=0.1)
    cone(0.55,4.6,(0,0,10.3),Br,v=8,r2=0.4)
    box(4.6,0.5,0.5,(0,0,11.6),Br,bev=0.1)  # bras
    blob(0.45,(0,0,13.1),Br,seed=1); box(0.12,1.6,0.12,(0.8,0,11),Br,bev=0) 
    box(2.2,0.1,0.12,(0,-0.72,7.5),NEON(),bev=0)

@build
def mx_palapa():
    Wd=mat('8a5a34'); Th=mat('d9a35a'); Sd=mat('f1d9a7'); Wt=mat('2fb8c8',rough=0.2)
    blob(7,(0,0,-1),Sd,scale=(1.6,1.2,0.2),seed=5)
    for k in range(8): a=k/8*math.tau; cone(0.15,3.2,(math.cos(a)*3.2,math.sin(a)*3.2,1.6),Wd,v=6)
    cone(5,3.6,(0,0,5.0),Th,v=10,r2=0.2); box(4,1,1,(0,0,0.5),Wd,bev=0.1)
    for x in (-1.2,0,1.2): box(0.6,0.6,0.1,(x,0,1.05),GLOW(),bev=0)
    blob(2.4,(6,3,-0.3),Wt,scale=(1.4,1,0.15),seed=2)
    cone(5.05,0.12,(0,0,3.35),NEONP(),v=10)

@build
def mx_hacienda():
    Wl=mat('e7b87a'); Wl2=mat('c8553d'); Rf=mat('b8583c'); Wd=mat('5a3626')
    box(16,12,0.3,(0,0,0.15),mat('c9a46a'),bev=0)
    box(14,4,4,(0,-3,2),Wl,bev=0.1); box(4,10,4,(-5,2,2),Wl,bev=0.1); box(4,10,4,(5,2,2),Wl,bev=0.1)
    for b in [(14.4,4.4,(0,-3,4)),(4.4,10.4,(-5,2,4)),(4.4,10.4,(5,2,4))]: box(b[0],b[1],0.4,b[2],Rf,bev=0.1)
    for x in (-4.5,-1.5,1.5,4.5):
        box(1.4,0.1,2.2,(x,-5.03,1.4),GLOW(),bev=0)
    box(2.4,1.2,6.6,(0,-5,3.3),Wl2,bev=0.1); cone(1.4,1.6,(0,-5,7.4),Rf,v=4,r2=0.1,rot=(0,0,math.pi/4))
    cone(0.3,0.5,(0,-5.65,5.4),mat('e8b84a',rough=0.4),v=8,rot=(math.pi/2,0,0))
    box(14,0.12,0.12,(0,-5.1,3.7),NEON(),bev=0)

@build
def ca_hotel_rocheuses():  # grand hôtel de montagne (château ferroviaire)
    St=mat('b6a58a'); Rf=mat('3f6b5a'); Wd=mat('5a3626')
    box(18,8,9,(0,0,4.5),St,bev=0.12); gable(18.6,8.6,4.6,(0,0,9),Rf,axis='x')
    box(6,6,15,(0,-1,7.5),St,bev=0.12); cone(4.4,6,(0,-1,18),Rf,v=4,r2=0,rot=(0,0,math.pi/4))
    for x in (-8,8): box(3.6,3.6,11,(x,0,5.5),St,bev=0.1); cone(2.6,4,(x,0,13),Rf,v=4,r2=0,rot=(0,0,math.pi/4))
    for z in (2,4.5,7):
        for x in (-6,-4,-2,2,4,6): box(0.8,0.1,1.1,(x,-4.03,z),GLOW(),bev=0)
    for z in (9.5,12): box(0.9,0.1,1.2,(0,-4.03,z),GLOW(),bev=0)
    box(18,0.12,0.12,(0,-4.1,8.6),NEON(),bev=0)

@build
def ca_chateau_quebec():  # Château Frontenac
    Br=mat('a8553a'); Br2=mat('8f4430'); Rf=mat('3f7a6a'); St=mat('cfc2a8')
    box(22,10,0.6,(0,0,0.3),St,bev=0.1)
    box(16,8,10,(0,0,5.6),Br,bev=0.1); gable(16.6,8.6,6,(0,0,10.6),Rf,axis='x')
    box(6,6,20,(0,-1,10.6),Br2,bev=0.1); cone(4.6,9,(0,-1,25.1),Rf,v=4,r2=0,rot=(0,0,math.pi/4))
    for x in (-9,9): cone(2.2,12,(x,-2,6.6),Br,v=8); cone(2.4,5,(x,-2,15.1),Rf,v=8,r2=0.1)
    for z in (3,5.5,8):
        for x in (-6,-4,4,6): box(0.8,0.1,1.2,(x,-4.03,z),GLOW(),bev=0)
    for z in (13,16,19): box(1.0,0.1,1.4,(0,-4.03,z),GLOW(),bev=0)
    box(16,0.12,0.12,(0,-4.1,10.2),NEON(),bev=0)

@build
def ca_totem():  # station-service avec totem (Transcanadienne)
    Wt=mat('f3efe6'); Rd=mat('d9352b'); Dk=mat('3a3043'); Gr=mat('6b6158')
    box(18,12,0.2,(0,0,0.1),Gr,bev=0)
    box(14,8,0.6,(0,0,5.2),Wt,bev=0.08); box(14.2,8.2,0.5,(0,0,5.7),Rd,bev=0)
    for x in (-5,5): box(0.5,0.5,5,(x,0,2.6),Wt,bev=0.05)
    for x in (-2.5,2.5): box(1,1.6,1.6,(x,0,0.9),Rd,bev=0.08)
    box(8,5,3.6,(0,8,1.9),Wt,bev=0.08); box(6,0.1,1.6,(0,5.47,1.6),GLOW(),bev=0)
    box(0.6,0.6,10,(10,-4,5),Dk,bev=0.05); box(3.6,0.6,3.6,(10,-4,10.4),Rd,bev=0.1)
    box(3.0,0.1,2.8,(10,-4.33,10.4),mat('ffffff',2.0),bev=0)
    box(14,0.1,0.14,(0,-4.12,5.25),NEON(),bev=0); box(3.7,0.1,0.14,(10,-4.33,12.3),NEON(),bev=0)

# ---------- Lot 4 : Norvège, Japon, Chine, Inde, Australie, Nouvelle-Zélande, États-Unis ----------
@build
def no_cabane_lac():  # cabane sur pilotis
    Wd=mat('b03a2e'); Wh=mat('f3efe6'); Rf=mat('3a3043'); Pl=mat('5a3626')
    for sx in (-2,2):
        for sy in (-1.6,1.6): cone(0.15,3,(sx,sy,0.5),Pl,v=6)
    box(6,5,0.3,(0,0,1.9),Pl,bev=0.05); box(5,4,3,(0,0,3.5),Wd,bev=0.08); gable(5.6,4.6,2,(0,0,5),Rf,axis='x')
    for x in (-1.3,1.3): box(0.9,0.1,1.0,(x,-2.03,3.6),GLOW(),bev=0); box(1.1,0.12,1.2,(x,-2.0,3.6),Wh,bev=0)
    box(1.2,4,0.2,(3.6,0,1.9),Pl,bev=0)
    box(5,0.1,0.12,(0,-2.1,4.9),NEON(),bev=0)

@build
def no_village_fjord():
    cols=['b03a2e','f2c14e','f3efe6','2f6fd6','b03a2e']; Rf=mat('3a3043'); Pl=mat('5a3626')
    for i,c in enumerate(cols):
        x=-10+i*5; box(4,6,3.4+i%2,(x,0,1.7+(i%2)/2),mat(c),bev=0.08); gable(4.4,6.4,2,(x,0,3.4+i%2),Rf,axis='y')
        box(1,0.1,1.1,(x,-3.03,1.8),GLOW(),bev=0)
        for sy in (-2,2): cone(0.15,2,(x+1.6,sy-5,0),Pl,v=5)
    box(26,3,0.25,(0,-5,1.0),Pl,bev=0)
    box(24,0.1,0.12,(0,-6.55,1.15),NEON(),bev=0)

@build
def no_observatoire():
    Wt=mat('e9eef2'); Dm=mat('c9ced6'); Dk=mat('3a3043')
    cone(4,6,(0,0,3),Wt,v=12)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,radius=3.9,location=(0,0,6)); bpy.context.object.data.materials.append(Dm)
    box(1.2,8.2,0.4,(0,0,9.6),Dk,bev=0,rot=(0,0,0.4))
    box(3,3,2.5,(5,0,1.25),Wt,bev=0.08); box(1,0.1,1.4,(5,-1.53,1.2),GLOW(),bev=0)
    cone(4.05,0.15,(0,0,0.8),NEON(),v=12)

@build
def no_globe_cap_nord():
    Mt=mat('b9c0c8'); St=mat('6b6158')
    box(5,5,1.2,(0,0,0.6),St,bev=0.15)
    for k in range(6):
        bpy.ops.mesh.primitive_torus_add(major_radius=3,minor_radius=0.12,major_segments=24,minor_segments=4,location=(0,0,5),rotation=(math.pi/2,0,k*math.pi/6))
        bpy.context.object.data.materials.append(Mt)
    bpy.ops.mesh.primitive_torus_add(major_radius=3,minor_radius=0.14,major_segments=24,minor_segments=4,location=(0,0,5)); bpy.context.object.data.materials.append(NEON())
    cone(0.3,2,(0,0,1.8),Mt,v=6)

@build
def jp_torii():
    Rd=mat('d9352b'); Dk=mat('2b2440'); Pk=mat('f6a6c8'); Pk2=mat('f9c6dc'); Bk=mat('5a3a28')
    for x in (-3,3): cone(0.4,7,(x,0,3.5),Rd,v=8)
    box(9,0.8,0.6,(0,0,7.2),Dk,bev=0.1); box(8,0.6,0.5,(0,0,6.0),Rd,bev=0.08); box(0.5,0.5,1.2,(0,0,6.6),Rd,bev=0)
    for x in (-8,8):
        cone(0.4,4,(x,2,2),Bk,v=6)
        for k in range(4): blob(1.6,(x+math.cos(k*1.6)*1.2,2+math.sin(k*1.6)*1.2,4.8+k%2*0.6),Pk if k%2 else Pk2,scale=(1.2,1.2,0.8),seed=k)
    box(8.2,0.1,0.12,(0,-0.45,5.6),NEON(),bev=0)

@build
def jp_tour_ecrans():  # tour à écrans (Shibuya)
    Dk=mat('2b2440'); Gl=mat('3a4a6a'); Sc=[mat('ff4fa3',3.0),mat('22e8ff',3.0),mat('ffc27a',3.0)]
    box(10,10,30,(0,0,15),Dk,bev=0.1)
    for k in range(12): box(10.05,10.05,0.12,(0,0,2+k*2.4),Gl,bev=0)
    box(8,0.2,6,(0,-5.1,20),Sc[0],bev=0); box(0.2,7,9,(5.1,0,12),Sc[1],bev=0); box(8,0.2,3,(0,-5.1,10),Sc[2],bev=0)
    box(3,3,4,(0,0,32),Dk,bev=0.1); cone(0.15,4,(0,0,36),Gl,v=5)
    box(10.2,0.12,0.15,(0,-5.15,29.8),NEON(),bev=0)

@build
def jp_tribune():
    Wt=mat('f3efe6'); Rd=mat('d9352b'); Gr=mat('9aa0a8')
    for k in range(5): box(30,2,1,(0,k*2,0.5+k*1),Gr,bev=0.05)
    for x in (-14,-7,0,7,14): box(0.4,0.4,8,(x,9,4),Wt,bev=0)
    box(32,12,0.4,(0,4,8.2),Rd,bev=0.08,rot=(-0.12,0,0))
    box(30,0.1,0.15,(0,-1.05,0.95),NEON(),bev=0)

@build
def cn_muraille():
    St=mat('a89a80'); St2=mat('8d8070'); Rf=mat('3a3043')
    for k in range(5):
        x=k*10; z=k*1.5
        box(10.4,4,4,(x,0,2+z),St,bev=0.1)
        for m in range(5): box(1,4.2,0.8,(x-4+m*2,0,4.4+z),St2,bev=0.05)
    for k in (0,2,4):
        x=k*10; z=k*1.5; box(5,5,7,(x,0,3.5+z),St2,bev=0.1); gable(5.6,5.6,2,(x,0,7+z),Rf,axis='x')
        box(1,0.1,1.4,(x,-2.53,5+z),GLOW(),bev=0)
    box(42,0.1,0.12,(20,-2.05,3.9),NEON(),bev=0)

@build
def cn_pavillon_rizieres():
    Rd=mat('b03a2e'); Rf=mat('3a5a4a'); Gr=mat('7ac043'); Wt=mat('8fd3ff',rough=0.2)
    for k in range(4): box(18-k*3,14-k*2.4,1,(0,0,0.5+k*1),Gr if k%2 else mat('5aa04a'),bev=0.2)
    for k in range(3): box(18-k*3+0.2,0.3,0.15,(0,-(7-k*1.2),1.02+k),Wt,bev=0)
    z=4
    for sx in (-1.6,1.6):
        for sy in (-1.6,1.6): cone(0.18,3,(sx,sy,z+1.5),Rd,v=6)
    cone(4,1.4,(0,0,z+3.6),Rf,v=4,r2=1,rot=(0,0,math.pi/4)); cone(1.2,1.0,(0,0,z+4.8),Rf,v=4,r2=0,rot=(0,0,math.pi/4))
    box(4.6,0.1,0.12,(0,-2.3,z+2.9),NEON(),bev=0)

@build
def in_echoppes():  # bazar et rickshaws
    cols=['e15554','f2c14e','3bb273','4d9de0']; Ck=mat('2b2440'); Yl=mat('f2c14e'); Gn=mat('2e8b57')
    for i,c in enumerate(cols):
        x=-9+i*6; box(5,4,3,(x,0,1.5),mat('d8c3a0'),bev=0.06); box(5.4,2,0.15,(x,-2.8,3),mat(c),bev=0,rot=(0.25,0,0))
        box(4,0.1,1.6,(x,-2.03,1.3),GLOW(),bev=0)
    def rick(x,y):
        box(2.2,1.4,1.4,(x,y,1.0),Yl,bev=0.15); box(2.2,1.4,0.15,(x,y,2.0),Gn,bev=0.05)
        for dx in (-0.7,0.7): cone(0.35,0.2,(x+dx,y-0.75,0.35),Ck,v=8,rot=(math.pi/2,0,0))
        cone(0.35,0.2,(x+1.2,y,0.35),Ck,v=8,rot=(math.pi/2,0,0))
    rick(-6,-6); rick(2,-6.5)
    box(24,0.1,0.12,(-0,-2.1,2.9),NEONP(),bev=0)

@build
def in_eglise_goa():
    Wt=mat('f3efe6'); Rf=mat('c8553d'); Yl=mat('f2c14e')
    box(8,14,7,(0,0,3.5),Wt,bev=0.1); gable(8.6,14.6,3,(0,0,7),Rf)
    box(10,1.2,10,(0,-7,5),Wt,bev=0.1); box(5,1,2.4,(0,-7.1,11.2),Wt,bev=0.1); box(0.3,0.2,1.6,(0,-7.65,13.2),Yl,bev=0); box(1,0.2,0.3,(0,-7.65,13.4),Yl,bev=0)
    for sx in (-4,4): box(2,2,13,(sx,-7,6.5),Wt,bev=0.1); cone(1.2,1.6,(sx,-7,13.8),Yl,v=8,r2=0.1)
    box(2,0.1,3,(0,-7.65,1.5),GLOW(),bev=0)
    for x in (-2,2): box(0.8,0.1,1.6,(x,-7.65,6),GLOW(),bev=0)
    box(10.2,0.1,0.14,(0,-7.65,9.9),NEON(),bev=0)

@build
def in_monastere():
    Wt=mat('f3efe6'); Rd=mat('8f2d2a'); Au=mat('e8b84a',rough=0.4); Rk=mat('8d8a86')
    blob(9,(0,0,-2),Rk,scale=(1.3,1.0,0.4),seed=3)
    box(16,8,6,(0,0,3),Wt,bev=0.1); box(16.2,8.2,1.2,(0,0,6.6),Rd,bev=0.05)
    box(8,6,4,(0,0,9.2),Wt,bev=0.1); box(8.2,6.2,1,(0,0,11.6),Rd,bev=0.05); cone(1.2,1.6,(0,0,12.9),Au,v=8,r2=0.2)
    for x in (-6,-3,3,6): box(1,0.1,1.6,(x,-4.03,3.6),GLOW(),bev=0)
    for k in range(9): box(1.2,0.04,0.8,(-8+k*2,-6,7.5-abs(k-4)*0.4),mat(['e15554','f2c14e','3bb273','4d9de0','f3efe6'][k%5]),bev=0)
    box(16,0.1,0.14,(0,-4.12,6.0),NEON(),bev=0)

@build
def in_camion():  # camion décoré
    Cb=mat('f2c14e'); Bd=mat('e15554'); Bl=mat('2f6fd6'); Ck=mat('2b2440'); Gr=mat('3bb273')
    box(2.6,2.6,2.4,(4,0,2.0),Cb,bev=0.15); box(2.7,2.8,0.8,(4.1,0,3.6),Gr,bev=0.1)
    box(7,2.8,3.4,(-1,0,2.5),Bd,bev=0.12); box(7.1,2.9,0.5,(-1,0,4.4),Bl,bev=0.08)
    for x in (-3.5,-1.5,4): cone(0.55,0.4,(x,-1.45,0.6),Ck,v=10,rot=(math.pi/2,0,0)); cone(0.55,0.4,(x,1.45,0.6),Ck,v=10,rot=(math.pi/2,0,0))
    box(1.6,0.1,1.0,(5.3,0,2.6),mat('8fd3ff',rough=0.2),bev=0,rot=(0,0,math.pi/2))
    for k in range(5): box(0.8,0.1,0.8,(-4+k*1.5,-1.43,2.5),mat(['f2c14e','3bb273','f3efe6','4d9de0','ff8a3d'][k]),bev=0)
    box(7,0.1,0.12,(-1,-1.47,4.1),NEONP(),bev=0)

@build
def au_eolienne_outback():
    Mt=mat('9aa0a8'); Rd=mat('c8553d'); Wt=mat('2f6fd6',rough=0.3); Er=mat('b8583c')
    blob(5,(0,0,-1),Er,scale=(1.4,1.2,0.25),seed=1)
    for sx in (-1,1):
        for sy in (-1,1): tube((sx*1.4,sy*1.4,0),(sx*0.25,sy*0.25,9),0.08,Mt,v=4)
    for k in range(10): a=k/10*math.tau; tube((0,-0.5,9.5),(math.cos(a)*2.2,-0.5,9.5+math.sin(a)*2.2),0.12,Mt,v=4,r2=0.3)
    box(0.1,3,1.1,(0,1.6,9.5),Rd,bev=0)
    box(4,2,1.6,(4,2,0.8),Mt,bev=0.05); box(3.8,1.8,0.1,(4,2,1.55),Wt,bev=0)
    box(4.1,0.1,0.12,(4,0.95,1.4),NEON(),bev=0)

@build
def au_ponton():
    Wd=mat('a0673a'); Wt=mat('f3efe6'); Bl=mat('22b8c9'); Rd=mat('e15554')
    box(14,8,0.5,(0,0,0.8),Wd,bev=0.08)
    for sx in (-6,6):
        for sy in (-3,3): cone(0.2,2,(sx,sy,0),Wd,v=6)
    box(5,4,2.6,(-3,0,2.4),Wt,bev=0.08); box(6,5,0.3,(-3,0,3.9),Bl,bev=0.05)
    box(1.8,0.1,1.2,(-3,-2.03,2.4),GLOW(),bev=0)
    for k in range(3): box(0.15,0.15,3,(3+k*1.5,0,2.5),Wt,bev=0); cone(1.2,0.8,(3+k*1.5,0,4.2),Rd if k%2 else Bl,v=8,r2=0.05)
    box(14,0.1,0.12,(0,-4.05,1.05),NEON(),bev=0)

@build
def au_road_train():
    Cb=mat('e15554'); Tr=mat('c9ced6'); Ck=mat('2b2440'); Ch=mat('9aa0a8')
    box(3,2.6,3,(7,0,2.1),Cb,bev=0.15); box(2,2.6,1.6,(9,0,1.4),Cb,bev=0.15)
    box(1.4,0.1,1,(9.8,0,1.8),mat('8fd3ff',rough=0.2),bev=0,rot=(0,0,math.pi/2))
    for k in range(3):
        x=2-k*9; box(8,2.6,2.8,(x,0,2.2),Tr,bev=0.1)
        for dx in (-2.5,2.5): cone(0.5,0.3,(x+dx,-1.35,0.5),Ck,v=10,rot=(math.pi/2,0,0)); cone(0.5,0.3,(x+dx,1.35,0.5),Ck,v=10,rot=(math.pi/2,0,0))
        box(8,0.1,0.12,(x,-1.33,3.4),NEON(),bev=0)
    for dx in (6,8.5): cone(0.5,0.3,(dx,-1.35,0.5),Ck,v=10,rot=(math.pi/2,0,0)); cone(0.5,0.3,(dx,1.35,0.5),Ck,v=10,rot=(math.pi/2,0,0))
    cone(0.15,2.4,(6,1,4.6),Ch,v=6)

@build
def nz_refuge_glacier():
    Rd=mat('d9352b'); Rf=mat('9aa0a8'); Sn=mat('e9eef2'); Rk=mat('8d8a86')
    blob(5,(0,0,-1.2),Rk,scale=(1.3,1.1,0.4),seed=2); blob(4,(0,0,-0.6),Sn,scale=(1.2,1.0,0.2),seed=5)
    box(6,4,2.8,(0,0,1.4),Rd,bev=0.08); gable(6.4,4.4,1.4,(0,0,2.8),Rf,axis='x')
    for x in (-1.5,1.5): box(0.9,0.1,0.9,(x,-2.03,1.6),GLOW(),bev=0)
    box(6,0.1,0.12,(0,-2.1,2.7),NEON(),bev=0)

@build
def nz_maison_colline():  # maison de colline (porte ronde, toit d'herbe)
    Gr=mat('5aa04a'); Gr2=mat('7ac043'); Wd=mat('a0673a'); Yl=mat('f2c14e'); Wt=mat('f3efe6')
    blob(7,(0,2,0),Gr,scale=(1.3,1.0,0.6),sub=2,seed=1)
    box(14,4,0.2,(0,-4.5,0.1),Gr2,bev=0)
    cone(1.6,0.3,(0,-4.0,1.7),Yl,v=16,rot=(math.pi/2,0,0)); cone(1.9,0.25,(0,-3.9,1.7),Wd,v=16,rot=(math.pi/2,0,0))
    for x in (-3.4,3.4): cone(0.7,0.2,(x,-3.6,1.9),GLOW(),v=12,rot=(math.pi/2,0,0))
    for k in range(5): box(0.12,0.12,0.8,(-5+k*0.6,-6,0.5),Wt,bev=0)
    box(3,0.12,0.12,(-3.8,-6,0.8),Wt,bev=0)
    cone(1.95,0.1,(0,-4.12,1.7),NEON(),v=16,rot=(math.pi/2,0,0))

@build
def us_diner():
    Mt=mat('c9ced6'); Rd=mat('e15554'); Tl=mat('22b8c9'); Dk=mat('2b2440')
    box(14,5,3.2,(0,0,1.8),Mt,bev=0.3); box(14.2,5.2,0.5,(0,0,0.45),Rd,bev=0.1)
    for k in range(8): box(1.2,0.1,1.2,(-5.6+k*1.6,-2.53,2.2),GLOW(),bev=0)
    box(14.2,5.2,0.3,(0,0,3.5),Tl,bev=0.1)
    box(0.5,0.5,8,(9,-2,4),Dk,bev=0); box(5,0.6,2,(9,-2,8.4),Rd,bev=0.1); box(4.4,0.1,1.4,(9,-2.33,8.4),mat('ffc27a',3.0),bev=0)
    box(14,0.1,0.14,(0,-2.6,3.2),NEONP(),bev=0); box(5.1,0.1,0.14,(9,-2.33,9.5),NEON(),bev=0)

@build
def us_gratte_ciel():  # gratte-ciel Art déco à flèche
    St=mat('c9c2b4'); St2=mat('a8a092'); Mt=mat('d9dde3',rough=0.35); Dk=mat('2b2440')
    box(14,14,30,(0,0,15),St,bev=0.1)
    box(11,11,14,(0,0,37),St2,bev=0.1); box(8,8,8,(0,0,48),St,bev=0.1)
    for k in range(4): cone(3.6-k*0.8,2.4,(0,0,53.2+k*2.4),Mt,v=8,r2=3.0-k*0.8)
    cone(0.4,14,(0,0,69),Mt,v=6,r2=0.05)
    for z in range(2,30,3):
        for x in (-4.5,-1.5,1.5,4.5): box(0.8,0.1,1.4,(x,-7.03,z),GLOW() if (z+x)%2 else mat('3a3043'),bev=0)
    box(11.2,0.1,0.15,(0,-5.6,43.8),NEON(),bev=0)

@build
def us_tribune():
    Wt=mat('f3efe6'); Rd=mat('e15554'); Bl=mat('2f6fd6'); Gr=mat('9aa0a8')
    for k in range(6): box(36,2,1,(0,k*2,0.5+k*1),Gr,bev=0.05)
    for x in range(-16,17,8): box(0.4,0.4,9,(x,11,4.5),Wt,bev=0)
    box(38,14,0.4,(0,5,9.2),Bl,bev=0.08,rot=(-0.12,0,0))
    for k in range(7): box(36/7,0.1,0.8,(-18+36/14+k*36/7,-1.05,0.6),Rd if k%2 else Wt,bev=0)
    box(36,0.1,0.15,(0,-1.1,1.1),NEON(),bev=0)

# ---------- Canada : lac turquoise façon Banff (Adrien 13/12) ----------
@build
def ca_lac_banff():
    Wt=mat('00b0d0',0.9,rough=0.7); Wt2=mat('0090b8',0.8,rough=0.7); Rk=mat('8d8a86'); Rk2=mat('6f6c6a'); Sn=mat('f3f6fa')
    Pn=mat('1f5a3e'); Pn2=mat('2a6b48'); Tr=mat('5a3a28'); Rd=mat('d9352b'); Wd=mat('8a5a34'); Sh=mat('b9a98c')
    rnd=random.Random(11)
    # rive et lac (ellipse 70 x 40)
    cone(36,0.6,(0,0,0.0),Sh,v=24); o=bpy.context.object; o.scale=(1,0.62,1)
    cone(32,0.3,(0,0,0.35),Wt,v=24); o=bpy.context.object; o.scale=(1,0.58,1)
    cone(20,0.32,(6,4,0.36),Wt2,v=18); o=bpy.context.object; o.scale=(1,0.5,1)
    # sommets derrière le lac (+y), roches + neige
    for k,(x,h,w) in enumerate([(-30,22,18),(-10,30,22),(12,26,20),(32,20,16)]):
        y=36+rnd.uniform(-3,3)
        cone(w,h,(x,y,h/2),Rk if k%2 else Rk2,v=5,r2=0,rot=(0,0,rnd.uniform(0,1)))
        cone(w*0.32,h*0.32,(x,y,h*0.84),Sn,v=5,r2=0,rot=(0,0,rnd.uniform(0,1)))
    # éboulis au pied (Moraine)
    for k in range(10): blob(rnd.uniform(1.5,3),(rnd.uniform(-34,34),rnd.uniform(18,24),0.5),Rk2,scale=(1.3,1,0.6),seed=k)
    # forêt de sapins autour
    def pine(x,y,h):
        cone(0.3,h*0.25,(x,y,h*0.12),Tr,v=5)
        for j in range(3): cone(h*(0.22-j*0.05),h*0.45,(x,y,h*(0.3+j*0.22)),Pn if j%2 else Pn2,v=6,r2=0)
    for k in range(46):
        a=rnd.uniform(0,math.tau); r=rnd.uniform(1.05,1.35)
        x=math.cos(a)*36*r; y=math.sin(a)*22*r
        if y>16: continue
        pine(x,y,rnd.uniform(6,11))
    # ponton et canoës rouges
    box(3,10,0.4,(-8,-21,0.7),Wd,bev=0.05)
    for k in range(3): box(1.1,4.2,0.6,(-6.2,-23+k*2.2,0.75),Rd,bev=0.25)
    box(3,10.2,0.1,(-8,-21,0.95),NEON(),bev=0) if False else None
    box(8,0.12,0.14,(-8,-26.1,0.8),NEON(),bev=0)
    cone(0.6,0.5,(-10,-19,1.2),mat('ffc27a',3.0),v=8)  # lanterne

# ---------- Reliefs (grands fonds) : mêmes règles, facettes à deux tons + neige ----------
def peak(x,y,r,h,c1,c2,snow=0.3,v=6,seed=0):
    rnd=random.Random(seed)
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=0,depth=h,location=(x,y,h/2)); o=bpy.context.object
    for vv in o.data.vertices:
        if vv.co.z<h/2-0.01: vv.co.x*=rnd.uniform(0.85,1.15); vv.co.y*=rnd.uniform(0.85,1.15)
    o.data.materials.append(c1)
    cone(r*0.55,h*0.5,(x+r*0.25,y-r*0.1,h*0.25),c2,v=v,r2=0,rot=(0,0,rnd.uniform(0,1)))
    if snow: cone(r*snow*1.05,h*snow,(x,y,h*(1-snow/2)+0.05),mat('f3f6fa'),v=v,r2=0,rot=(0,0,rnd.uniform(0,1)))

@build
def rl_fuji():
    peak(0,0,160,120,mat('34386e'),mat('2a2d5e'),snow=0.34,v=14,seed=1)
    cone(55.5,1.4,(0,0,79),NEONP(),v=14,r2=53.5)
    for k in range(10):
        a=k/10*math.tau; cone(12,22,(math.cos(a)*150,math.sin(a)*150,8),mat('2a6b48'),v=6,r2=0)

@build
def rl_guilin():
    rnd=random.Random(11); Rk=mat('5a7a6a'); Rk2=mat('4a6a5a'); Gr=mat('3f8f4a'); Wt=mat('2f9ab8',0.4,rough=0.1)
    box(240,30,0.4,(0,30,0.2),Wt,bev=0)
    for i in range(11):
        x=(rnd.random()-0.5)*220; y=(rnd.random()-0.5)*80; h=50+rnd.random()*60; w=14+rnd.random()*10
        cone(w*0.7,h,(x,y,h/2),Rk if i%2 else Rk2,v=7,r2=w*0.45)
        blob(w*0.55,(x,y,h),Gr,scale=(1,1,0.7),seed=i)

@build
def rl_uluru():
    R=mat('c8562a'); R2=mat('a8441f'); R3=mat('e07a3a')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1,location=(0,0,0)); o=bpy.context.object
    o.scale=(160,60,48); bpy.ops.object.transform_apply(scale=True)
    import bmesh
    bm=bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.z< -0.01],context='VERTS'); bm.to_mesh(o.data); bm.free()
    rnd=random.Random(3)
    for v in o.data.vertices:
        if v.co.z>1: v.co.z*=rnd.uniform(0.9,1.05)
    o.data.materials.append(R)
    for k in range(7): box(4,122,3,(-120+k*40,0,30+ (k%3)*6),R2,bev=0.5,rot=(0,0,0.05)) if False else None
    box(300,0.2,0.2,(0,-62,0.4),R3,bev=0)

@build
def rl_table():
    Rk=mat('7a7e6a'); Rk2=mat('6a6e5c'); Fy=mat('5a8a4a'); Cl=mat('f3f6fa')
    cone(150,70,(0,0,35),Rk,v=12,r2=110); cone(112,3,(0,0,71.5),Fy,v=12)
    for k in range(12): a=k/12*math.tau; cone(14,40,(math.cos(a)*128,math.sin(a)*128,18),Rk2,v=5,r2=6)
    cone(36,60,(150,30,30),Rk2,v=7,r2=0)
    for k in range(6): blob(18,(-60+k*24,10,76),Cl,scale=(1.4,1,0.35),seed=k)  # la « nappe »

@build
def rl_patagonie():
    Rk=mat('6a6a74'); Rk2=mat('55555f')
    for i,(x,y,r,h) in enumerate([(0,0,26,120),(-48,12,20,90),(44,8,22,100),(-22,-30,16,80),(24,-26,18,84)]):
        peak(x,y,r,h,Rk,Rk2,snow=0.32,v=5,seed=i)
    box(140,40,0.4,(0,-55,0.2),mat('3fa8c8',0.4,rough=0.1),bev=0)

@build
def rl_andes():
    peak(0,0,60,90,mat('7a6e66'),mat('665a52'),snow=0.36,v=7,seed=4)
    peak(-55,20,36,55,mat('6e625a'),mat('5a4e46'),snow=0.3,v=6,seed=5)

@build
def rl_fjord():
    peak(0,-20,50,130,mat('4a5a52'),mat('3a4a42'),snow=0.3,v=7,seed=6)
    box(5,0.6,60,(26,2,30),mat('d8f2ff',1.0),bev=0,rot=(0,0,-0.5))

@build
def rl_tsingy():
    rnd=random.Random(7); cols=[mat('8a8a86'),mat('9a9892'),mat('6e6e6a')]
    blob(18,(0,0,-1),mat('7a7a74'),scale=(1,0.6,0.15),seed=1)
    for i in range(34):
        x=(rnd.random()-0.5)*30; y=(rnd.random()-0.5)*16; h=6+rnd.random()*14
        cone(1.4+rnd.random()*1.6,h,(x,y,h/2),cols[i%3],v=5,r2=0)
    for k in range(6): cone(1.6,4,(rnd.uniform(-14,14),rnd.uniform(-7,7),2),mat('3f8f4a'),v=6,r2=0)

@build
def rl_orgues():  # orgues basaltiques (plages noires)
    cols=[mat('2a2a2e'),mat('34343a'),mat('222226')]
    for i in range(50):
        x=(i%10)*2.1-10+((i//10)%2)*1.05; y=(i//10)*1.8; h=6+math.sin(i*1.7)*3+(i//10)*3
        cone(1.1,h,(x,y,h/2),cols[i%3],v=6)
    box(30,10,0.2,(0,-6,0.1),mat('1a1a1e'),bev=0)
    box(30,0.12,0.14,(0,-1.1,0.4),NEON(),bev=0)

@build
def rl_glacier():  # front de glacier (glaciers du sud, glaciers bleus)
    rnd=random.Random(21); I=[mat('b8e2f6'),mat('9ad2f0'),mat('d8f0fa')]; Cr=mat('3fa8e0',1.2)
    for i in range(16):
        x=-40+(i+0.5)*5; h=18+rnd.random()*14
        box(5.4,22,h,(x,-rnd.random()*4,h/2),I[i%3],bev=0.4,rot=(0,0,rnd.uniform(-0.08,0.08)))
        if i%3==1: box(0.5,0.3,h*0.7,(x+2.7,-11.4,h*0.4),Cr,bev=0)
    box(100,60,8,(0,34,28),mat('eef6fa'),bev=0.8)
    for k in range(5): peak(-45+k*22,52,18,30+rnd.random()*16,mat('7a8494'),mat('6a7484'),snow=0.45,v=6,seed=30+k)
    box(110,40,0.3,(0,-30,0.15),mat('2f8fb0',0.3,rough=0.1),bev=0)
    for k in range(6): blob(2+rnd.random()*2,(rnd.uniform(-40,40),-rnd.uniform(16,26),0.6),mat('c8ecfa'),scale=(1.3,1,0.6),seed=k)

@build
def rl_niagara():  # chutes en fer à cheval
    R=30; Rk=mat('6a5e52'); Rk2=mat('7a6e60'); W=mat('d8f2ff',0.9); W2=mat('9ad8f0',0.6); Fo=mat('3f7a3a')
    for i in range(14):
        a=math.pi*(0.1+0.8*i/13); x=math.cos(a)*R; y=math.sin(a)*R-R*0.4
        box(R*0.26,1.2,18,(x,y,9),W if i%2 else W2,bev=0,rot=(0,0,a+math.pi/2))
        box(R*0.3,8,4,(math.cos(a)*(R+5),math.sin(a)*(R+5)-R*0.4,18),Rk,bev=0.3,rot=(0,0,a+math.pi/2))
    for s in (-1,1):
        box(20,40,20,(s*(R+12),0,10),Rk2,bev=0.6)
        for k in range(4): cone(2.2,6,(s*(R+8+k*3),10+k*4,23),Fo,v=6,r2=0)
    box(90,50,0.3,(0,-30,0.15),mat('2f7a98',0.2,rough=0.1),bev=0)
    for i in range(9): blob(4,(-24+i*6,-8+math.sin(i)*3,3),mat('f4f8fc',0.3),scale=(1.4,1,0.9),seed=i)
    box(5,2,1.6,(10,-22,0.8),mat('2a5ab8'),bev=0.3); box(3,1.6,1.2,(10,-22,2.2),mat('f4f4f4'),bev=0.2)
    box(5.2,0.1,0.1,(10,-23,1.7),NEON(),bev=0)

@build
def rl_geyser():  # grand geyser + terrasses + passerelle
    St=mat('9a948a'); Bl=mat('6fd3e8',1.2); Sm=mat('f4f6fa',0.25)
    cone(5,0.6,(0,0,0.3),St,v=16); cone(2.4,0.2,(0,0,0.65),Bl,v=16)
    for k,(x,y) in enumerate([(-8,4),(7,6),(-5,-7)]):
        cone(3,0.4,(x,y,0.2),mat('c8b89a'),v=12); cone(2,0.12,(x,y,0.45),mat('3fc8d8',0.8),v=12)
    for i in range(9): blob(1.4+i*0.7,(math.sin(i)*0.6,math.cos(i)*0.6,2+i*3),Sm,scale=(1,1,1.3),seed=i)
    for i in range(8): box(2,1.4,0.2,(-10+i*2.6,-8,0.6),mat('8a6a4a'),bev=0)
    for i in range(5): box(0.15,0.15,1.0,(-10+i*5,-8.7,1.1),mat('f4b860',2.0),bev=0)
    box(20,0.1,0.1,(-1,-8.7,1.0),NEON(),bev=0)

for name,f in B.items():
    if WANT and name not in WANT: continue
    new(); f(); export(name)
