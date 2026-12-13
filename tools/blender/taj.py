# Taj Mahal dans le style maison Retrofury : formes simples biseautées, ombrage plat, palette Inde limitée,
# fenêtres/arches chaudes émissives + 1 liseré néon. Usage : python3 taj.py <sortie.glb>
import bpy, bmesh, math, sys
out = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
def srgb(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; return tuple(((x+0.055)/1.055)**2.4 if x>0.04045 else x/12.92 for x in c)
MATS={}
def mat(name,hexc,emit=0.0,rough=0.75):
    if name in MATS: return MATS[name]
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*srgb(hexc),1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=0
    if emit: b.inputs['Emission Color'].default_value=(*srgb(hexc),1); b.inputs['Emission Strength'].default_value=emit
    MATS[name]=m; return m
MARBLE=mat('marbre','f3ece0'); MARBLE2=mat('marbre_ombre','ddd2c4'); SAND=mat('gres','b8583c'); GOLD=mat('or','e8b84a',rough=0.4)
ARCH=mat('arche','3a2a40'); GLOW=mat('lueur','ffc27a',emit=2.5); NEON=mat('neon','22e8ff',emit=6.0); WATER=mat('bassin','2f7fb8',rough=0.15); GRASS=mat('jardin','3f8f4a')
objs=[]
def keep(o,m):
    o.data.materials.append(m); objs.append(o); return o
def box(sx,sy,sz,loc,m,bev=0.08):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(scale=True)
    if bev: md=o.modifiers.new('b','BEVEL'); md.width=bev; md.segments=1; md.limit_method='ANGLE'
    return keep(o,m)
def prism(r,h,loc,m,v=8,r2=None,rot=math.pi/8):
    bpy.ops.mesh.primitive_cone_add(vertices=v,radius1=r,radius2=r if r2 is None else r2,depth=h,location=loc,rotation=(0,0,rot)); return keep(bpy.context.object,m)
def lathe(profile,loc,m,seg=16):
    # profil (r, z) tourné autour de l'axe Z
    me=bpy.data.meshes.new('l'); bm=bmesh.new(); rings=[]
    for k in range(seg):
        a=2*math.pi*k/seg; rings.append([bm.verts.new((r*math.cos(a),r*math.sin(a),z)) for r,z in profile])
    for k in range(seg):
        A,B=rings[k],rings[(k+1)%seg]
        for j in range(len(profile)-1):
            vs=[A[j],B[j],B[j+1],A[j+1]]
            if vs[2]==vs[3] or (profile[j+1][0]<1e-4): bm.faces.new([A[j],B[j],A[j+1]]) if profile[j+1][0]<1e-4 else None
            else: bm.faces.new(vs)
    bm.to_mesh(me); o=bpy.data.objects.new('l',me); bpy.context.collection.objects.link(o); o.location=loc; return keep(o,m)
def onion(R,H,loc,m,seg=16):
    # bulbe : renflé puis pointe ; R rayon max, H hauteur
    prof=[(R*0.78,0),(R*0.98,H*0.12),(R,H*0.25),(R*0.92,H*0.42),(R*0.7,H*0.6),(R*0.42,H*0.75),(R*0.18,H*0.88),(R*0.05,H*0.97),(0.0,H)]
    return lathe(prof,loc,m,seg)
def finial(z,loc,s=1.0):
    x,y=loc; prism(0.12*s,1.6*s,(x,y,z+0.8*s),GOLD,v=6); bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=5,radius=0.28*s,location=(x,y,z+0.9*s)); keep(bpy.context.object,GOLD)
def chhatri(x,y,z,s=1.0,m=MARBLE):
    for dx in (-1,1):
        for dy in (-1,1): prism(0.12*s,1.6*s,(x+dx*0.75*s,y+dy*0.75*s,z+0.8*s),m,v=6)
    box(2.0*s,2.0*s,0.25*s,(x,y,z+1.7*s),m,bev=0.05)
    onion(0.95*s,1.7*s,(x,y,z+1.82*s),m,12); finial(z+3.4*s,(x,y),0.5*s)
def arch_face(cx,cy,nx,ny,w,h,z0):
    # arche en retrait : panneau sombre + pointe + lueur chaude au fond
    ang=math.atan2(ny,nx)
    o=box(w,0.25,h,(cx+nx*0.05,cy+ny*0.05,z0+h/2),ARCH,bev=0); o.rotation_euler=(0,0,ang+math.pi/2)
    t=prism(w/2,w*0.6,(cx+nx*0.05,cy+ny*0.05,z0+h+w*0.3),ARCH,v=4,r2=0,rot=0); t.scale=(1,0.12,1); t.rotation_euler=(0,0,ang+math.pi/2)
    g=box(w*0.5,0.1,h*0.45,(cx+nx*0.12,cy+ny*0.12,z0+h*0.3),GLOW,bev=0); g.rotation_euler=(0,0,ang+math.pi/2)
# socle en grès + terrasse en marbre
box(44,44,1.2,(0,0,0.6),SAND,bev=0.2)
box(36,36,3.2,(0,0,2.8),MARBLE2,bev=0.15)
box(36.2,0.15,0.18,(0,-18.1,4.3),NEON,bev=0); box(36.2,0.15,0.18,(0,18.1,4.3),NEON,bev=0); box(0.15,36.2,0.18,(-18.1,0,4.3),NEON,bev=0); box(0.15,36.2,0.18,(18.1,0,4.3),NEON,bev=0)
for i in range(-4,5):  # arcades du socle
    for (nx,ny) in ((0,-1),(0,1),(1,0),(-1,0)):
        cx=i*3.8 if nx==0 else nx*18.0; cy=i*3.8 if ny==0 else ny*18.0
        o=box(1.6,0.2,1.8,(cx,cy,2.2),ARCH,bev=0); o.rotation_euler=(0,0,0 if nx==0 else math.pi/2)
Z=4.4
# corps principal : prisme à 8 pans (coins coupés)
body=prism(13.2,12,(0,0,Z+6),MARBLE,v=8,rot=math.pi/8); body.scale=(1,1,1)
box(17.6,17.6,0.6,(0,0,Z+12.3),MARBLE2,bev=0.1)
for k in range(8):  # grand iwan au centre de chaque face, arches plus petites sur les pans coupés
    a=k*math.pi/4; nx,ny=math.cos(a),math.sin(a); d=12.25
    if k%2==0: arch_face(nx*d,ny*d,nx,ny,5.2,7.0,Z+0.6); box(7.8,0.3,10.8,(nx*(d+0.1),ny*(d+0.1),Z+6.1),MARBLE,bev=0.1).rotation_euler=(0,0,a+math.pi/2)
    else:
        arch_face(nx*d,ny*d,nx,ny,2.4,3.0,Z+0.8); arch_face(nx*d,ny*d,nx,ny,2.4,3.0,Z+6.2)
for k in range(8):
    a=k*math.pi/4+math.pi/8; prism(0.35,13.5,(math.cos(a)*13.0,math.sin(a)*13.0,Z+6.75),MARBLE,v=6)  # colonnettes d'angle
# grand bulbe sur tambour
prism(6.0,4.0,(0,0,Z+14.6),MARBLE,v=16,rot=0)
onion(8.2,15.5,(0,0,Z+16.6),MARBLE,20)
finial(Z+32.0,(0,0),1.3)
for dx in (-1,1):
    for dy in (-1,1): chhatri(dx*7.6,dy*7.6,Z+12.6,1.5)
# 4 minarets aux coins de la terrasse
for dx in (-1,1):
    for dy in (-1,1):
        x,y=dx*16.2,dy*16.2
        prism(1.25,24,(x,y,Z+12),MARBLE,v=8,r2=0.95)
        for hz in (7.5,14.5,21.5): prism(1.75,0.5,(x,y,Z+hz),MARBLE2,v=8)
        chhatri(x,y,Z+24,0.8)
# jardin et bassin devant (côté -Y)
box(10,30,0.25,(0,-37,0.12),GRASS,bev=0); box(3.2,28,0.3,(0,-37,0.2),WATER,bev=0)
for i in range(6):
    for sx in (-1,1): prism(0.6,3.0,(sx*4.2,-24-i*4.6,1.5),mat('cypres','2f6a3a'),v=6,r2=0.05)
# fusion + export
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
o=bpy.context.object
for p in o.data.polygons: p.use_smooth=False
bpy.ops.export_scene.gltf(filepath=out,use_selection=True,export_apply=True,export_yup=True)
print('tris',sum(len(p.vertices)-2 for p in o.data.polygons))
