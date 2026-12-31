# The architect's model of an estate entrance used across the Vaultex website.
# Needs Blender's Python package (pip install bpy), then:
#   python estate-model.py out.png WIDTH HEIGHT SAMPLES key=value ...
# Keys: view (hero, phone, night, connect, house, gate, office, plan, above), gate (0 shut to 1 open),
# car (0 waiting to 1 past the gate, or -1 for no car), lights (0 or 1), route (0 or 1),
# only (canopy or car, to render just that part on a clear background).
# Pictures come out with a clear background and a blue route line. Run each one through
# brand-colours.py, which turns the blue into Vaultex lime and the navy into ink.
import bpy, json, math, random, sys
from mathutils import Vector
a=sys.argv[1:]; out,W,H,SPP=a[0],int(a[1]),int(a[2]),int(a[3])
opt=dict(view='hero',gate='0',car='0',lights='1',route='1',only=''); opt.update(k.split('=') for k in a[4:])
VIEW,GATE,CAR,LIGHTS,ROUTE,ONLY=opt['view'],float(opt['gate']),float(opt['car']),opt['lights']=='1',opt['route']=='1',opt['only']
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; random.seed(7)
def mat(n,c,r=.85,em=None,s=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=r
    if em: b.inputs['Emission Color'].default_value=(*em,1); b.inputs['Emission Strength'].default_value=s
    return m
card=mat('card',(.80,.78,.74)); card2=mat('card2',(.66,.65,.63)); base=mat('base',(.055,.085,.14),.7)
road=mat('road',(.028,.042,.072),.6); blue=mat('blue',(.02,.10,.6),.4,(.05,.22,1),9 if LIGHTS else .0); warm=mat('warm',(1,.8,.5) if LIGHTS else (.03,.05,.09),.5,(1,.62,.28),5 if LIGHTS else 0)
glass=mat('glass',(.03,.05,.09),.12); steel=mat('steel',(.30,.33,.38),.45); pale=mat('pale',(.9,.88,.84))
def bev(o,w=.02):
    m=o.modifiers.new('b','BEVEL'); m.width=w; m.segments=2; m.limit_method='ANGLE'
def box(x,y,z,sx,sy,sz,m,b=.02,rz=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z+sz/2),rotation=(0,0,rz)); o=bpy.context.object
    o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m)
    if b: bev(o,b)
    return o
def mesh(v,f,m,loc=(0,0,0),rz=0,b=.015):
    me=bpy.data.meshes.new('m'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('m',me)
    sc.collection.objects.link(o); o.location=loc; o.rotation_euler=(0,0,rz); me.materials.append(m)
    if b: bev(o,b)
    return o
# --- ground: a slab standing free, like a model on a plinth. Road runs along y.
box(0,2.5,-.5,19,22,.5,base,.06); box(0,2.5,-.62,19.5,22.5,.12,pale,.04)
box(0,2.5,0,4.6,22,.02,road,0)
box(-5.9,10.0,0,7.2,2.2,.02,road,0); box(5.9,6.8,0,7.2,2.0,.02,road,0)
for s in(-1,1):
    box(s*2.42,-4.6,0,.18,7.6,.1,card2,.02)
# contour lines cut into the lawn
# --- gatehouse: island booth under a long floating canopy
box(0,-.35,0,1.15,4.4,.14,card,.04)
box(0,.25,.14,.92,1.9,.55,card,.02)
box(0,.25,.69,.86,1.84,.78,glass,.01); 
for x in(-.44,.44):
    for y in(-.68,.25,1.18): box(x,y,.69,.05,.05,.8,card,0)
box(0,.35,.75,.5,.9,.05,warm,0)
bpy.ops.object.light_add(type='POINT',location=(0,.25,1.3)); l=bpy.context.object.data; l.energy=22 if LIGHTS else 0; l.color=(1,.72,.42); l.shadow_soft_size=.2
canopy=[box(0,.2,2.05,7.3,3.5,.16,card,.03),box(0,.2,2.21,6.9,3.1,.05,card2,.02)]
box(0,.2,1.47,.98,2.0,.58,card,.02)
for x in(-3.3,3.3):
    for y in(-1.0,1.4): box(x,y,0,.2,.2,2.05,card,.02)
# thin blue line under the canopy's front edge
canopy.append(box(0,-1.53,2.1,7.0,.03,.05,blue,0))
for x in(-1.9,1.9):
    bpy.ops.object.light_add(type='AREA',location=(x,.2,2.02)); l=bpy.context.object.data; l.energy=26 if LIGHTS else 0; l.size=1.3; l.color=(1,.84,.64)
# --- boundary wall with piers
for s in(-1,1):
    box(s*6.4,.2,0,6.0,.22,1.15,card,.02); box(s*6.4,.2,1.15,6.1,.34,.07,card2,.01)
    for k in range(4): box(s*(3.75+k*1.75),.2,0,.36,.4,1.36,card,.02)
# --- sliding gates, slatted. GATE 0 shut, 1 open (they slide behind the walls)
def leaf(cx,shift):
    x0=cx+shift; y=1.75
    box(x0,y,.1,1.96 if 0 else 2.3,.07,.09,steel,.01); box(x0,y,1.42,2.3,.07,.09,steel,.01)
    n=15
    for i in range(n): box(x0-1.1+i*2.2/(n-1),y,.1,.055,.055,1.35,pale,0)
box(0,1.75,0,.3,.3,1.6,card,.02)
leaf(-1.72,-GATE*2.3); leaf(1.72,0)
# boom arms (entry side lifts with the gate)
def boom(side,ang):
    px=side*.72; box(px,-2.1,0,.2,.2,.86,card,.02)
    L=2.2; c=(px+side*(math.cos(ang)*L/2),-2.1,.8+math.sin(ang)*L/2)
    bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=(0,-ang*side,0)); o=bpy.context.object; o.scale=(L,.05,.08)
    o.data.materials.append(blue if side<0 else pale)
boom(-1,math.radians(74)*GATE); boom(1,0)
# --- the one lit route: from the road, through the gate, to one front door
pts=[(-1.72,-8.45),(-1.72,6.8),(5.75,6.8),(5.75,8.0)]
cu=bpy.data.curves.new('r','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.045; cu.bevel_resolution=3
sp=cu.splines.new('POLY'); 
def fillet(p,r=.7,n=8):
    o=[p[0]]
    for i in range(1,len(p)-1):
        A,B,C=map(lambda q:Vector((*q,0)),p[i-1:i+2]); d1=(A-B); d2=(C-B); rr=min(r,d1.length*.45,d2.length*.45)
        s=B+d1.normalized()*rr; e=B+d2.normalized()*rr
        for k in range(n+1):
            t=k/n; q=s*(1-t)**2+B*2*t*(1-t)+e*t*t; o.append((q.x,q.y))
    return o+[p[-1]]
P=fillet(pts); sp.points.add(len(P)-1)
for i,p in enumerate(P): sp.points[i].co=(*p,.05,1)
ro=bpy.data.objects.new('route',cu); sc.collection.objects.link(ro) if ROUTE else None; cu.materials.append(blue)
# --- houses
def house(x,y,w,d,h,rz,lit=False,two=False):
    M=bpy.data.objects.new('h',None); sc.collection.objects.link(M); M.location=(x,y,0); M.rotation_euler=(0,0,rz)
    def B(px,py,pz,sx,sy,sz,m,b=.015):
        o=box(px,py,pz,sx,sy,sz,m,b); o.parent=M; return o
    B(0,0,0,w+.5,d+.5,.05,card2)
    B(0,0,.05,w,d,h,card)
    r=.62; e=.24; z=h+.05
    v=[(-w/2-e,-d/2-e,z),(w/2+e,-d/2-e,z),(w/2+e,d/2+e,z),(-w/2-e,d/2+e,z),(-w/2+d*.45,0,z+r*d/2),(w/2-d*.45,0,z+r*d/2)]
    o=mesh(v,[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4),(3,2,1,0)],card2 if not lit else pale); o.parent=M
    wm=warm if lit else glass
    for k in(-.3,.3): B(k*w,-d/2-.005,.38,.42,.03,.48,wm,0)
    B(0,-d/2-.01,.05,.3,.04,.78,blue if lit else card2,0)
    if two: B(w/2+.45,.1,.05,.9,d*.7,h*.75,card); B(w/2+.45,-d*.35+.08,.05,.66,.03,.6,card2,0)
house(5.75,9.1,2.3,1.7,1.0,0,True,True)
house(-4.4,7.0,2.3,1.6,.95,0,two=True); house(-7.6,7.1,1.9,1.5,.95,.06)
house(-4.2,12.0,2.2,1.6,1.0,0); house(-7.4,12.1,2.0,1.5,.9,0,two=False)
house(8.1,3.6,1.7,1.5,.9,math.pi/2*0); house(4.9,3.7,1.8,1.5,.9,0)
house(4.3,12.4,2.1,1.6,1.0,0,two=True); house(7.9,12.3,1.7,1.5,.95,0)
# the estate office: flat-roofed, so it reads as different from the homes
box(-5.7,3.7,0,3.0,1.9,.05,card2); box(-5.7,3.8,.05,2.5,1.4,1.05,card); box(-5.7,3.72,1.1,3.0,1.9,.12,pale,.02)
box(-5.7,3.09,.3,2.1,.03,.62,warm,0)
for x in(-6.4,-5.7,-5.0): box(x,3.06,.3,.05,.04,.62,card,0)
box(-4.42,3.8,.05,.03,.5,.8,blue,0)
# --- trees: flat-topped, like msasa and acacia
def tree(x,y,s,ml=pale):
    bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=.06*s,radius2=.03*s,depth=1.1*s,location=(x,y,.55*s)); bpy.context.object.data.materials.append(steel)
    for k in range(random.randint(3,5)):
        an=random.random()*6.28; r=random.uniform(.12,.42)*s
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=random.uniform(.34,.52)*s,location=(x+math.cos(an)*r,y+math.sin(an)*r,(1.1+random.uniform(-.08,.2))*s))
        o=bpy.context.object; o.scale=(1,1,.42); o.data.materials.append(ml); bpy.ops.object.shade_smooth()
for x,y,s in[(-4.1,-1.9,.95),(-5.6,-3.6,1.5),(-8.0,-1.8,1.2),(3.7,-3.1,1.3),(6.3,-1.9,1.45),(8.3,-4.3,1.2),(-3.2,3.6,1.1),(-8.6,5.0,1.2),(3.0,9.0,1.0),(8.3,8.6,1.2),(-2.9,8.4,1.0),(-6.0,9.0,.9),(7.0,5.0,.8),(-2.9,13.0,1.1),(2.9,12.6,1.0),(-6.4,-7.2,1.2),(6.2,-7.0,1.35),(3.6,-6.6,.9),(6.4,10.9,.9)]: tree(x,y,s)
for x in(-6.8,-4.9,4.9,6.8,8.4,-8.6):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.26,location=(x,-.35,.16)); o=bpy.context.object;o.scale=(1.5,1,.8);o.data.materials.append(card2);bpy.ops.object.shade_smooth()
# --- the visitor's car
def car(x,y,m,up=1):
    M=bpy.data.objects.new('c',None); sc.collection.objects.link(M); M.location=(x,y,0); M.rotation_euler=(0,0,0 if up>0 else math.pi)
    b=box(0,0,.17,.86,1.86,.30,m,.09); b.parent=M
    v=[(-.38,-.72,.46),(.38,-.72,.46),(.38,.42,.46),(-.38,.42,.46),(-.31,-.50,.76),(.31,-.50,.76),(.31,.10,.76),(-.31,.10,.76)]
    o=mesh(v,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)],glass,b=.05); o.parent=M
    t=box(0,-.2,.745,.6,.56,.035,m,.015); t.parent=M
    for wx in(-.41,.41):
        for wy in(-.58,.6):
            bpy.ops.mesh.primitive_cylinder_add(radius=.17,depth=.12,location=(wx,wy,.17),rotation=(0,math.pi/2,0)); w=bpy.context.object; w.data.materials.append(road); w.parent=M
    for wx in(-.28,.28):
        r=box(wx,-.935,.32,.2,.02,.06,mat('tail',(.5,.02,.02),.4,(1,.05,.03),4),0); r.parent=M
        h=box(wx,.935,.3,.18,.02,.06,mat('head',(1,1,1),.4,(1,.9,.75),14),0); h.parent=M
    return M
visitor=car(-1.72,-3.6+CAR*9.0,pale) if CAR>=0 else None
if VIEW!='plan': car(1.75,4.6,card2,-1)
# --- light: dusk. One big soft key from the left, a cool rim, a very dim sky
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.17,.34,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
def area(loc,tgt,e,size,c):
    bpy.ops.object.light_add(type='AREA',location=loc); o=bpy.context.object; o.data.energy=e; o.data.size=size; o.data.color=c
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((-15,-9,13),(0,2,0),3300,4,(1,.90,.78)); area((14,18,10),(0,4,0),1500,8,(.45,.62,1))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
views={ # lens, camera position, looking at
 'hero':(62,(-15.5,-28.5,13.2),(-3.6,1.2,2.5)), 'phone':(74,(-15.5,-28.5,13.2),(-.6,1.0,2.2)),
 'night':(50,(-24,-20,9),(0,2,1.4)), 'connect':(58,(-13,-27,25),(.6,3.0,0)),
 'house':(46,(.4,1.9,4.4),(5.0,8.7,.75)), 'gate':(58,(-5.6,-14.5,4.6),(-1.0,-.6,1.1)),
 'office':(66,(-20,-16,17),(-3.4,4.2,.2)), 'plan':(0,(1.5,.95,40),(1.5,.95,0)), 'above':(0,(0,2.5,40),(0,2.5,0))}
lens,loc,at=views[VIEW]; co.location=loc
if lens==0: # straight down
    cam.type='ORTHO'; cam.ortho_scale=20.6 if VIEW=='plan' else 31; co.rotation_euler=(0,0,0 if VIEW=='plan' else math.radians(-32))
else:
    cam.lens=lens; co.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
if ONLY:
    keep=set(canopy) if ONLY=='canopy' else {visitor,*visitor.children_recursive} if visitor else set()
    for o in sc.objects:
        if o.type in('MESH','CURVE') and o not in keep: o.visible_camera=False
sc.render.engine='CYCLES'; c=sc.cycles; c.device='CPU'; c.samples=SPP; c.use_denoising=True; c.max_bounces=5; c.use_adaptive_sampling=True
sc.render.film_transparent=True; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - Medium High Contrast'; sc.view_settings.exposure=.35
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=out
# where things land in the picture, as fractions from the top left, for labels and the drawn route
from bpy_extras.object_utils import world_to_camera_view as wv
bpy.context.view_layer.update()
q=lambda p:[round(v,4) for v in(lambda c:(c.x,1-c.y))(wv(sc,co,Vector(p)))]
print('POINTS',json.dumps(dict(house=q((5.75,8.2,.9)),gate=q((-.1,-.6,1.6)),office=q((-5.7,3.1,1.2)),route=[q((*p,.05)) for p in pts],car=q(visitor.location) if visitor else None)))
bpy.ops.render.render(write_still=True)
