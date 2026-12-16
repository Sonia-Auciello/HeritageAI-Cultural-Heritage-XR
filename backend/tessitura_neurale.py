"""Reti neurali didattiche del caso Li e Wang; addestramento NumPy locale e riproducibile."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view

LABELS=("tela","saia")

def softmax(z):
    p=np.exp(z-z.max(axis=1,keepdims=True))
    return p/p.sum(axis=1,keepdims=True)

def step(params,grads,mom,at,lr):
    for p,g,(m,v) in zip(params,grads,mom):
        g=np.clip(g,-2.,2.)
        m[:]=.9*m+.1*g
        v[:]=.999*v+.001*g*g
        p-=lr*(m/(1-.9**at))/(np.sqrt(v/(1-.999**at))+1e-8)

def outcome(prob):
    i=int(prob.argmax())
    return {"label":LABELS[i] if prob[i]>=.70 else None,
            "score":round(float(prob[i]),4)}

@dataclass(frozen=True)
class CNN:
    kernel: np.ndarray
    offset: np.ndarray
    dense: np.ndarray
    bias: np.ndarray
    loss: float

    def predict(self,descriptor):
        windows=sliding_window_view(np.asarray(descriptor).reshape(1,6,6),(3,3),axis=(1,2))
        acts=np.maximum(np.einsum("bijuv,fuv->bijf",windows,self.kernel)+self.offset,0)
        return outcome(softmax(acts.reshape(1,-1)@self.dense+self.bias)[0])

def train_cnn(inputs,targets,steps=80):
    rng=np.random.default_rng(433)
    x=sliding_window_view(np.asarray(inputs).reshape(-1,6,6),(3,3),axis=(1,2))
    t=np.eye(2)[np.asarray(targets)]
    ky=rng.normal(0,.15,(5,3,3))
    by=np.zeros(5)
    wd=rng.normal(0,.08,(4*4*5,2))
    bd=np.zeros(2)
    params=(ky,by,wd,bd)
    mom=[(np.zeros_like(p),np.zeros_like(p)) for p in params]
    for i in range(1,steps+1):
        a=np.einsum("bijuv,fuv->bijf",x,ky)+by
        flat=np.maximum(a,0).reshape(len(x),-1)
        p=softmax(flat@wd+bd)
        delta=(p-t)/len(x)
        hidden=(delta@wd.T).reshape(a.shape)*(a>0)
        grads=(np.einsum("bijuv,bijf->fuv",x,hidden),hidden.sum(axis=(0,1,2)),flat.T@delta,delta.sum(axis=0))
        step(params,grads,mom,i,.021)
    loss=float(-np.mean(np.log(np.maximum(1e-12,p[np.arange(len(x)),np.asarray(targets)]))))
    return CNN(*params,loss)

def _recur(x,mask,wx,wh,b):
    # x: (passaggi, batch, 1). RNN di Elman, tanh, pooling sui passi reali.
    states=[np.zeros((x.shape[1],wh.shape[0]))]
    for at in range(x.shape[0]):
        proposed=np.tanh(x[at]@wx+states[-1]@wh+b)
        states.append(np.where(mask[at],proposed,states[-1]))
    count=np.maximum(1,mask.sum(axis=0))
    readout=(np.asarray(states[1:])*mask).sum(axis=0)/count
    return states,readout,count

@dataclass(frozen=True)
class RNN:
    wx: np.ndarray
    wh: np.ndarray
    bh: np.ndarray
    wd: np.ndarray
    bd: np.ndarray
    loss: float

    def predict(self,sequence):
        bits=np.asarray([1. if tick=="1" else -1. for tick in sequence]).reshape(-1,1,1)
        mask=np.ones(bits.shape,dtype=bool)
        _,last,_=_recur(bits,mask,self.wx,self.wh,self.bh)
        return outcome(softmax(last@self.wd+self.bd)[0])

def train_rnn(protocols,steps=170):
    rng=np.random.default_rng(434)
    h=9
    samples=[]
    targets=[]
    for label,seq in enumerate(protocols):
        for length in range(6,37):
            for variant in range(5):
                bits=np.array([1. if w=="1" else -1. for w in seq[:length]])
                if variant and length>=9:
                    pos=rng.choice(length,size=int(rng.integers(1,length//9+1)),replace=False)
                    bits[pos]*=-1
                samples.append(bits);targets.append(label)
    n=len(samples)
    x=np.zeros((36,n,1));mask=np.zeros((36,n,1),dtype=bool)
    for i,seq in enumerate(samples):
        x[:len(seq),i,0]=seq;mask[:len(seq),i,0]=1
    t=np.eye(2)[targets]
    wx=rng.normal(0,.18,(1,h));wh=rng.normal(0,.16,(h,h));bh=np.zeros(h)
    wd=rng.normal(0,.16,(h,2));bd=np.zeros(2)
    params=(wx,wh,bh,wd,bd)
    mom=[(np.zeros_like(p),np.zeros_like(p)) for p in params]
    for i in range(1,steps+1):
        # Minibatch stabile, con copertura di tutte le lunghezze.
        ix=rng.choice(n,96,replace=False)
        xx,mm,tt=x[:,ix],mask[:,ix],t[ix]
        states,pooled,count=_recur(xx,mm,wx,wh,bh)
        pred=softmax(pooled@wd+bd)
        dz=(pred-tt)/len(ix)
        direct=(dz@wd.T)/count
        gx=np.zeros_like(wx);gh=np.zeros_like(wh);gb=np.zeros_like(bh)
        back=np.zeros_like(states[0])
        for at in range(len(xx)-1,-1,-1):
            active=mm[at]
            grad=back+direct*active
            d=grad*(1-states[at+1]**2)*active
            gx+=xx[at].T@d;gh+=states[at].T@d;gb+=d.sum(axis=0)
            back=d@wh.T+grad*(~active)
        grads=(gx,gh,gb,pooled.T@dz,dz.sum(axis=0))
        step(params,grads,mom,i,.016)
    loss=float(-np.mean(np.log(np.maximum(1e-12,(pred*tt).sum(axis=1)))))
    return RNN(*params,loss)
