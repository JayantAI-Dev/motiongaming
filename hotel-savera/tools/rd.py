import struct,json,numpy as np
def read(p):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); b=b[4+n:]; out=[]
    for c in h['c']:
        o=c['o'];v=c['v']; q=np.frombuffer(b,'<u2',v*4,o).reshape(-1,4)[:,:3]/65535; V=np.array(c['min'])+q*(np.array(c['max'])-c['min']); o+=v*8
        N=np.frombuffer(b,'i1',v*4,o).reshape(-1,4)[:,:3]/127; o+=v*4; C=np.frombuffer(b,'u1',v*4,o).reshape(-1,4); o+=v*4; U=np.frombuffer(b,'<f2',v*2,o).reshape(-1,2); o+=v*4; U2=None
        if c.get('l'): U2=np.frombuffer(b,'<u2',v*2,o).reshape(-1,2)/65535; o+=v*4
        F=np.frombuffer(b,'<u4' if v>65535 else '<u2',c['t']*3,o).reshape(-1,3); out.append(dict(c,V=V,N=N,C=C,U=U,U2=U2,F=F))
    return h,out
