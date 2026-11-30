import type { Binding, ConfigState, ContentItem, ModuleKind, ModuleOptions, PageConfig, PageKey, PageModule, Teacher } from './types'
export const clone = <T>(value:T):T => JSON.parse(JSON.stringify(value)) as T
export const subjects = [{value:'math',label:'数学'},{value:'chinese',label:'语文'},{value:'english',label:'英语'},{value:'science',label:'物化生'},{value:'humanities',label:'政史地'}]
// Teacher subject dictionary codes and labels supplied in the reference image.
// Page navigation and center records continue to use their existing subject keys.
export const teacherSubjects = [
 {value:'3126',label:'英语单词'},{value:'3063',label:'奥数'},
 {value:'3047',label:'音乐'},{value:'3046',label:'美术'},{value:'3045',label:'编程'},
 {value:'3044',label:'政治'},{value:'3043',label:'地理'},{value:'3042',label:'历史'},
 {value:'3041',label:'生物'},{value:'3040',label:'化学'},{value:'3039',label:'物理'},
 {value:'3038',label:'英语'},{value:'3037',label:'数学'},{value:'3036',label:'语文'}
]
const legacyTeacherSubjects:Record<string,string>={math:'3037',chinese:'3036',english:'3038'}
function teacherSubjectCode(value:string):string {
 return legacyTeacherSubjects[value]??(teacherSubjects.some(s=>s.value===value)?value:'')
}
function subjectValues(options:ModuleOptions|undefined,pageId:PageKey):string[] {
 // An explicitly empty array stays empty; only missing configuration uses the legacy default.
 if(options?.teacherSubjects!==undefined)return Array.isArray(options.teacherSubjects)?options.teacherSubjects:[]
 return [options?.teacherSubject??pageId]
}
function subjectCodes(values:string[]):string[] {
 return [...new Set(values.filter(value=>typeof value==='string').map(teacherSubjectCode).filter(Boolean))]
}
export const grades = ['一年级','二年级','三年级','四年级','五年级','六年级','初一','初二','初三','高一','高二','高三'].map((label,i)=>({value:i<6?`p${i+1}`:i<9?`j${i-5}`:`s${i-8}`,label}))
export const types = [{value:'backbone',label:'骨干教员'},{value:'professional',label:'专业教员'}]
export const labelOf = (value:string, options:{value:string;label:string}[])=>options.find(o=>o.value===value)?.label||value
const homeModuleSort:Partial<Record<ModuleKind,number>>={subjects:20,features:30,trials:40,teacherTabs:50,navigation:80}
const homeModuleNames:Partial<Record<ModuleKind,string>>={subjects:'金刚位',features:'瓷片区',trials:'体验试听',teacherTabs:'教师分类',navigation:'底部导航'}
export const learningAssessmentItem=(id:string,sort=30):ContentItem=>({id,name:'学习能力评估',image:'',icon:'Reading',color:'#eef5ff',textColor:'#334155',badge:'',linkType:'url',target:'https://example.com/learning-assessment',courseId:'',sort})
function normalizeFeatures(module:PageModule):void {
 module.items.forEach(item=>delete item.subtitle)
 // Only upgrade the known two-slot schema. Preserve every existing record and its order.
 if(module.items.length===2){
  let id=`${module.id}-learning-assessment`
  while(module.items.some(item=>item.id===id))id+='-new'
  module.items.push(learningAssessmentItem(id,Math.max(0,...module.items.map(item=>item.sort))+10))
 }
}
export function configModules(page:PageConfig):PageModule[]{
 if(page.id==='home')return page.modules.filter(m=>homeModuleSort[m.kind]!==undefined).sort((a,b)=>homeModuleSort[a.kind]!-homeModuleSort[b.kind]!)
 // Keep the first existing record of each supported kind as the editable config.
 // Legacy copies stay in storage without creating duplicate configuration entries.
 return ['course','teachers'].flatMap(kind=>{
  const module=page.modules.find(m=>m.kind===kind)
  return module?[module]:[]
 }).sort((a,b)=>a.sort-b.sort)
}
export function saveSubjectModules(state:ConfigState,pageId:PageKey,modules:PageModule[],operator:string,savedAt=new Date().toISOString()):void {
 const page=state.pages.find(p=>p.id===pageId)
 if(!page||pageId==='home')throw Error('学科配置不存在')
 const current=configModules(page)
 if(current.length!==2||modules.length!==2||current.some(m=>modules.filter(v=>v.id===m.id&&v.kind===m.kind).length!==1))throw Error('学科配置不完整，请重新打开后保存')
 const teachers=modules.find(m=>m.kind==='teachers')!
 const courseId=modules.find(m=>m.kind==='course')!.options.courseId
 if(courseId){
  const course=state.courses.find(c=>c.id===courseId)
  if(!course)throw Error('关联课程不存在')
  if(course.subject!==pageId)throw Error('关联课程不属于当前学科')
 }
 const values=subjectValues(teachers.options,pageId)
 const selectedSubjects=subjectCodes(values)
 if(!selectedSubjects.length)throw Error('请选择老师学科')
 if(values.some(value=>typeof value!=='string'||!teacherSubjectCode(value)))throw Error('老师学科包含无效选项，请重新选择')
 const saved=new Map(modules.map(m=>[m.id,clone(m)]))
 const savedTeachers=saved.get(teachers.id)!
 savedTeachers.options=withoutTeacherIds(savedTeachers.options)
 delete savedTeachers.options.teacherSubject
 savedTeachers.options.teacherSubjects=selectedSubjects
 page.modules=page.modules.map(m=>saved.get(m.id)??m)
 page.updatedAt=savedAt
 page.updatedBy=operator
}
export function savePageModule(state:ConfigState,pageId:PageKey,module:PageModule,operator:string,savedAt=new Date().toISOString()):void {
 const page=state.pages.find(p=>p.id===pageId)
 if(!page)throw Error('配置页面不存在')
 const saved=clone(module)
 if(pageId==='home'){if(saved.kind==='features')normalizeFeatures(saved);saved.updatedAt=savedAt;saved.updatedBy=operator}
 const index=page.modules.findIndex(m=>m.id===saved.id)
 if(index<0)page.modules.push(saved);else page.modules[index]=saved
}
export function filterOptions(state:ConfigState,group:'subject'|'grade'|'teacherType'){return state.dictionaries.filter(d=>d.group===group).sort((a,b)=>a.sort-b.sort).map(d=>({value:d.id,label:d.name}))}
export function centerDeleteReason(state:ConfigState,centerId:string):string {
 return state.bindings.some(binding=>binding.centerId===centerId)?'该中心已关联教师，请先解除关联后再删除。':''
}
export function deleteCenters(state:ConfigState,centerIds:string[]):void {
 const ids=new Set(centerIds)
 for(const id of ids){
  if(!state.centers.some(center=>center.id===id))throw Error('学习中心已不存在，请刷新后重试')
  const reason=centerDeleteReason(state,id)
  if(reason)throw Error(reason)
 }
 state.centers=state.centers.filter(center=>!ids.has(center.id))
 // Retired references must not block deletion or point at a removed center.
 for(const course of state.courses)course.centerIds=course.centerIds.filter(id=>!ids.has(id))
 if(ids.has(state.location.defaultCenterId))state.location.defaultCenterId=''
}
export function bindingIssue(state:ConfigState,b:Binding):string {
 const center=state.centers.find(c=>c.id===b.centerId),teacher=state.teachers.find(t=>t.id===b.teacherId)
 if(!center||!teacher)return '中心或教师已不存在'
 if(!teacher.subjects.length||!teacher.grades.length)return '请在老师资料中配置授课学科和年级'
 if(state.bindings.some(x=>x.id!==b.id&&x.centerId===b.centerId&&x.teacherId===b.teacherId))return '该教师已绑定此中心，请编辑已有关系'
 return ''
}
export function eligibility(state:ConfigState,b:Binding):string {
 const issue=bindingIssue(state,b);if(issue)return issue
 const teacher=state.teachers.find(t=>t.id===b.teacherId)!
 if(!teacher.verified)return '教师尚未实名认证'
 return ''
}
export function visibleTeachers(state:ConfigState,centerId:string,subject:string|string[],type='',grade='',recommended=false,sort='manual'):Teacher[]{
 if(Array.isArray(subject)&&!subject.length)return []
 const selectedSubjects=Array.isArray(subject)?subject:subject?[subject]:[]
 const subjectMatches=(values:string[])=>selectedSubjects.some(selected=>values.some(value=>value===selected||!!teacherSubjectCode(selected)&&teacherSubjectCode(value)===teacherSubjectCode(selected)))
 const bindings=state.bindings.filter(b=>(!centerId||b.centerId===centerId)&&(!recommended||b.recommended)&&!eligibility(state,b)).sort((a,b)=>a.sort-b.sort)
 const ids=new Set<string>();const result:Teacher[]=[]
 for(const binding of bindings){const teacher=state.teachers.find(t=>t.id===binding.teacherId)!;if(ids.has(teacher.id)||type&&teacher.type!==type||selectedSubjects.length&&!subjectMatches(teacher.subjects)||grade&&!teacher.grades.includes(grade))continue;ids.add(teacher.id);result.push(teacher)}
 if(sort==='experience')result.sort((a,b)=>b.experience-a.experience)
 return result
}
export function teacherSubjectsOf(page:PageConfig):string[] {
 return subjectCodes(subjectValues(configModules(page).find(m=>m.kind==='teachers')?.options,page.id))
}
function withoutTeacherIds<T extends object>(options:T):T {
 const result={...options} as T & {teacherIds?:unknown}
 delete result.teacherIds
 return result
}
export function validateState(state:ConfigState):string[]{
 const issues:string[]=[]
 for(const p of state.pages)for(const m of p.modules){
  const prefix=`${p.name} / ${m.name}`
  if(m.kind==='course'&&m.options.courseId&&!state.courses.some(c=>c.id===m.options.courseId))issues.push(`${prefix}：请关联课程`)
  for(const i of m.items){
   if(!i.name.trim())issues.push(`${prefix}：内容标题不能为空`)
   if(i.linkType!=='none'&&!i.target.trim())issues.push(`${prefix} / ${i.name}：缺少跳转目标`)
   if(i.linkType==='url'&&!/^https?:\/\//.test(i.target))issues.push(`${prefix} / ${i.name}：网页链接须以 http(s) 开头`)
   if(i.linkType==='subject'&&!state.pages.some(page=>page.id===i.target))issues.push(`${prefix} / ${i.name}：目标学科页不存在`)
   if(i.linkType==='course'&&!state.courses.some(c=>c.id===i.target))issues.push(`${prefix} / ${i.name}：目标课程不存在`)
  }
 }
 for(const b of state.bindings){const issue=bindingIssue(state,b);if(issue)issues.push(`教师绑定 ${b.id}：${issue}`)}
 return issues
}
export const pageSubject=(key:PageKey)=>key==='home'?'':key

// Earlier local records may still contain activation and scheduling fields.
// Remove those fields while retaining configured content and relationships.
export function normalizeConfig(value:ConfigState):ConfigState {
 const legacy=Number(value.schema)===1
 const config=clone(value)
 const clean=<T extends object>(record:T):T=>{
  const result={...record} as T & {status?:unknown;enabled?:unknown;startAt?:unknown;endAt?:unknown}
  delete result.status;delete result.enabled;delete result.startAt;delete result.endAt
  return result
 }
 config.schema=2
 config.centers=config.centers.map(clean)
 config.teachers=config.teachers.map(t=>({...clean(t),name:t.name.replace('（已停用）','')}))
 config.bindings=config.bindings.map(binding=>{
  // Teaching subjects and grades belong to the teacher, never to a center relation.
  const result=clean(binding) as Binding & {subjects?:unknown;grades?:unknown}
  delete result.subjects;delete result.grades
  return result
 })
 config.courses=config.courses.map(clean)
 config.dictionaries=config.dictionaries.map(clean)
 config.pages=config.pages.map(p=>({...clean(p),modules:p.modules.map(m=>{
  // Page configuration is shared by every center, including older local records.
  const module={...clean(m)} as typeof m & {scope?:unknown;centerIds?:unknown}
  delete module.scope;delete module.centerIds
  if(p.id==='home'){
   const sort=homeModuleSort[module.kind]
   if(sort!==undefined)module.sort=sort
   const name=homeModuleNames[module.kind]
   if(name!==undefined)module.name=name
  }
  if(p.id!=='home'&&module.kind==='teachers'){
   module.options=withoutTeacherIds(module.options)
   module.options.teacherSubjects=subjectCodes(subjectValues(module.options,p.id))
   delete module.options.teacherSubject
  }
  module.items=m.items.map(clean)
  if(p.id==='home'&&module.kind==='features')normalizeFeatures(module)
  return module
 })}))
 if(legacy)for(const page of config.pages.filter(p=>p.id!=='home'))for(const module of page.modules.filter(m=>m.kind==='course')){
  const course=config.courses.find(c=>c.id===module.options.courseId)
  if(course&&course.subject!==page.id)module.options.courseId=''
 }
 return config
}
