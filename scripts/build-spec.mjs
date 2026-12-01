import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {specMeta,requirements,specSections,documentationNotice,documentedHomeModules} from '../src/prototype-spec.ts'
import {makeSeed} from '../src/data.ts'
import {configModules,teacherSubjects} from '../src/model.ts'
const root=new URL('../',import.meta.url)
const check=process.argv.includes('--check')
const escape=value=>String(value).replaceAll('|','\\|').replaceAll('\n','<br>')
const table=(headers,rows)=>[headers,headers.map(()=> '---'),...rows].map(row=>`| ${row.map(escape).join(' | ')} |`).join('\n')
const bullets=values=>values.map(value=>`- ${value}`).join('\n')
const unique=(values,label)=>{if(new Set(values).size!==values.length)throw Error(`${label} ID重复`)}
unique(requirements.map(r=>r.id),'需求');unique(specSections.map(s=>s.id),'说明');unique(specSections.flatMap(s=>s.cases.map(c=>c.id)),'场景')
for(const req of requirements){
 const section=specSections.find(s=>s.id===req.section)
 if(!section||!section.requirements.includes(req.id))throw Error(`${req.id}需求缺少对应说明`)
}
for(const section of specSections){
 if(!section.summary||!section.entry||!section.cases.length)throw Error(`${section.id}说明不完整`)
 for(const id of section.requirements)if(!requirements.some(r=>r.id===id))throw Error(`${section.id}引用未知需求${id}`)
 for(const c of section.cases)if(!c.given||!c.steps.length||!c.expected.length)throw Error(`${c.id}场景不完整`)
}
// Guard concrete seed/dictionary facts and UI context references, in addition to MD equality.
const home=configModules(makeSeed().pages.find(page=>page.id==='home'))
if(home.length!==documentedHomeModules.length)throw Error('首页模块与说明数量不一致')
for(const [index,module] of documentedHomeModules.entries()){
 const actual=home[index]
 if(actual.kind!==module.id||actual.name!==module.name||actual.items.length!==module.count)throw Error(`${module.name}种子数量/顺序/名称与说明不一致`)
 for(const prefix of ['home-','item-'])if(!specSections.some(s=>s.id===prefix+module.id))throw Error(`${module.name}缺少上下文说明`)
}
const subjectDoc=specSections.find(s=>s.id==='subject-edit').rules.join(' ')
for(const item of teacherSubjects)if(!subjectDoc.includes(item.value+item.label))throw Error(`${item.label}字典与说明不同步`)
const uiFiles=['src/admin-app.vue','src/pages/page-config.vue','src/pages/resource-page.vue','src/components/record-editor.vue','src/components/module-editor.vue','src/components/subject-config-editor.vue','src/components/subject-course-picker.vue','src/components/map-location-input.vue','src/components/center-teachers-dialog.vue']
const uiSources=await Promise.all(uiFiles.map(file=>readFile(new URL(file,root),'utf8')))
for(const [index,file] of uiFiles.entries()){
 const code=uiSources[index]
 for(const match of code.matchAll(/(?<![:\w-])(?:guide-context|context)="([\w-]+)"/g))if(!specSections.some(s=>s.id===match[1]))throw Error(`${file}使用未知说明${match[1]}`)
}
const dynamicContexts=new Set(documentedHomeModules.flatMap(module=>['home-'+module.id,'item-'+module.id]))
const catalogContexts=new Set(['overview','data'])
for(const section of specSections){
 if(dynamicContexts.has(section.id)||catalogContexts.has(section.id))continue
 if(!uiSources.some(code=>code.includes("'"+section.id+"'")||code.includes('"'+section.id+'"')))throw Error(`${section.id}说明没有可达的页面/弹窗入口`)
}
// Keep handoff guidance explicit on every explanation surface and out of business requirements.
for(const file of ['src/components/context-guide.vue','src/components/spec-catalog.vue','src/components/spec-section-content.vue']){
 const code=await readFile(new URL(file,root),'utf8')
 if(!code.includes('data-exclude-from-product="true"'))throw Error(`${file}缺少说明非功能标记`)
}
if(!documentationNotice.includes('不属于业务功能')||!documentationNotice.includes('接口沿用'))throw Error('说明缺少非功能交接声明或既有接口约定')
if(requirements.some(req=>req.id==='G-07'||req.id==='D-02')||specSections.some(section=>section.id==='integration'))throw Error('说明工具或接口建议不应列入业务需求')
const parts=[`# ${specMeta.title}`,`> 非功能备注：${documentationNotice}`, `版本：${specMeta.version} · 核对日期：${specMeta.date}（北京时间）`,
 `范围：${specMeta.scope}。\n\n预览：${specMeta.preview}\n\n当前存储：${specMeta.storage}`,
 '> 本文由 src/prototype-spec.ts 生成，与页面/弹窗内说明同源。不要直接编辑生成的MD。规则变更先更新说明源，执行 npm run docs:generate；npm run docs:check 校验引用、场景完整性及生成物同步。',
 '## 阅读约定',bullets(['需求清单中的条目是本期已确认范围；“规则/字段”按当前代码核验。场景基线供测试扩展用例，不表示这些场景均已执行自动化或真实服务联调。','说明入口、折叠说明、需求检索与下载均是原型交接工具，不计入业务需求清单；交由AI开发时不得把这些工具或备注文字实现到正式页面。','所有保存仍为本地模拟；页面配置没有真实前台联动。内嵌说明随当前列表/弹窗上下文变化；不是根据任意代码变更自动推断业务规则。']),
 '## 需求列表',`共 ${requirements.length} 项需求，${specSections.length} 个上下文，${specSections.flatMap(s=>s.cases).length} 个可扩展测试场景。`,
 table(['需求ID','分组','需求','验收标准','说明上下文','场景基线ID'],requirements.map(r=>[r.id,r.group,r.title,r.acceptance,r.section,specSections.filter(s=>s.requirements.includes(r.id)).flatMap(s=>s.cases.map(c=>c.id)).join('、')])),
 '## 页面与交互说明目录',bullets(specSections.map(s=>`${s.id}：${s.title}；入口：${s.entry}`))]
for(const section of specSections){
 parts.push(`## ${section.title}（${section.id}）`,`> 非功能备注：${documentationNotice}`,section.summary,`入口：${section.entry}\n\n关联需求：${section.requirements.join('、')}`)
 if(section.fields.length)parts.push('### 字段、取值与校验',table(['字段','数据键','控件/展示','必填','约束、默认与解释'],section.fields.map(f=>[f.name,f.key,f.control,f.required,f.rule])))
 parts.push('### 规则与状态',bullets(section.rules),'### 操作和保存边界',bullets(section.flows),'### 测试场景基线')
 for(const c of section.cases)parts.push(`#### ${c.id} ${c.title}`,`前置：${c.given}`,`步骤：\n\n${c.steps.map((step,i)=>`${i+1}. ${step}`).join('\n')}`,`预期：\n\n${bullets(c.expected)}`)
 if(section.limits.length)parts.push('### 当前边界',bullets(section.limits))
}
const markdown=parts.join('\n\n')+'\n'
const targets=['docs/原型开发与测试说明.md','public/prototype-development-test-spec.md']
for(const target of targets){
 const url=new URL(target,root)
 if(check){if(await readFile(url,'utf8').catch(()=> '')!==markdown)throw Error(`${target}不同步，请执行npm run docs:generate`)}
 else{await mkdir(new URL('./',url),{recursive:true});await writeFile(url,markdown)}
}
console.log(`说明${check?'校验':'生成'}通过：${requirements.length}项需求，${specSections.length}个上下文，${specSections.flatMap(s=>s.cases).length}个测试场景；${targets.map(t=>fileURLToPath(new URL(t,root))).join('、')}`)
