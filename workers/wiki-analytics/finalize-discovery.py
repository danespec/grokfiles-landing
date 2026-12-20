"""Run the public HTML hook only after the Wiki's final publication decision."""
from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
hook=" if(status===200&&type.startsWith('text/html')&&res.gahPublicAnalytics)body=res.gahPublicAnalytics(body);"
start=s.index("function send(req,res,status,body,")
end=s.index(" res.writeHead(status,",start)
block=s[start:end]
if block.count(hook)!=1 or 'qualityHtml(' not in block or 'publicationRule(' not in block:
 raise ValueError("Unexpected Wiki response pipeline")
p.write_text(s[:start]+block.replace(hook+'\n','')+hook+'\n'+s[end:])
