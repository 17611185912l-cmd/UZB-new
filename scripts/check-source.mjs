import {readdir,readFile} from 'node:fs/promises'
import {dirname,extname,resolve,relative} from 'node:path'
import {fileURLToPath} from 'node:url'
import ts from 'typescript'
import {parse} from '@vue/compiler-sfc'

const root=fileURLToPath(new URL('../',import.meta.url))
async function sourceFiles(folder){
 const entries=await readdir(folder,{withFileTypes:true}),files=[]
 for(const entry of entries){
  const path=resolve(folder,entry.name)
  if(entry.isDirectory())files.push(...await sourceFiles(path))
  else if(/\.(ts|vue)$/.test(path)&&!path.endsWith('.d.ts'))files.push(path)
 }
 return files
}
const sources=new Set(await sourceFiles(resolve(root,'src'))),visited=new Set(),imports=new Map(),exports=new Map()
async function visit(path){
 if(visited.has(path))return
 visited.add(path)
 let code=await readFile(path,'utf8')
 if(extname(path)==='.vue'){
  const {descriptor}=parse(code,{filename:path})
  code=[descriptor.script?.content,descriptor.scriptSetup?.content].filter(Boolean).join('\n')
 }
 const file=ts.createSourceFile(path,code,ts.ScriptTarget.Latest,true)
 for(const node of file.statements){
  if(ts.isImportDeclaration(node)&&ts.isStringLiteral(node.moduleSpecifier)&&node.moduleSpecifier.text.startsWith('.')){
   const base=resolve(dirname(path),node.moduleSpecifier.text)
   const target=[base,base+'.ts',base+'.vue'].find(candidate=>sources.has(candidate))
   if(!target)continue
   const names=imports.get(target)??new Set()
   const bindings=node.importClause?.namedBindings
   if(bindings&&ts.isNamedImports(bindings))for(const item of bindings.elements)names.add((item.propertyName??item.name).text)
   imports.set(target,names)
   await visit(target)
  }
  if(node.modifiers?.some(modifier=>modifier.kind===ts.SyntaxKind.ExportKeyword)){
   const names=exports.get(path)??[]
   if(ts.isFunctionDeclaration(node)&&node.name)names.push(node.name.text)
   if(ts.isVariableStatement(node))for(const declaration of node.declarationList.declarations)if(ts.isIdentifier(declaration.name))names.push(declaration.name.text)
   exports.set(path,names)
  }
 }
}
await visit(resolve(root,'src/main.ts'))
const unreachable=[...sources].filter(path=>!visited.has(path))
if(unreachable.length)throw Error(`存在无页面入口引用的源码：${unreachable.map(path=>relative(root,path)).join('、')}`)
// Build scripts and model tests are valid consumers of reusable exported helpers.
for(const path of ['scripts/build-spec.mjs','scripts/build-release.mjs','qa/model.test.ts'])await visit(resolve(root,path))
const unused=[...exports].flatMap(([path,names])=>names.filter(name=>!imports.get(path)?.has(name)).map(name=>`${relative(root,path)}:${name}`))
if(unused.length)throw Error(`存在未使用的导出：${unused.join('、')}`)
console.log(`源码引用检查通过：${sources.size}个源码文件均可从应用入口到达；共享导出均有调用方。`)
