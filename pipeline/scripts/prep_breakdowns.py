"""Make update files {deep:{...}} for stored posts, pinned to their current versions.
Usage: prep_deep.py OUT_DIR VERSIONS_DIR deep1.json [...]"""
import json, os, sys
out, vdir = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); writes=[]; words=[]
for path in sys.argv[3:]:
    for item in json.load(open(path)):
        d=item["deep"]; i=item["id"]
        import re
        def L(x):
            if isinstance(x,str): return [s for s in re.split(r'(?<=[.!?])\s+(?=[A-Z0-9])',x.strip()) if s]
            return [s.strip() for s in (x or []) if isinstance(s,str) and s.strip()]
        for k in ("context","architecture","numbers","failures","lessons"): d[k]=L(d.get(k))
        for mc in d.get("mechanisms") or []: mc["detail"]=L(mc.get("detail"))
        ver=1 if i.split("-")[0] in ("planetscale","linear","aws","canva") else 2
        def wc(x):
            if isinstance(x,str): return len(x.split())
            if isinstance(x,list): return sum(wc(y) for y in x)
            if isinstance(x,dict): return sum(wc(y) for y in x.values())
            return 0
        words.append(wc(d))
        f=os.path.join(out,i+".json"); json.dump({"deep":d},open(f,"w"),ensure_ascii=False)
        writes.append({"op":"update","collection":"posts","doc_id":i,"file_path":f,"if_version":ver})
json.dump(writes,open(os.path.join(out,"_batch.json"),"w"))
print(len(writes),"deep breakdowns, avg words",sum(words)//max(len(words),1),"max",max(words or [0]))
