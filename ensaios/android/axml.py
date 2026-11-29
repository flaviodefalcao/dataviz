import struct
NS="http://schemas.android.com/apk/res/android"
RID={"theme":0x01010000,"label":0x01010001,"icon":0x01010002,"name":0x01010003,"exported":0x01010010,"configChanges":0x0101001f,"minSdkVersion":0x0101020c,"versionCode":0x0101021b,"versionName":0x0101021c,"targetSdkVersion":0x01010270,"hardwareAccelerated":0x010102d3,"usesCleartextTraffic":0x010104ec}
def strpool(strs):
    offs=[];data=b""
    for s in strs:
        offs.append(len(data)); e=s.encode('utf-16-le'); data+=struct.pack('<H',len(s))+e+b"\0\0"
    while len(data)%4: data+=b"\0"
    hs=28; start=hs+4*len(strs)
    body=b"".join(struct.pack('<I',o) for o in offs)+data
    return struct.pack('<HHIIIIII',1,hs,hs+len(body),len(strs),0,0,start,0)+body
def build(tree):
    # tree: (tag, attrs[(ns,name,value)], children)
    attrnames=[]; others=[]
    def walk(t):
        tag,attrs,ch=t
        for ns,n,v in attrs:
            if ns and n not in attrnames: attrnames.append(n)
        for c in ch: walk(c)
    walk(tree)
    strs=list(attrnames)
    def si(s):
        if s not in strs: strs.append(s)
        return strs.index(s)
    si("android"); si(NS)
    chunks=[]
    chunks.append(struct.pack('<HHIIIII',0x100,16,24,1,0xffffffff,si("android"),si(NS)))
    def typed(n,v):
        if isinstance(v,bool): return 0x12,(0xffffffff if v else 0),-1
        if isinstance(v,int): return (0x11 if n=="configChanges" else 0x10),v,-1
        if isinstance(v,str) and v.startswith("@0x"): return 0x01,int(v[1:],16),-1
        i=si(v); return 0x03,i,i
    def el(t):
        tag,attrs,ch=t
        attrs=sorted(attrs,key=lambda a:(RID.get(a[1],0xffffffff) if a[0] else -1))
        ab=b""
        for ns,n,v in attrs:
            dt,data,raw=typed(n,v)
            ab+=struct.pack('<iiiHBBI',si(NS) if ns else -1,si(n),raw,8,0,dt,data)
        chunks.append(struct.pack('<HHIIIiiHHHHHH',0x102,16,36+len(ab),1,0xffffffff,-1,si(tag),20,20,len(attrs),0,0,0)+ab)
        for c in ch: el(c)
        chunks.append(struct.pack('<HHIIIii',0x103,16,24,1,0xffffffff,-1,si(tag)))
    el(tree)
    chunks.append(struct.pack('<HHIIIII',0x101,16,24,1,0xffffffff,si("android"),si(NS)))
    sp=strpool(strs)
    rm=struct.pack('<HHI',0x180,8,8+4*len(attrnames))+b"".join(struct.pack('<I',RID[n]) for n in attrnames)
    body=sp+rm+b"".join(chunks)
    return struct.pack('<HHI',3,8,8+len(body))+body
A=lambda n,v:(True,n,v)
P=lambda n,v:(False,n,v)
def manifest(icon):
    app=[A("label","Leituras"),A("usesCleartextTraffic",True),A("hardwareAccelerated",True)]
    if icon: app.append(A("icon","@0x7f010000"))
    return build(("manifest",[P("package","br.leituras"),A("versionCode",4),A("versionName","1.3")],[
      ("uses-sdk",[A("minSdkVersion",21),A("targetSdkVersion",29)],[]),
      ("uses-permission",[A("name","android.permission.INTERNET")],[]),
      ("application",app,[
        ("activity",[A("name","br.leituras.Main"),A("exported",True),A("configChanges",0x4a0)],[
          ("intent-filter",[],[("action",[A("name","android.intent.action.MAIN")],[]),("category",[A("name","android.intent.category.LAUNCHER")],[])])])])]))
def arsc():
    # one package 0x7f, one type "drawable", one entry "icon" -> res/drawable/icon.png
    gsp=strpool(["res/drawable/icon.png"])
    tsp=strpool(["drawable"]); ksp=strpool(["icon"])
    spec=struct.pack('<HHIBBHI',0x202,16,16+4,1,0,0,1)+struct.pack('<I',0)
    cfg=struct.pack('<I',64)+b"\0"*60
    entry=struct.pack('<HHI',8,0,0)+struct.pack('<HBBI',8,0,0x03,0)
    hs=20+64; tbody=struct.pack('<I',0)+entry
    typ=struct.pack('<HHIBBHII',0x201,hs,hs+len(tbody),1,0,0,1,hs+4)+cfg+tbody
    name="br.leituras".encode('utf-16-le').ljust(256,b"\0")
    phs=288; tso=phs; kso=phs+len(tsp)
    pbody=tsp+ksp+spec+typ
    pkg=struct.pack('<HHII',0x200,phs,phs+len(pbody),0x7f)+name+struct.pack('<IIIII',tso,1,kso,1,0)+pbody
    body=gsp+pkg
    return struct.pack('<HHII',2,12,12+len(body),1)+body
