import bpy, sys, math, os
from mathutils import Vector
A_=sys.argv[sys.argv.index('--')+1:]; job=A_[0]; DS=A_[1] if len(A_)>1 else 'a'; D=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/'
jobs=['top','tilt'] if job=='chips' else [job]
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene; S.render.engine='CYCLES'
pr=bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX','CUDA'):
    try:
        pr.compute_device_type=t; pr.get_devices()
        for d in pr.devices: d.use=d.type==t
        if any(d.use for d in pr.devices): S.cycles.device='GPU'; break
    except Exception as e: print(e)
S.cycles.use_denoising=True; S.cycles.samples=96; S.cycles.use_adaptive_sampling=True
S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; nt=W.node_tree
tc=nt.nodes.new('ShaderNodeTexCoord'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); rp=nt.nodes.new('ShaderNodeValToRGB')
nt.links.new(tc.outputs['Generated'],sx.inputs[0]); nt.links.new(sx.outputs[2],rp.inputs[0]); nt.links.new(rp.outputs[0],nt.nodes['Background'].inputs[0])
rp.color_ramp.elements[0].color=(.03,.035,.05,1); rp.color_ramp.elements[1].color=(.62,.62,.66,1); rp.color_ramp.elements[0].position=.1
def bg(v): nt.nodes['Background'].inputs[1].default_value=v
def area(loc,to,size,e,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); o.location=loc
    o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o); return o
def cam(loc,to,ortho=None,lens=50,up='Y'):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); o.location=loc
    if tuple(loc[:2])==tuple(to[:2]): o.rotation_euler=(0,0,0)
    else: o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    else: c.lens=lens
    S.collection.objects.link(o); S.camera=o; return c
def mesh(n,v,f,smooth=True):
    m=bpy.data.meshes.new(n); m.from_pydata(v,[],f); m.update()
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    o=bpy.data.objects.new(n,m); S.collection.objects.link(o); return o
def img(p,cs='sRGB'):
    i=bpy.data.images.load(D+p,check_existing=True); i.colorspace_settings.name=cs; return i
def pbsdf(n):
    m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree,m.node_tree.nodes['Principled BSDF']
T=.2
def chipmat(v):
    m,t,b=pbsdf('chip'+v); N=t.nodes.new; tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Location'].default_value=(.5,.5,0); mp.inputs['Scale'].default_value=(.5,.5,1)
    t.links.new(tc.outputs['Object'],mp.inputs[0])
    a=N('ShaderNodeTexImage'); a.image=img('t%s%s.png'%(DS,v)); a.interpolation='Cubic'; k=N('ShaderNodeTexImage'); k.image=img('m%s%s.png'%(DS,v),'Non-Color')
    for x in (a,k): x.extension='EXTEND'; t.links.new(mp.outputs[0],x.inputs[0])
    t.links.new(a.outputs[0],b.inputs['Base Color']); t.links.new(k.outputs[0],b.inputs['Metallic'])
    r=N('ShaderNodeMapRange'); r.inputs['To Min'].default_value=.46; r.inputs['To Max'].default_value=.27; t.links.new(k.outputs[0],r.inputs[0]); t.links.new(r.outputs[0],b.inputs['Roughness'])
    ns=N('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=42; ns.inputs['Detail'].default_value=3; t.links.new(tc.outputs['Object'],ns.inputs['Vector'])
    b1=N('ShaderNodeBump'); b1.inputs['Strength'].default_value=.07; b1.inputs['Distance'].default_value=.02; t.links.new(ns.outputs[0],b1.inputs['Height'])
    b2=N('ShaderNodeBump'); b2.inputs['Strength'].default_value=.55; b2.inputs['Distance'].default_value=.012; t.links.new(k.outputs[0],b2.inputs['Height']); t.links.new(b1.outputs[0],b2.inputs['Normal']); t.links.new(b2.outputs[0],b.inputs['Normal'])
    b.inputs['Coat Weight'].default_value=0 if 'top' in jobs else .12; b.inputs['Specular IOR Level'].default_value=.06 if 'top' in jobs else .3; b.inputs['Coat Roughness'].default_value=.18
    return m
def chipmesh():
    h=T/2; pf={'a':[(0,h-.02),(.62,h-.02),(.64,h),(.79,h),(.8,h-.014),(.812,h-.014),(.824,h),(.955,h)],
        'b':[(0,h-.034),(.64,h-.034),(.665,h+.004),(.88,h+.004),(.895,h-.016),(.915,h-.016),(.928,h),(.955,h)],
        'c':[(0,h-.024),(.765,h-.024),(.79,h),(.955,h)]}[DS]
    for i in range(1,7):
        a=i*math.pi/12; pf.append((.955+.045*math.sin(a),h-.045+.045*math.cos(a)))
    pf=pf+[(r,-z) for r,z in reversed(pf)]; n=192; v=[];f=[]
    for r,z in pf:
        for k in range(n): a=2*math.pi*k/n; v.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(len(pf)-1):
        for k in range(n): f.append((i*n+k,(i+1)*n+k,(i+1)*n+(k+1)%n,i*n+(k+1)%n))
    m=bpy.data.meshes.new('chip'); m.from_pydata(v,[],f); m.update(); m.polygons.foreach_set('use_smooth',[True]*len(f))
    return m
CM=chipmesh(); MM={}
def chip(v,loc,rz=0,tilt=(0,0)):
    if v not in MM:
        me=CM.copy(); me.materials.append(chipmat(v)); MM[v]=me
    o=bpy.data.objects.new('c',MM[v]); o.location=loc; o.rotation_euler=(tilt[0],tilt[1],rz); S.collection.objects.link(o)
    md=o.modifiers.new('e','EDGE_SPLIT'); md.split_angle=math.radians(34); return o
def out(p,w,h,tr=False):
    S.render.film_transparent=tr; S.render.resolution_x=w; S.render.resolution_y=h; S.render.filepath=D+p; bpy.ops.render.render(write_still=True)
def studio(k=1):
    bg(.4); area((-3.2,3.4,5),(0,0,0),3.2,230*k,(1,.97,.92)); area((4.5,-1,3.5),(0,0,0),1.6,60*k,(.8,.88,1)); area((0,-4,2.2),(0,0,0),2.4,45*k)
def felt(tex=None,scale=1):
    m,t,b=pbsdf('felt'); N=t.nodes.new; b.inputs['Roughness'].default_value=.95; b.inputs['Specular IOR Level'].default_value=.12
    b.inputs['Sheen Weight'].default_value=.35; b.inputs['Sheen Roughness'].default_value=.4; b.inputs['Sheen Tint'].default_value=(.45,.6,1,1)
    tc=N('ShaderNodeTexCoord'); ns=N('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=150*scale; ns.inputs['Detail'].default_value=6; ns.inputs['Roughness'].default_value=.75; t.links.new(tc.outputs['Object'],ns.inputs['Vector'])
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.45; bp.inputs['Distance'].default_value=.012; t.links.new(ns.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
    mx=N('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.22 if job=='table' else .55
    if tex:
        i=N('ShaderNodeTexImage'); i.image=img(tex); t.links.new(tc.outputs['UV'],i.inputs[0]); t.links.new(i.outputs[0],mx.inputs[6])
    else: mx.inputs[6].default_value=(.0086,.041,.147,1)
    rr=N('ShaderNodeValToRGB'); rr.color_ramp.elements[0].position=.3; rr.color_ramp.elements[1].position=.62; rr.color_ramp.elements[0].color=(.45,.45,.45,1); t.links.new(ns.outputs[0],rr.inputs[0]); t.links.new(rr.outputs[0],mx.inputs[7]); t.links.new(mx.outputs[2],b.inputs['Base Color'])
    return m
if 'top' in jobs:
    bg(.44); area((-2.4,2.6,6),(0,0,0),2.4,470,(1,.97,.92)); area((-4.5,-2,3),(0,0,0),1.2,60,(.85,.9,1)); S.cycles.samples=128
    c=cam((0,0,7.1),(0,0,0),lens=122)
    for v in ('1','10','100'):
        o=chip(v,(0,0,0)); out('chip-%s-%s-top.png'%(DS,v),640,640,True); o.hide_render=True
if 'tilt' in jobs:
    for o in list(S.collection.objects): bpy.data.objects.remove(o)
    for m in bpy.data.materials: q=m.node_tree.nodes['Principled BSDF'].inputs; q['Coat Weight'].default_value=.12; q['Specular IOR Level'].default_value=.3
    studio(); el=math.radians(48); cam((0,-10*math.cos(el),10*math.sin(el)),(0,0,0),ortho=2.04)
    for v in ('1','10','100'):
        for i,rz in enumerate((.25,1.4,-.7)):
            o=chip(v,(0,0,0),rz); out('chip-%s-%s-t%d.png'%(DS,v,i),320,320,True); o.hide_render=True
if job=='hero':
    import random; random.seed(5)
    bg(.42); area((-6,1.5,5),(0,1.5,0),2.6,420,(1,.93,.82)); area((6.5,2.5,4),(0,1.5,.3),2,190,(.72,.84,1)); area((0,-7,2.4),(0,0,0),3,40)
    fl=mesh('f',[(-14,-9,0),(14,-9,0),(14,14,0),(-14,14,0)],[(0,1,2,3)]); fl.data.materials.append(felt(scale=.25))
    def cardobj(p,loc,rz,z):
        w,h,r=2.5*.5,3.5*.5,.085; pts=[]
        for cx,cy,a0 in ((w-r,h-r,0),(-w+r,h-r,90),(-w+r,-h+r,180),(w-r,-h+r,270)):
            for k in range(9): a=math.radians(a0+k*90/8); pts.append((cx+r*math.cos(a),cy+r*math.sin(a)))
        n=len(pts); v=[(x,y,.012) for x,y in pts]+[(x,y,0) for x,y in pts]; f=[tuple(range(n))]+[tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]
        o=mesh('card',v,f,False); uv=o.data.uv_layers.new()
        for lp in o.data.loops: x,y,_=o.data.vertices[lp.vertex_index].co; uv.data[lp.index].uv=(x/(2*w)+.5,y/(2*h)+.5)
        m,t,b=pbsdf('card'); i=t.nodes.new('ShaderNodeTexImage'); i.image=img(p); t.links.new(i.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.5; b.inputs['Specular IOR Level'].default_value=.3
        o.data.materials.append(m); o.location=(loc[0],loc[1],z); o.rotation_euler=(math.radians(2),0,rz); return o
    for i,p in enumerate(('10s','Js','Qs','Ks','As')):
        a=math.radians(28-14*i); R=4.6; cardobj('c-%s.png'%p,(-R*math.sin(a),-4.75+R*math.cos(a)),a,.05+i*.03)
    def stack(v,x,y,n):
        for i in range(n): chip(v,(x+random.uniform(-.025,.025),y+random.uniform(-.025,.025),T/2+i*T),random.uniform(0,6))
    stack('100',-2.3,2.75,8); stack('10',.05,3.3,11); stack('1',2.35,2.75,6); stack('100',1.3,5.3,14); stack('1',-1.2,5.4,11); stack('10',-3.9,4.9,7); stack('10',4.0,4.9,10); stack('1',-6.2,6.5,8); stack('100',6.3,6.6,7)
    chip('1',(-4.35,2.6,.1),.3); chip('10',(4.45,2.55,.1),-.4)
    c=cam((0,-7.6,7.4),(0,1.45,.2),lens=46); c.dof.use_dof=True; c.dof.focus_distance=10.2; c.dof.aperture_fstop=.9
    S.cycles.samples=160; out('hero-%s.png'%DS,1000,700)
if job=='table':
    bg(.3); area((-2.2,5,5.5),(0,.4,0),3,300,(1,.95,.86)); area((4,-3.5,5),(0,0,0),3,70,(.75,.86,1))
    U=1/100.0
    def stad(w,h,n=64):
        r=w/2; k=h/2-r; return [(r*math.cos(a),k+r*math.sin(a)) for a in (math.pi*i/n for i in range(n+1))]+[(-r*math.cos(a),-k-r*math.sin(a)) for a in (math.pi*i/n for i in range(n+1))]
    fl=mesh('f',[(-3.9,-4.6,0),(3.9,-4.6,0),(3.9,4.6,0),(-3.9,4.6,0)],[(0,1,2,3)]); uv=fl.data.uv_layers.new(); 
    for i,q in enumerate(((0,0),(1,0),(1,1),(0,1))): uv.data[i].uv=q
    fl.data.materials.append(felt('felt.png',1))
    def ring(prof,mat):
        v=[];f=[];m=0
        for off,z in prof:
            p=stad(2*(3.2+off),2*(4.17+off)); m=len(p); v+=[(x,y,z) for x,y in p]
        for i in range(len(prof)-1):
            for k in range(m): f.append((i*m+k,i*m+(k+1)%m,(i+1)*m+(k+1)%m,(i+1)*m+k))
        o=mesh('r',v,f); o.data.materials.append(mat); return o
    lm,t,b=pbsdf('leather'); b.inputs['Base Color'].default_value=(.012,.013,.018,1); b.inputs['Roughness'].default_value=.38; b.inputs['Coat Weight'].default_value=.15
    vo=t.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=26; tc=t.nodes.new('ShaderNodeTexCoord'); t.links.new(tc.outputs['Object'],vo.inputs['Vector']); bp=t.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.28; bp.inputs['Distance'].default_value=.012; t.links.new(vo.outputs[0],bp.inputs['Height']); t.links.new(bp.outputs[0],b.inputs['Normal'])
    gm,t,b=pbsdf('gold'); b.inputs['Base Color'].default_value=(.72,.47,.17,1); b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.24
    ring([(.0+.045*(1-math.cos(a)),.04+.06*math.sin(a)) for a in (math.pi*i/12 for i in range(13))],gm)
    ring([(.09+.2*(1-math.cos(a)),.05+.24*math.sin(a)) for a in (math.pi*i/24 for i in range(25))],lm)
    ring([(.49+.03*(1-math.cos(a)),.04+.045*math.sin(a)) for a in (math.pi*i/12 for i in range(13))],gm)
    hol=ring([(.8,-.02),(6,-.02)],None) if False else None
    msk=[(x,y,.02) for x,y in stad(2*(2.9+.8),2*(3.6+.8))]
    pl=[(x,y,-.01) for x,y in stad(2*(2.9+.8),2*(3.6+.8))]
    fl.hide_render=False
    # felt cut to the table outline
    n=len(msk); f2=mesh('f2',[(x,y,0) for x,y in stad(2*3.23,2*4.2)],[tuple(range(len(stad(1,2))))],False); uv=f2.data.uv_layers.new()
    for lp in f2.data.loops: x,y,_=f2.data.vertices[lp.vertex_index].co; uv.data[lp.index].uv=(x/7.6+.5,y/9.55+.5)
    f2.data.materials.append(fl.data.materials[0]); fl.hide_render=True
    cam((0,0,14),(0,0,0),ortho=9.55); S.cycles.samples=160; out('table.png',1014,1274,True)
