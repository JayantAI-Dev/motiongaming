"""Teaches js/fingers.js to read 0 to 6 from the 21 hand points of MediaPipe.
python3 fingers.py, in a folder that holds lm.json (test) and lm2.json (training): lists of {n: '<number>_<sign>_<id>.jpg', hands: [{p, w, s}]},
made by running the hand model over HaGRID photos (CC BY-SA 4.0, not part of the game). Writes net.json; paste it into js/fingers.js as NET."""
import json,numpy as np,warnings; warnings.filterwarnings('ignore')
from sklearn.neural_network import MLPClassifier
def load(f,skip=set()):
    X,Y,G,I=[],[],[],[]
    for o in json.load(open(f)):
        k=o['n'].rsplit('_',1); i=k[1]
        if not o['hands'] or i in skip: continue
        h=min(o['hands'],key=lambda h:min(p[1] for p in h['p'])); X.append(feat(np.array(h['w']),h['s']=='Left')); Y.append(int(k[0][0])); G.append(k[0]); I.append(i)
    return np.array(X),np.array(Y),np.array(G),I
def feat(w,right):
    o=w-w[0]; s=np.linalg.norm(o[9])+1e-6; o=o/s; y=o[9]; a=o[17]-o[5]; x=a-y*(a@y); x/=np.linalg.norm(x)+1e-6; z=np.cross(y,a); z/=np.linalg.norm(z)+1e-6; z=z if right else -z
    return np.stack([o[1:]@x,o[1:]@y,o[1:]@z],1).ravel()
Xt,Yt,Gt,It=load('lm.json'); keep=~np.isin(Gt,['5_stop_inverted']); Xt,Yt,Gt=Xt[keep],Yt[keep],Gt[keep]
X,Y,G,_=load('lm2.json',set(It)); print(len(X),len(Xt))
# photos sometimes show a second, relaxed hand that sits higher than the labelled one: drop what a first model is sure is mislabelled
m=MLPClassifier((32,),alpha=.02,max_iter=120,random_state=0).fit(X,Y)
from sklearn.model_selection import cross_val_predict
P=cross_val_predict(MLPClassifier((32,),alpha=.05,max_iter=120,random_state=0),X,Y,cv=4,method='predict_proba'); ok=~((P.argmax(1)!=Y)&(P.max(1)>.9)); print('dropped',(~ok).sum()); X,Y=X[ok],Y[ok]
rng=np.random.default_rng(0); XA=np.concatenate([X]+[X+rng.normal(0,.03,X.shape) for _ in range(3)]); YA=np.tile(Y,4)
m=MLPClassifier((28,),activation='tanh',alpha=.3,max_iter=80,random_state=1).fit(XA,YA); p=m.predict_proba(Xt); q=p.argmax(1); print('held out',(q==Yt).mean())
for g in sorted(set(Gt)): k=Gt==g; print(g.ljust(18),'%.0f%%'%((q[k]==Yt[k]).mean()*100),np.bincount(q[k],minlength=7))
for t in (.6,.8,.9): s=p.max(1)>t; print('sure>',t,'%.0f%% of hands, right %.1f%%'%(s.mean()*100,(q[s]==Yt[s]).mean()*100))
r=lambda a:np.round(a,3).tolist(); json.dump(dict(a=r(m.coefs_[0].T),b=r(m.intercepts_[0]),c=r(m.coefs_[1].T),d=r(m.intercepts_[1])),open('net.json','w'),separators=(',',':'))
