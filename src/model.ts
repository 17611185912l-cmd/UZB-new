import type { Binding, Center, ConfigState, ContentItem, ModuleKind, ModuleOptions, PageConfig, PageKey, PageModule } from './types'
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
export function homeItemIssue(state:ConfigState,kind:ModuleKind,item:ContentItem):string {
 if(!item.name?.trim())return '请填写标题'
 if(item.visible!==undefined&&typeof item.visible!=='boolean')return '显示开关值无效'
 if(kind==='teacherTabs')return ['recommended','backbone','professional','vocabulary'].includes(item.target)?'':'请选择分类编码'
 if(kind==='trials'&&item.courseId&&!state.courses.some(course=>course.id===item.courseId))return '关联课程不存在，请重新选择'
 if(typeof item.target!=='string')return '请填写有效的跳转地址'
 if(/^https?:/i.test(item.target.trim())){
  try{const url=new URL(item.target.trim());if(!url.hostname)throw Error()}
  catch{return '请输入有效的 http(s) 网页链接'}
 }
 return ''
}
function normalizeHomeItem(state:ConfigState,kind:ModuleKind,item:ContentItem):ContentItem {
 const result={...item} as ContentItem & {linkType?:unknown}
 result.visible=typeof result.visible==='boolean'?result.visible:true
 // The existing navigation image remains the unselected icon; do not invent a selected variant.
 if(kind==='navigation'&&result.selectedImage===undefined)result.selectedImage=''
 // Retain configured destinations, while keeping old no-navigation entries inactive.
 if(kind!=='teacherTabs'){
  if(result.linkType==='none')result.target=''
  if(result.linkType==='course')result.target=state.courses.find(course=>course.id===result.target)?.target||result.target
 }
 delete result.linkType
 if(kind==='trials')delete result.subtitle
 return result
}
export const learningAssessmentItem=(id:string,sort=30):ContentItem=>({id,name:'学习能力评估',image:'',icon:'Reading',color:'#eef5ff',textColor:'#334155',badge:'',target:'https://example.com/learning-assessment',courseId:'',sort,visible:true})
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
export function saveSubjectConfig(state:ConfigState,pageId:PageKey,draft:Pick<PageConfig,'name'|'modules'>,operator:string,savedAt=new Date().toISOString()):void {
 const page=state.pages.find(p=>p.id===pageId)
 if(!page||pageId==='home')throw Error('学科配置不存在')
 if(typeof draft.name!=='string'||!draft.name.trim())throw Error('请填写学科标题')
 const {modules}=draft
 const current=configModules(page)
 if(current.length!==2||modules.length!==2||current.some(m=>modules.filter(v=>v.id===m.id&&v.kind===m.kind).length!==1))throw Error('学科配置不完整，请重新打开后保存')
 const teachers=modules.find(m=>m.kind==='teachers')!
 const courseId=modules.find(m=>m.kind==='course')!.options.courseId
 if(typeof courseId!=='string'||!courseId.trim())throw Error('请选择关联课程')
 const course=state.courses.find(c=>c.id===courseId)
 if(!course)throw Error('关联课程不存在')
 if(course.subject!==pageId)throw Error('关联课程不属于当前学科')
 const values=subjectValues(teachers.options,pageId)
 const selectedSubjects=subjectCodes(values)
 if(!selectedSubjects.length)throw Error('请选择老师学科')
 if(values.some(value=>typeof value!=='string'||!teacherSubjectCode(value)))throw Error('老师学科包含无效选项，请重新选择')
 const saved=new Map(modules.map(m=>[m.id,clone(m)]))
 saved.get(modules.find(m=>m.kind==='course')!.id)!.options.courseId=courseId
 const savedTeachers=saved.get(teachers.id)!
 savedTeachers.options=withoutTeacherIds(savedTeachers.options)
 delete savedTeachers.options.teacherSubject
 savedTeachers.options.teacherSubjects=selectedSubjects
 page.name=draft.name.trim()
 page.modules=page.modules.map(m=>saved.get(m.id)??m)
 page.updatedAt=savedAt
 page.updatedBy=operator
}
export function saveHomeModule(state:ConfigState,module:PageModule,operator:string,savedAt=new Date().toISOString()):void {
 const page=state.pages.find(page=>page.id==='home')
 const index=page?.modules.findIndex(current=>current.id===module.id&&current.kind===module.kind)??-1
 if(!page||index<0||homeModuleSort[module.kind]===undefined)throw Error('首页模块已不存在，请重新打开后保存')
 const saved=clone(module)
 if(saved.items.some(item=>item.visible!==undefined&&typeof item.visible!=='boolean'))throw Error('显示开关值无效')
 saved.items=saved.items.map(item=>normalizeHomeItem(state,saved.kind,item))
 const current=page.modules[index]!
 if(new Set(saved.items.map(item=>item.id)).size!==saved.items.length||saved.items.some(item=>typeof item.id!=='string'||!item.id.trim())||(saved.kind!=='teacherTabs'&&(saved.items.length!==current.items.length||current.items.some(item=>!saved.items.some(value=>value.id===item.id)))))throw Error(saved.kind==='teacherTabs'?'分类条目标识重复或无效，请重新打开后保存':'本期不支持新增或删除内容条目，请重新打开后保存')
 for(const item of saved.items){const issue=homeItemIssue(state,saved.kind,item);if(issue)throw Error(`${item.name||'内容条目'}：${issue}`)}
 if(saved.kind!=='teacherTabs')saved.items.forEach(item=>item.target=item.target.trim())
 saved.name=homeModuleNames[saved.kind]!
 saved.sort=homeModuleSort[saved.kind]!
 if(saved.kind==='features')normalizeFeatures(saved)
 saved.updatedAt=savedAt;saved.updatedBy=operator
 page.modules[index]=saved
}
export function centerDeleteReason(state:ConfigState,centerId:string):string {
 return state.bindings.some(binding=>binding.centerId===centerId)?'该中心已关联教师，请先解除关联后再删除。':''
}
export function saveCenter(state:ConfigState,center:Center,editingId=''):void {
 const index=state.centers.findIndex(current=>current.id===editingId)
 if(editingId&&index<0)throw Error('学习中心已不存在，请关闭后重试')
 const saved=clone(center);saved.name=saved.name.trim()
 if(!saved.name||!saved.manager?.trim()||!saved.address?.trim()||[saved.province,saved.city,saved.district].some(value=>!value?.trim()))throw Error('请完整填写名称、省市区、详细地址和负责人')
 if(!/^[\d+\-() ]{7,20}$/.test(saved.phone))throw Error('联系电话格式不正确')
 if(!Number.isInteger(saved.sort)||saved.sort<0||saved.sort>999999)throw Error('推荐顺序须为0至999999的整数')
 if(editingId&&saved.id!==editingId)throw Error('学习中心标识不一致，请重新打开后保存')
 if(state.centers.some(current=>current.id!==editingId&&(current.id===saved.id||current.name===saved.name)))throw Error('编码或名称已存在，请修改后保存')
 if(index<0)state.centers.unshift(saved);else state.centers[index]=saved
}
export function deleteCenter(state:ConfigState,centerId:string):void {
 if(!state.centers.some(center=>center.id===centerId))throw Error('学习中心已不存在，请刷新后重试')
 const reason=centerDeleteReason(state,centerId)
 if(reason)throw Error(reason)
 state.centers=state.centers.filter(center=>center.id!==centerId)
 // Retired references must not block deletion or point at a removed center.
 for(const course of state.courses)course.centerIds=course.centerIds.filter(id=>id!==centerId)
 if(state.location.defaultCenterId===centerId)state.location.defaultCenterId=''
}
export function bindingIssue(state:ConfigState,b:Binding):string {
 const center=state.centers.find(c=>c.id===b.centerId),teacher=state.teachers.find(t=>t.id===b.teacherId)
 if(!center||!teacher)return '中心或教师已不存在'
 if(!teacher.subjects.length||!teacher.grades.length)return '请在老师资料中配置授课学科和年级'
 if(!Number.isInteger(b.sort)||b.sort<0)return '展示顺序须为非负整数'
 if(state.bindings.some(x=>x.id!==b.id&&x.centerId===b.centerId&&x.teacherId===b.teacherId))return '该教师已绑定此中心，请编辑已有关系'
 return ''
}
export function candidateReason(state:ConfigState,centerId:string,teacherId:string):string {
 if(!state.centers.some(center=>center.id===centerId))return '学习中心已不存在'
 const teacher=state.teachers.find(teacher=>teacher.id===teacherId)
 if(!teacher)return '教师已不存在，请重新选择'
 if(state.bindings.some(binding=>binding.centerId===centerId&&binding.teacherId===teacherId))return '已关联'
 if(!teacher.verified)return '尚未实名认证'
 if(!teacher.subjects.length||!teacher.grades.length)return '老师未配置授课范围'
 return ''
}
export function addTeacherBindings(state:ConfigState,centerId:string,teacherIds:string[],newId:()=>string):void {
 const ids=[...new Set(teacherIds)]
 if(!ids.length)throw Error('请选择关联教师')
 for(const id of ids){const reason=candidateReason(state,centerId,id);if(reason)throw Error(`${state.teachers.find(teacher=>teacher.id===id)?.name||'教师'}：${reason}`)}
 const lastSort=Math.max(0,...state.bindings.filter(binding=>binding.centerId===centerId).map(binding=>binding.sort))
 state.bindings.push(...ids.map((teacherId,index)=>({id:newId(),centerId,teacherId,recommended:false,sort:lastSort+(index+1)*10})))
}
export function eligibility(state:ConfigState,b:Binding):string {
 const issue=bindingIssue(state,b);if(issue)return issue
 const teacher=state.teachers.find(t=>t.id===b.teacherId)!
 if(!teacher.verified)return '教师尚未实名认证'
 return ''
}
export function teacherSubjectsOf(page:PageConfig):string[] {
 return subjectCodes(subjectValues(configModules(page).find(m=>m.kind==='teachers')?.options,page.id))
}
function withoutTeacherIds<T extends object>(options:T):T {
 const result={...options} as T & {teacherIds?:unknown}
 delete result.teacherIds
 return result
}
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
  module.items=m.items.map(item=>p.id==='home'&&homeModuleSort[module.kind]!==undefined?normalizeHomeItem(config,module.kind,clean(item)):clean(item))
  if(p.id==='home'&&module.kind==='features')normalizeFeatures(module)
  return module
 })}))
 if(legacy)for(const page of config.pages.filter(p=>p.id!=='home'))for(const module of page.modules.filter(m=>m.kind==='course')){
  const course=config.courses.find(c=>c.id===module.options.courseId)
  if(course&&course.subject!==page.id)module.options.courseId=''
 }
 return config
}
