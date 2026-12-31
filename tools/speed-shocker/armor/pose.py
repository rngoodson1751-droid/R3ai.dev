J=lambda n: bpy.data.objects['B_'+n]
for s,k in (('L',1),('R',-1)): J('shoulder'+s).rotation_euler=(-.05,-k*.17,0); J('fore'+s).rotation_euler=(-.28,0,0); J('thigh'+s).rotation_euler=(0,-k*.10,0); J('foot'+s).rotation_euler=(0,k*.10,k*.18)
