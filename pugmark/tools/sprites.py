import os
from leafkit import *
import leafkit
G=(.20,.31,.09);cells=[spray(G,190,.19,.27,0,twigs=9),spray((.24,.36,.08),160,.2,.26,0,twigs=8,old=.12),pinnate((.19,.33,.07),26,.075,.17,15),spray((.27,.42,.11),210,.22,.075,1,twigs=9,spread=.7,droop=.5),
 spray((.15,.27,.07),300,.11,.33,0,twigs=11,rad=.42),pinnate((.16,.32,.08),17,.13,.13,20,center=(.5,.55)),flowers(*spray((.17,.30,.08),260,.09,.36,0,twigs=11),30,(.85,.42,.16),.03),flowers(*spray((.25,.22,.12),22,.12,.4,3,twigs=10),190,(.93,.24,.035),.06,4),
 tuft([(.24,.40,.09),(.30,.44,.12),(.36,.42,.14)],150,(.35,.8)),tuft([(.62,.50,.25),(.70,.58,.32),(.52,.44,.2)],150,(.4,.9),.009,.4,.25),tuft([(.40,.44,.16),(.55,.50,.24),(.33,.42,.13)],120,(.7,1.),.011,.22,.5,(.78,.68,.50)),spray((.46,.29,.13),120,.2,.27,0,twigs=9,old=.5,oldc=(.55,.40,.2))]
W=np.zeros((3*S,4*S,4),np.float32)
from scipy.ndimage import distance_transform_edt
for i,(im,a) in enumerate(cells):
  A=a.reshape(S,AA,S,AA).mean((1,3));C=(im*a[...,None]).reshape(S,AA,S,AA,3).sum((1,3))/np.maximum(a.reshape(S,AA,S,AA).sum((1,3)),1)[...,None];ix=distance_transform_edt(A<.3,return_distances=False,return_indices=True);C=C[ix[0],ix[1]];q,r=i//4,i%4;W[q*S:(q+1)*S,r*S:(r+1)*S]=np.dstack([np.clip(C,0,1)**.8,A])
im=(np.clip(W,0,1)*255).astype(np.uint8);Image.fromarray(im,'RGBA').save(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/img/plants.webp',quality=82,method=6,exact=True)
b=np.array([150,170,190.]);A=W[...,3:];Image.fromarray((W[...,:3]*255*A+b*(1-A)).astype(np.uint8)).save('/tmp/pl/p.jpg')
