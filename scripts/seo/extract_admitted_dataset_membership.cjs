const fs=require('fs'),path=require('path');
const allowed=new Set(JSON.parse(fs.readFileSync('/app/efta-index-eligible-20261120.json')).ids);
const output={};
const folders=['/doj/_incoming','/doj/All Data'].flatMap(base=>fs.readdirSync(base,{withFileTypes:true}).filter(x=>x.isDirectory()&&/^(?:DS(?:9|10|11|12)(?:_chunk_\d+)?|VOL0000[1-8])$/.test(x.name)).map(x=>[base,x.name]));
for(const [base,folder] of folders){
 const num=Number(folder.match(/^(?:DS|VOL)0*(\d+)/)[1]),pending=[base+'/'+folder];
 while(pending.length){ const dir=pending.pop(); for(const item of fs.readdirSync(dir,{withFileTypes:true})){
 if(item.name.startsWith('.')||item.name==='@eaDir')continue;
 const f=path.join(dir,item.name);
 if(item.isDirectory())pending.push(f);
 else if(item.isFile()&&/^EFTA\d{8}\.pdf$/i.test(item.name)){const id=item.name.slice(0,12).toUpperCase();if(allowed.has(id)){let values=output[id]||=[];if(!values.includes(num))values.push(num)}}
 }}
}
console.log(JSON.stringify(Object.fromEntries(Object.keys(output).sort().map(id=>[id,output[id].sort((a,b)=>a-b)]))));
