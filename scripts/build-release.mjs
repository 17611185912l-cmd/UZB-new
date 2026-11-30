import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {specMeta} from '../src/prototype-spec.ts'
const dist=new URL('../dist/',import.meta.url)
async function files(folder,prefix=''){
 const entries=await readdir(folder,{withFileTypes:true}),result={}
 for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))){
  const path=prefix+entry.name,url=new URL(entry.name+(entry.isDirectory()?'/':''),folder)
  if(entry.isDirectory())Object.assign(result,await files(url,path+'/'))
  else if(path!=='release.json')result[path]=createHash('sha256').update(await readFile(url)).digest('hex')
 }
 return result
}
await writeFile(new URL('release.json',dist),JSON.stringify({repository:process.env.GITHUB_REPOSITORY||'17611185912l-cmd/UZB-new',sourceCommit:process.env.GITHUB_SHA||null,specVersion:specMeta.version,builtAt:new Date().toISOString(),files:await files(dist)},null,2)+'\n')
