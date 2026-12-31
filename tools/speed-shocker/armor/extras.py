def hexa(w,h,p=.32): return [(-w,h*.62),(-w*.62,h),(w*.62,h),(w,h*.62),(w,-h*p),(0,-h),(-w,-h*p)]
def emblem(z,flip,y=.385,s=1.0):
    r=(0,PI if flip else 0,0); q=-1 if flip else 1
    add('chest',prism('emb',hexa(.050*s,.066*s),.016,'navy2',.003,at=(0,y,z),rot=r),'navy2')
    add('chest',ringpoly('embr',hexa(.060*s,.078*s),.011,.018,'gold',.0015,at=(0,y,z+q*.004),rot=r),'gold')
    for x,yy in ((-.024,.022),(.024,.022),(0,-.022)):
        P=(x*s,y+yy*s,z+q*.008); R=(PI/2 if not flip else -PI/2,0,0)
        add('chest',lathe('dot',[(0,.0),(.0165*s,0),(.0165*s,.004),(.0135*s,.005),(.013*s,.001)],'silver',40,at=P,rot=R),'steel')
        add('chest',lathe('dotg',[(0,.0055),(.008*s,.0048),(.0125*s,.002),(.0128*s,0)],'cyan',40,at=P,rot=R),'cyan')
def extras():
    emblem(.156,False,.392,1.12); emblem(-.154,True,.415,.85)
    # head: swept ear fins and crest
    for s in (1,-1):
        fin=[(-.034,-.034),(.016,-.044),(.036,-.012),(.018,.030),(-.030,.105),(-.070,.158),(-.046,.085),(-.036,.040),(-.050,.008)]
        add('head',prism('ear',fin,.016,'gold',.0035,at=(s*.101,.118,-.012),rot=(0,-PI/2,s*-.10),taper=.86,seg=4),'gold')
        add('head',prism('earn',[(x*.62-.002,y*.62+.002) for x,y in fin[:4]]+[(-.030,.075),(-.026,.004)],.020,'navy2',.003,at=(s*.103,.118,-.012),rot=(0,-PI/2,s*-.10),taper=.86),'navy2')
        add('head',lathe('earc',[(0,.006),(.008,.005),(.0105,0)],'cyan',32,at=(s*.1135,.112,.002),rot=(0,0,-s*PI/2)),'cyan')
    add('head',prism('crest',[(-.013,-.030),(0,-.046),(.013,-.030),(.010,.02),(0,.060),(-.010,.02)],.014,'gold',.003,at=(0,.212,.112),rot=(-.30,0,0),taper=.7,bulge=.004),'gold')
    for S_,k in (('L',1),('R',-1)):
        # hand: relaxed fist
        H='hand'+S_
        add(H,cbox('palm',.040,.066,.072,'steel',.32,at=(0,-.040,.0),taper=.95),'under')
        add(H,cbox('back',.014,.058,.066,'navy',.42,at=(k*.021,-.038,0)),'navy'); add(H,cbox('back2',.008,.030,.038,'silver',.42,at=(k*.029,-.036,0)),'silver')
        for i in range(4):
            z=.0285-.0190*i; l=(.93,1,.97,.84)[i]; x,y,an=k*.010,-.066,.12
            for j,(h,bd) in enumerate(((.036,0),(.028,.95),(.022,.85))):
                an+=bd+(.05*i if j else 0); h*=l; cx,cy=x-k*math.sin(an)*h/2,y-math.cos(an)*h/2
                add(H,cbox('f',.0190-.0012*j,h+.007,.0176-.0008*j,'x',.42,at=(cx,cy,z),rot=(0,0,-k*an)),'under')
                add(H,cbox('fk',.008,h*.86,.0160-.0008*j,'x',.45,at=(cx+k*math.cos(an)*.0070,cy-math.sin(an)*.0070,z),rot=(0,0,-k*an)),'navy' if j==0 else 'silver')
                x-=k*math.sin(an)*h; y-=math.cos(an)*h
            add(H,cbox('kn',.013,.013,.0165,'x',.45,at=(k*.017,-.066,z)),'gold')
        for x,y,z,h,a,b in ((-k*.012,-.040,.040,.038,.55,-k*.4),(-k*.020,-.068,.046,.030,-.15,-k*.3)): add(H,cbox('t',.019,h,.018,'x',.38,at=(x,y,z),rot=(a,0,b)),'steel')
        add(H,lathe('pal',[(0,.004),(.010,.003),(.0125,0)],'cyan',36,at=(-k*.0205,-.040,-.004),rot=(0,0,k*PI/2)),'cyan'); add(H,lathe('palr',[(.0125,0),(.0125,.0045),(.0165,.004),(.0175,0)],'gold',36,at=(-k*.0195,-.040,-.004),rot=(0,0,k*PI/2)),'gold')
        # calf booster
        N='shin'+S_
        add(N,lathe('bst',[(.012,.055),(.026,.05),(.034,.02),(.036,-.03),(.031,-.048),(.026,-.048),(.022,-.02)],'steel',48,at=(0,-.300,-.083),scale=(1,1.25,.9)),'steel')
        add(N,lathe('bstg',[(.0355,-.018),(.0385,-.022),(.0385,-.030),(.0355,-.034)],'gold',48,at=(0,-.300,-.083),scale=(1,1.25,.9)),'gold')
        add(N,lathe('bstc',[(.0305,-.0475),(.0285,-.052),(.0265,-.0475),(.0225,-.022),(0,-.020)],'cyan',48,at=(0,-.300,-.083),scale=(1,1.25,.9)),'cyan')
        # outsole
        sole=[(-.034,-.105),(.034,-.105),(.046,-.05),(.042,.03),(.053,.12),(.036,.190),(.009,.236),(-.009,.236),(-.036,.190),(-.053,.12),(-.042,.03),(-.046,-.05)]
        add('foot'+S_,prism('sole',[(x*1.02,-y) for x,y in sole],.014,'under',.003,at=(0,-.0885,0),rot=(-PI/2,0,0)),'under')
        # wing vanes on a hinge
        for i,(a,sw_,y,L) in enumerate(((.72,.30,.43,1.0),(1.18,.26,.34,.84),(1.62,.22,.25,.68))):
            M=Matrix.Translation((k*.115,y,-.150-.012*i))@Matrix.Rotation(-k*a,4,'Z')@Matrix.Rotation(-sw_,4,'X')@Matrix.Rotation(k*0,4,'Y')@Matrix.Diagonal((-k*L if k>0 else L,L,L,1))
            M=Matrix.Translation((k*.115,y,-.150-.012*i))@Matrix.Rotation(-k*sw_*.9,4,'Y')@Matrix.Rotation(-k*a,4,'Z')@Matrix.Diagonal((-k*L,L,L,1))
            if not GAME: att(sheetobj(S['vane'],f'vane{S_}{i}',False,M),'chest')
            elif k==1 and i==0: att(sheetobj(S['vane'],'vane'),'vane')
            add('chest',lathe('hinge',[(0,.022),(.016,.022),(.020,.016),(.020,-.016),(.016,-.022),(0,-.022)],'gold',32,at=(k*.115,y,-.150-.012*i),rot=(PI/2,0,0)),'gold')
