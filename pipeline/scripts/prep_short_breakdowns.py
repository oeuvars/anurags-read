"""Make update files {brief:{...}} for existing posts. Usage: prep_briefs.py OUT_DIR briefs1.json [...]"""
import json, os, re, sys
out=sys.argv[1]; os.makedirs(out, exist_ok=True); writes=[]; words=0; n=0
for path in sys.argv[2:]:
    for item in json.load(open(path)):
        b={k:[s.strip() for s in item["brief"].get(k,[]) if s.strip()] for k in ("problem","approach","numbers","tradeoffs","lessons")}
        words+=sum(len(s.split()) for v in b.values() for s in v); n+=1
        f=os.path.join(out,item["id"]+".json"); json.dump({"brief":b},open(f,"w"),ensure_ascii=False)
        writes.append({"op":"update","collection":"posts","doc_id":item["id"],"file_path":f,"if_version":1})
json.dump(writes,open(os.path.join(out,"_batch.json"),"w"))
print(n,"briefs, avg words",round(words/max(n,1)))
