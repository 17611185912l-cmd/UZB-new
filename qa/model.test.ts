import test from 'node:test'
import assert from 'node:assert/strict'
import {makeSeed,newCenter,newTeacherCategory} from '../src/data.ts'
import {bindingIssue,eligibility,clone,configModules,saveHomeModule,saveSubjectConfig,teacherSubjectsOf,teacherSubjects,centerDeleteReason,deleteCenter,homeItemIssue,saveCenter,candidateReason,addTeacherBindings} from '../src/model.ts'
import {readStored,writeStored,persistChange} from '../src/persistence.ts'
import {applyMapLocation,placeLocation,validMapPoint,reverseMapPoint} from '../src/map-location.ts'
import {applyRegionSelection,regionOptions,regionOptionsWithCurrent,regionPath} from '../src/regions.ts'
import type {ConfigState,PageKey} from '../src/types'

function addSubjectCourseFixture(config:ConfigState,pageId:PageKey){
 const id=`fixture-course-${pageId}`
 config.courses.push({...clone(config.courses[0]!),id,subject:pageId})
 return id
}

test('seed isolates records and covers the full home and subject modules',()=>{
 const a=makeSeed(),b=makeSeed();assert.equal(a.teachers.length,60);assert.equal(b.teachers.length,60)
 a.teachers[0]!.name='changed';assert.notEqual(b.teachers[0]!.name,'changed')
 assert.equal(a.pages.length,6);assert.equal(a.pages[0]!.modules.length,8)
 assert.ok(a.pages.slice(1).every(p=>p.modules.length===4))
})
test('home module order and names are fixed across saves and reloads; subject settings remain editable',()=>{
 const config=makeSeed(),home=config.pages.find(p=>p.id==='home')!,subject=config.pages.find(p=>p.id==='math')!
 const fixed=clone(home.modules.filter(m=>['location','teachers','follow'].includes(m.kind)))
 const content=clone(home.modules.find(m=>m.kind==='features')!.items)
 home.modules.reverse()
 for(const [index,module] of home.modules.entries())if(!fixed.some(m=>m.id===module.id))module.sort=index*100
 home.modules.find(m=>m.kind==='subjects')!.name='学科金刚位'
 home.modules.find(m=>m.kind==='features')!.name='功能卡片'
 for(const kind of ['trials','teacherTabs','navigation'])home.modules.find(m=>m.kind===kind)!.name='自定义模块名称'
 const expected=['subjects','features','trials','teacherTabs','navigation']
 assert.deepEqual(configModules(home).map(m=>m.kind),expected)
 subject.modules[0]!.sort=99
 subject.modules[0]!.name='自定义学科课程模块'
 const subjectBefore=clone(subject)
 const stored=readStored(writeStored({config,revision:3})),restored=stored.config.pages.find(p=>p.id==='home')!
 assert.deepEqual(configModules(restored).map(m=>m.kind),expected)
 assert.deepEqual(configModules(restored).map(m=>m.name),['金刚位','瓷片区','体验试听','教师分类','底部导航'])
 assert.deepEqual(configModules(restored).map(m=>m.sort),[20,30,40,50,80])
 assert.deepEqual(restored.modules.filter(m=>fixed.some(f=>f.id===m.id)).sort((a,b)=>a.sort-b.sort),fixed.sort((a,b)=>a.sort-b.sort))
 assert.deepEqual(restored.modules.find(m=>m.kind==='features')!.items,content)
 assert.deepEqual(stored.config.pages.find(p=>p.id==='math'),subjectBefore)
 assert.equal(configModules(subjectBefore).at(-1)!.kind,'course')
})
test('center bindings remain independent and unlinking preserves the teacher and other centers',()=>{
 const d=makeSeed(),source=d.bindings.find(b=>b.centerId==='lianhu')!,added={...clone(source),id:'multi-center',centerId:'xiaozhai'}
 const before=clone(d),count=d.bindings.filter(b=>b.centerId==='xiaozhai').length
 assert.equal(bindingIssue(d,added),'');d.bindings.push(added)
 assert.equal(d.bindings.filter(b=>b.centerId==='xiaozhai').length,count+1)
 assert.deepEqual(d.teachers,before.teachers)
 d.bindings=d.bindings.filter(b=>b.id!==added.id)
 assert.deepEqual(d.bindings,before.bindings)
})
test('single center deletion rechecks teacher associations without changing data on failure',()=>{
 const config=makeSeed(),before=clone(config)
 assert.equal(centerDeleteReason(config,'preparing'),'')
 assert.equal(centerDeleteReason(config,'xiaozhai'),'该中心已关联教师，请先解除关联后再删除。')
 assert.throws(()=>deleteCenter(config,'xiaozhai'),/该中心已关联教师/)
 assert.deepEqual(config,before)
 // Simulate an association added after a confirmation dialog was opened.
 config.bindings.push({...clone(config.bindings[0]!),id:'late-center-binding',centerId:'preparing'})
 const afterBinding=clone(config)
 assert.throws(()=>deleteCenter(config,'preparing'),/该中心已关联教师/)
 assert.deepEqual(config,afterBinding)
 assert.throws(()=>deleteCenter(config,'missing-center'),/已不存在/)
 assert.deepEqual(config,afterBinding)
})
test('deleting an unbound center ignores old course/default references and removes only those stale references',()=>{
 const config=makeSeed(),centerId=config.location.defaultCenterId
 config.bindings=config.bindings.filter(binding=>binding.centerId!==centerId)
 assert.ok(config.courses.some(course=>course.centerIds.includes(centerId)))
 const before=clone(config)
 assert.equal(centerDeleteReason(config,centerId),'')
 deleteCenter(config,centerId)
 assert.deepEqual(config.centers,before.centers.filter(center=>center.id!==centerId))
 assert.equal(config.location.defaultCenterId,'')
 assert.deepEqual(config.location,{...before.location,defaultCenterId:''})
 assert.deepEqual(config.courses,before.courses.map(course=>({...course,centerIds:course.centerIds.filter(id=>id!==centerId)})))
 assert.deepEqual(config.teachers,before.teachers);assert.deepEqual(config.bindings,before.bindings)
 assert.deepEqual(config.pages,before.pages);assert.deepEqual(config.materials,before.materials);assert.deepEqual(config.dictionaries,before.dictionaries)
 const saved=readStored(writeStored({config,revision:4}))
 assert.deepEqual(saved.config,config)
})
test('invalid and duplicate relations are rejected; real-name verification remains required',()=>{
 const d=makeSeed(),b=d.bindings[0]!
 assert.match(bindingIssue(d,{...b,id:'duplicate'}),/已绑定/)
 const teacher=d.teachers.find(t=>t.id===b.teacherId)!
 const originalSubjects=[...teacher.subjects]
 teacher.subjects=[];assert.match(bindingIssue(d,b),/老师资料/)
 teacher.subjects=originalSubjects
 teacher.verified=false;assert.match(eligibility(d,b),/实名/)
 teacher.verified=true;assert.equal(eligibility(d,b),'')
})
test('legacy relation scope copies are removed on load and save without changing teacher profiles or relation metadata',()=>{
 const config=makeSeed(),expected=clone(config)
 config.bindings.forEach((binding,index)=>Object.assign(binding,{subjects:index%2?[]:['english'],grades:['s3']}))
 const restored=readStored(JSON.stringify({config,revision:7}))
 assert.deepEqual(restored,{config:expected,revision:7})
 assert.deepEqual(JSON.parse(writeStored({config,revision:7})).config.bindings,expected.bindings)
 assert.deepEqual(config.teachers,expected.teachers)
 assert.ok('subjects' in config.bindings[0]!);assert.ok('grades' in config.bindings[0]!)
 assert.ok(restored.config.bindings.every(binding=>!('subjects' in binding)&&!('grades' in binding)))
 assert.deepEqual(readStored(writeStored(restored)),restored)
})
test('teacher scope updates apply to every linked center while recommendation, order and unlinking remain independent',()=>{
 const config=makeSeed(),source=config.bindings.find(b=>b.teacherId==='yuan')!,teacher=config.teachers.find(t=>t.id==='yuan')!
 const added={...clone(source),id:'teacher-scope-second-center',centerId:'preparing',recommended:false,sort:999}
 config.bindings.push(added)
 const beforeRelations=clone(config.bindings)
 teacher.subjects=['english'];teacher.grades=['s2']
 // Legacy center subjects do not define or constrain the teacher's scope.
 config.centers.find(c=>c.id==='xiaozhai')!.subjects=[]
 assert.equal(bindingIssue(config,source),'');assert.equal(bindingIssue(config,added),'')
 assert.equal(eligibility(config,source),'');assert.equal(eligibility(config,added),'')
 assert.equal(source.recommended,true);assert.equal(added.recommended,false)
 assert.deepEqual(config.bindings,beforeRelations)
 const restored=readStored(writeStored({config,revision:8})).config
 assert.deepEqual(restored.teachers,config.teachers);assert.deepEqual(restored.bindings,beforeRelations)
 restored.bindings=restored.bindings.filter(b=>b.id!==added.id)
 assert.equal(eligibility(restored,source),'')
 assert.deepEqual(restored.teachers,config.teachers)
 assert.deepEqual(restored.bindings,beforeRelations.filter(b=>b.id!==added.id))
})
test('legacy center targeting is removed from all pages without changing content or center relationships',()=>{
 const d=makeSeed(),expected=clone(d)
 for(const page of d.pages)for(const [index,module] of page.modules.entries()){
  Object.assign(module,{scope:'selected',centerIds:index%2?['missing-center']:[]})
 }
 d.pages[0]!.modules[2]!.items[0]!.name='已配置的卡片内容'
 expected.pages[0]!.modules[2]!.items[0]!.name='已配置的卡片内容'
 const restored=readStored(JSON.stringify({config:d,revision:4}))
 assert.deepEqual(restored,{config:expected,revision:4})
 assert.deepEqual(readStored(writeStored(restored)),restored)
 assert.deepEqual(d.bindings,expected.bindings)
 assert.ok('scope' in d.pages[0]!.modules[0]!)
})
test('legacy configuration migrates without activation or scheduling gates',()=>{
 const d=makeSeed(),m=d.pages[0]!.modules[1]!,b=d.bindings[0]!
 Object.assign(d,{schema:1});Object.assign(d.pages[0]!,{enabled:false})
 Object.assign(m,{enabled:false,startAt:'2099-01-01',endAt:'2099-12-31'});Object.assign(m.items[0]!,{enabled:false})
 Object.assign(b,{status:'disabled'});Object.assign(d.centers.find(c=>c.id===b.centerId)!,{status:'disabled'})
 Object.assign(d.teachers.find(t=>t.id===b.teacherId)!,{status:'disabled'})
 const migrated=readStored(JSON.stringify({draft:d,versions:[{snapshot:makeSeed()}],audit:[],revision:12}))
 assert.equal(migrated.config.schema,2);assert.equal(migrated.revision,12)
 assert.equal(eligibility(migrated.config,b),'')
 assert.equal(migrated.config.pages[0]!.modules[1]!.items[0]!.name,m.items[0]!.name)
 const stored=JSON.parse(writeStored(migrated))
 assert.deepEqual(Object.keys(stored).sort(),['config','revision'])
 for(const key of ['status','enabled','startAt','endAt'])assert.ok(!JSON.stringify(stored.config).includes(`"${key}":`))
})
test('saved effective configuration is read directly on reload',()=>{
 const stored={config:makeSeed(),revision:1},module=stored.config.pages[0]!.modules.find(m=>m.kind==='features')!
 module.items[0]!.name='保存后直接生效'
 const restored=readStored(writeStored(stored))
 assert.equal(restored.config.pages[0]!.modules.find(m=>m.kind==='features')!.items[0]!.name,'保存后直接生效')
 assert.deepEqual(restored,stored)
 assert.throws(()=>readStored(JSON.stringify({config:{schema:9}})),/版本不兼容/)
})
test('porcelain cards have three entries without subtitles and assessment uses an editable demo web link',()=>{
 const config=makeSeed(),home=config.pages.find(p=>p.id==='home')!,features=home.modules.find(m=>m.kind==='features')!
 assert.deepEqual(features.items.map(item=>item.name),['单词速记软件','高考志愿','学习能力评估'])
 assert.ok(features.items.every(item=>!('subtitle' in item)))
 assert.ok(!('linkType' in features.items[2]!))
 assert.equal(features.items[2]!.target,'https://example.com/learning-assessment')
 const before=clone(config),edited=clone(features)
 edited.items[2]!.target='https://example.com/custom-assessment'
 edited.items.reverse();edited.items.forEach((item,index)=>item.sort=(index+1)*10)
 edited.items[0]!.subtitle='stale field must not return'
 assert.deepEqual(config,before)
 saveHomeModule(config,edited,'测试运营','2026-11-30T08:00:00.000Z')
 const stored=readStored(writeStored({config,revision:3})),saved=stored.config.pages.find(p=>p.id==='home')!.modules.find(m=>m.kind==='features')!
 assert.equal(saved.items.length,3);assert.equal(saved.items[0]!.name,'学习能力评估')
 assert.equal(saved.items[0]!.target,'https://example.com/custom-assessment')
 assert.ok(saved.items.every(item=>!('subtitle' in item)))
 assert.equal(saved.updatedBy,'测试运营');assert.equal(saved.updatedAt,'2026-11-30T08:00:00.000Z')
 assert.deepEqual(stored.config.teachers,before.teachers);assert.deepEqual(stored.config.bindings,before.bindings)
 assert.deepEqual(stored.config.pages.filter(p=>p.id!=='home'),before.pages.filter(p=>p.id!=='home'))
 assert.deepEqual(stored.config.pages[0]!.modules.filter(m=>m.kind!=='features'),before.pages[0]!.modules.filter(m=>m.kind!=='features'))
})
test('legacy two-card porcelain config adds only the assessment and strips subtitles without resetting user data',()=>{
 const config=makeSeed(),features=config.pages[0]!.modules.find(m=>m.kind==='features')!
 features.items=features.items.slice(0,2).reverse()
 features.items[0]!.name='自定义高考志愿';features.items[0]!.image='data:image/png;base64,fixture'
 features.items[0]!.target='https://example.com/custom-volunteer';features.items[0]!.sort=90
 features.items[0]!.subtitle='已移除的副标题';features.items[1]!.subtitle='另一个旧副标题'
 features.updatedAt='2026-11-29T01:02:03.000Z';features.updatedBy='历史账号'
 const before=clone(config),existing=clone(features.items).map(item=>{delete item.subtitle;return item})
 const migrated=readStored(JSON.stringify({config,revision:8})),saved=migrated.config.pages[0]!.modules.find(m=>m.kind==='features')!
 assert.equal(saved.items.length,3);assert.deepEqual(saved.items.slice(0,2),existing)
 assert.equal(saved.items[2]!.name,'学习能力评估');assert.equal(saved.items[2]!.sort,100)
 assert.ok(!('linkType' in saved.items[2]!));assert.equal(saved.items[2]!.target,'https://example.com/learning-assessment')
 assert.equal(new Set(saved.items.map(item=>item.id)).size,3)
 assert.equal(saved.updatedAt,features.updatedAt);assert.equal(saved.updatedBy,features.updatedBy);assert.equal(migrated.revision,8)
 assert.deepEqual(readStored(writeStored(migrated)),migrated)
 assert.deepEqual(config,before)
 assert.deepEqual(migrated.config.pages[0]!.modules.filter(m=>m.kind!=='features'),before.pages[0]!.modules.filter(m=>m.kind!=='features'))
 assert.deepEqual(migrated.config.centers,before.centers);assert.deepEqual(migrated.config.teachers,before.teachers);assert.deepEqual(migrated.config.bindings,before.bindings)
})
test('trial subtitles are removed on load and save while retaining course data and other configured fields',()=>{
 const config=makeSeed(),home=config.pages.find(page=>page.id==='home')!,trials=home.modules.find(module=>module.kind==='trials')!
 assert.ok(trials.items.every(item=>!('subtitle' in item)))
 trials.items.forEach((item,index)=>{
  item.subtitle=`旧试听副标题${index}`
  item.image=`data:image/png;base64,fixture${index}`
  item.target=`/pages/trial/index?slot=${index}`
 })
 trials.updatedAt='2026-11-29T01:02:03.000Z';trials.updatedBy='历史运营'
 const before=clone(config),expected=clone(trials)
 expected.items.forEach(item=>delete item.subtitle)
 const migrated=readStored(JSON.stringify({config,revision:12}))
 const saved=migrated.config.pages.find(page=>page.id==='home')!.modules.find(module=>module.id===trials.id)!
 assert.deepEqual(saved,expected);assert.equal(migrated.revision,12)
 assert.deepEqual(migrated.config.courses,before.courses)
 assert.deepEqual(migrated.config.pages[0]!.modules.filter(module=>module.kind!=='trials'),before.pages[0]!.modules.filter(module=>module.kind!=='trials'))
 assert.deepEqual(migrated.config.pages.filter(page=>page.id!=='home'),before.pages.filter(page=>page.id!=='home'))
 assert.deepEqual(migrated.config.teachers,before.teachers);assert.deepEqual(migrated.config.bindings,before.bindings)
 assert.deepEqual(readStored(writeStored(migrated)),migrated);assert.deepEqual(config,before)
 const draft=clone(saved);draft.items[0]!.subtitle='旧客户端重新带入的副标题'
 saveHomeModule(migrated.config,draft,'测试运营','2026-12-01T09:00:00.000Z')
 const updated=migrated.config.pages[0]!.modules.find(module=>module.id===trials.id)!
 assert.ok(updated.items.every(item=>!('subtitle' in item)))
 assert.deepEqual(updated.items,expected.items);assert.deepEqual(migrated.config.courses,before.courses)
 assert.equal(draft.items[0]!.subtitle,'旧客户端重新带入的副标题')
})

test('navigation icon migration retains the old unselected image without inventing or overwriting selected icons',()=>{
 const config=makeSeed(),navigation=config.pages[0]!.modules.find(module=>module.kind==='navigation')!
 assert.ok(navigation.items.every(item=>item.selectedImage===''))
 navigation.items.forEach((item,index)=>{item.image=`data:image/png;base64,legacy-${index}`;delete item.selectedImage})
 navigation.items[1]!.selectedImage='data:image/png;base64,configured-selected'
 navigation.items[2]!.selectedImage=''
 navigation.updatedAt='2026-12-01T01:02:03.000Z';navigation.updatedBy='历史运营'
 const before=clone(config),expected=clone(config)
 expected.pages[0]!.modules.find(module=>module.kind==='navigation')!.items.forEach(item=>item.selectedImage??='')
 const restored=readStored(JSON.stringify({config,revision:7}))
 assert.deepEqual(restored,{config:expected,revision:7})
 assert.deepEqual(readStored(writeStored(restored)),restored)
 assert.deepEqual(config,before)
 assert.ok(restored.config.pages[0]!.modules.filter(module=>['subjects','features','trials'].includes(module.kind)).every(module=>module.items.every(item=>!('selectedImage' in item))))
})

test('navigation selected and unselected icons save independently with item order and visibility, and failures stay atomic',()=>{
 const config=makeSeed(),navigation=config.pages[0]!.modules.find(module=>module.kind==='navigation')!,before=clone(config)
 const draft=clone(navigation)
 draft.items.forEach((item,index)=>{
  item.selectedImage=`data:image/svg+xml;base64,selected-${index}`
  item.image=`data:image/png;base64,unselected-${index}`
 })
 draft.items[0]!.visible=false
 draft.items.reverse();draft.items.forEach((item,index)=>item.sort=(index+1)*10)
 assert.deepEqual(config,before)
 saveHomeModule(config,draft,'图标测试','2026-12-02T01:02:03.000Z')
 const saved=config.pages[0]!.modules.find(module=>module.id===navigation.id)!
 assert.deepEqual(saved.items,draft.items)
 assert.equal(saved.updatedAt,'2026-12-02T01:02:03.000Z');assert.equal(saved.updatedBy,'图标测试')
 assert.deepEqual(config.pages[0]!.modules.filter(module=>module.id!==navigation.id),before.pages[0]!.modules.filter(module=>module.id!==navigation.id))
 assert.deepEqual(config.pages.slice(1),before.pages.slice(1));assert.deepEqual(config.courses,before.courses)
 assert.deepEqual(config.teachers,before.teachers);assert.deepEqual(config.bindings,before.bindings)
 const restored=readStored(writeStored({config,revision:8}))
 assert.deepEqual(restored.config,config)
 const edit=clone(saved),oldUnselected=edit.items[0]!.image
 edit.items[0]!.selectedImage='data:image/png;base64,replaced-selected'
 saveHomeModule(restored.config,edit,'图标测试')
 const current=restored.config.pages[0]!.modules.find(module=>module.id===navigation.id)!
 assert.equal(current.items[0]!.selectedImage,edit.items[0]!.selectedImage);assert.equal(current.items[0]!.image,oldUnselected)
 const valid=clone(restored),invalid=clone(current)
 invalid.items[0]!.selectedImage='data:image/png;base64,not-saved';invalid.items[0]!.target='https://'
 assert.throws(()=>saveHomeModule(restored.config,invalid,'失败测试'),/网页链接/)
 assert.deepEqual(restored,valid)
 assert.throws(()=>persistChange(restored,next=>saveHomeModule(next,edit,'失败测试'),()=>{throw Error('存储失败')}),/存储失败/)
 assert.deepEqual(restored,valid)
})

test('saving a home module records its editor and time with its images, preserving other modules and reloads',()=>{
 const config=makeSeed(),home=config.pages.find(p=>p.id==='home')!
 assert.ok(home.modules.every(m=>m.updatedAt===undefined&&m.updatedBy===undefined))
 const source=clone(home.modules.find(m=>m.kind==='subjects')!),edited=clone(source)
 const untouched=clone(home.modules.filter(m=>m.id!==edited.id))
 edited.items[0]!.image='data:image/svg+xml;base64,PHN2Zy8+'
 saveHomeModule(config,edited,'运营管理员','2026-11-29T01:02:03.000Z')
 const saved=home.modules.find(m=>m.id===edited.id)!
 assert.equal(saved.updatedAt,'2026-11-29T01:02:03.000Z');assert.equal(saved.updatedBy,'运营管理员')
 assert.equal(saved.items[0]!.image,edited.items[0]!.image)
 assert.equal(edited.updatedAt,undefined);assert.deepEqual(source.items[0]!.image,'')
 assert.deepEqual(home.modules.filter(m=>m.id!==edited.id),untouched)
 const restored=readStored(writeStored({config,revision:2})).config
 assert.deepEqual(restored.pages.find(p=>p.id==='home')!.modules.find(m=>m.id===edited.id),saved)
 saveHomeModule(restored,saved,'另一位管理员','2026-11-29T02:03:04.000Z')
 const latest=restored.pages.find(p=>p.id==='home')!.modules.find(m=>m.id===edited.id)!
 assert.equal(latest.updatedAt,'2026-11-29T02:03:04.000Z');assert.equal(latest.updatedBy,'另一位管理员')
 assert.deepEqual(latest.items,saved.items)
 const subject=clone(config.pages.find(p=>p.id==='math')!.modules[0]!)
 const before=clone(config)
 for(const unsupported of [subject,{...edited,id:'missing-module'},home.modules.find(m=>m.kind==='location')!]){
  assert.throws(()=>saveHomeModule(config,unsupported,'运营管理员'),/首页模块已不存在/)
  assert.deepEqual(config,before)
 }
 assert.deepEqual(config.pages.find(p=>p.id==='math')!.modules[0],subject)
})

test('subject configuration exposes one existing module per kind without deleting different legacy copies',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='humanities')!
 const course=page.modules.find(m=>m.kind==='course')!,teachers=page.modules.find(m=>m.kind==='teachers')!
 const extraCourse={...clone(course),id:'legacy-course',name:'课程卡片',sort:1}
 extraCourse.options.background='#ffffff';extraCourse.options.actionText=''
 const extraTeachers={...clone(teachers),id:'legacy-teachers',name:'教师列表',sort:2}
 extraTeachers.options.limit=7
 page.modules.push(extraTeachers,extraCourse)
 const before=clone(config)
 assert.deepEqual(configModules(page).map(m=>m.id),[course.id,teachers.id])
 assert.deepEqual(config,before)
 const restored=readStored(writeStored({config,revision:3})).config.pages.find(p=>p.id==='humanities')!
 assert.deepEqual(configModules(restored).map(m=>m.id),[course.id,teachers.id])
 assert.deepEqual(restored,page)
})

test('combined subject save persists both sections together and isolates hidden modules and other subjects',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!
 page.modules.push({...clone(page.modules.find(m=>m.kind==='course')!),id:'legacy-course',name:'课程卡片'})
 const before=clone(config),draft=clone(configModules(page))
 const course=draft.find(m=>m.kind==='course')!,teachers=draft.find(m=>m.kind==='teachers')!
 course.options.actionText='立即体验';course.options.background='#eaf3ff';course.sort=45
 teachers.options.limit=12;teachers.options.showBio=false;teachers.sort=15;teachers.options.teacherSubjects=['3037']
 assert.deepEqual(config,before)
 const rejected=[draft.slice(0,1),[draft[0]!,draft[0]!],draft.map(m=>({...m,id:`other-${m.id}`}))]
 for(const input of rejected){assert.throws(()=>saveSubjectConfig(config,'math',{name:page.name,modules:input},'运营管理员'),/不完整/);assert.deepEqual(config,before)}
 assert.throws(()=>saveSubjectConfig(config,'home',{name:page.name,modules:draft},'运营管理员'),/不存在/)
 saveSubjectConfig(config,'math',{name:page.name,modules:draft},'运营管理员','2026-11-29T03:04:05.000Z')
 const restored=readStored(writeStored({config,revision:4})).config
 const saved=restored.pages.find(p=>p.id==='math')!
 assert.deepEqual(configModules(saved).map(m=>m.kind),['teachers','course'])
 for(const module of draft)assert.deepEqual(saved.modules.find(m=>m.id===module.id),module)
 assert.deepEqual(saved.modules.filter(m=>!draft.some(d=>d.id===m.id)),before.pages.find(p=>p.id==='math')!.modules.filter(m=>!draft.some(d=>d.id===m.id)))
 assert.deepEqual(restored.pages.filter(p=>p.id!=='math'),before.pages.filter(p=>p.id!=='math'))
 assert.deepEqual(restored.bindings,before.bindings)
 course.options.actionText='保存后修改弹窗副本'
 assert.equal(saved.modules.find(m=>m.kind==='course')!.options.actionText,'立即体验')
 assert.equal(config.pages.find(p=>p.id==='math')!.modules.find(m=>m.kind==='course')!.options.actionText,'立即体验')
})

test('subject modification records are saved with the whole subject, survive reloads and stay unchanged on invalid saves',()=>{
 const config=readStored(writeStored({config:makeSeed(),revision:1})).config
 const page=config.pages.find(p=>p.id==='chinese')!,draft=clone(configModules(page)),before=clone(config)
 assert.equal(page.updatedAt,undefined);assert.equal(page.updatedBy,undefined)
 draft.find(m=>m.kind==='course')!.options.actionText='立即体验'
 assert.deepEqual(config,before)
 saveSubjectConfig(config,'chinese',{name:page.name,modules:draft},'运营管理员','2026-11-29T03:04:05.000Z')
 const restored=readStored(writeStored({config,revision:2})).config,saved=restored.pages.find(p=>p.id==='chinese')!
 assert.equal(saved.updatedAt,'2026-11-29T03:04:05.000Z');assert.equal(saved.updatedBy,'运营管理员')
 assert.equal(saved.modules.find(m=>m.kind==='course')!.options.actionText,'立即体验')
 assert.deepEqual(restored.pages.filter(p=>p.id!=='chinese'),before.pages.filter(p=>p.id!=='chinese'))
 const validSaved=clone(restored)
 assert.throws(()=>saveSubjectConfig(restored,'chinese',{name:page.name,modules:draft.slice(0,1)},'其他操作人','2026-11-29T04:05:06.000Z'),/不完整/)
 assert.deepEqual(restored,validSaved)
 saveSubjectConfig(restored,'chinese',{name:saved.name,modules:configModules(saved)},'另一位管理员','2026-11-29T05:06:07.000Z')
 const latest=readStored(writeStored({config:restored,revision:3})).config.pages.find(p=>p.id==='chinese')!
 assert.equal(latest.updatedAt,'2026-11-29T05:06:07.000Z');assert.equal(latest.updatedBy,'另一位管理员')
 assert.deepEqual(latest.modules,saved.modules)
 assert.ok(draft.every(m=>m.updatedAt===undefined&&m.updatedBy===undefined))
})

test('teacher subject filtering replaces old teacher lists and preserves all other configuration',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!
 const teachers=page.modules.find(m=>m.kind==='teachers')!
 Object.assign(teachers.options,{teacherIds:['missing','pending-teacher']})
 const before=clone(config),draft=clone(configModules(page))
 assert.deepEqual(teacherSubjectsOf(page),['3037'])
 draft.find(m=>m.kind==='course')!.options.courseId='trial-math'
 draft.find(m=>m.kind==='teachers')!.options.teacherSubjects=['3036']
 saveSubjectConfig(config,'math',{name:page.name,modules:draft},'运营管理员','2026-11-29T06:07:08.000Z')
 const restored=readStored(writeStored({config,revision:2})).config,saved=restored.pages.find(p=>p.id==='math')!
 assert.deepEqual(teacherSubjectsOf(saved),['3036'])
 assert.equal(saved.modules.find(m=>m.kind==='course')!.options.courseId,'trial-math')
 assert.ok(!('teacherIds' in saved.modules.find(m=>m.kind==='teachers')!.options))
 for(const module of saved.modules){
  const expected=clone(before.pages.find(p=>p.id==='math')!.modules.find(m=>m.id===module.id)!)
  if(module.kind==='course')expected.options.courseId='trial-math'
  if(module.kind==='teachers'){
   const options=expected.options as typeof expected.options & {teacherIds?:unknown}
   delete options.teacherIds;options.teacherSubjects=['3036']
  }
  assert.deepEqual(module,expected)
 }
 assert.deepEqual(restored.pages.filter(p=>p.id!=='math'),before.pages.filter(p=>p.id!=='math'))
 assert.deepEqual(restored.bindings,before.bindings);assert.deepEqual(restored.teachers,before.teachers)
 const valid=clone(restored),invalid=clone(configModules(saved))
 invalid.find(m=>m.kind==='teachers')!.options.teacherSubjects=['missing']
 assert.throws(()=>saveSubjectConfig(restored,'math',{name:saved.name,modules:invalid},'另一位管理员'),/请选择老师学科/)
 assert.deepEqual(restored,valid)
 invalid.find(m=>m.kind==='teachers')!.options.teacherSubjects=['3037']
 invalid.find(m=>m.kind==='course')!.options.courseId='ai-chinese'
 assert.throws(()=>saveSubjectConfig(restored,'math',{name:saved.name,modules:invalid},'另一位管理员'),/不属于当前学科/)
 assert.deepEqual(restored,valid)
})

test('custom subject titles save with configuration, survive reloads and keep stable subject identities',()=>{
 const config=makeSeed(),before=clone(config)
 const originalTitles=config.pages.filter(page=>page.id!=='home').map(page=>page.name)
 assert.deepEqual(originalTitles,['数学','语文','英语','物化生','政史地'])
 for(const page of config.pages.filter(page=>page.id!=='home')){
  const courseId=configModules(page).find(module=>module.kind==='course')!.options.courseId||addSubjectCourseFixture(config,page.id)
  const old=clone(config),draft={name:'  自定义 · 综合思维 / Custom 2026  ',modules:clone(configModules(page))}
  // Each page needs a valid course and an explicit teacher choice before a whole-page save.
  draft.modules.find(module=>module.kind==='course')!.options.courseId=courseId
  draft.modules.find(module=>module.kind==='teachers')!.options.teacherSubjects=['3037','3036']
  assert.deepEqual(config,old)
  saveSubjectConfig(config,page.id,draft,'标题测试','2026-12-01T11:00:00.000Z')
  assert.equal(page.name,'自定义 · 综合思维 / Custom 2026')
  assert.equal(page.updatedAt,'2026-12-01T11:00:00.000Z');assert.equal(page.updatedBy,'标题测试')
  assert.deepEqual(config.pages.filter(value=>value.id!==page.id),old.pages.filter(value=>value.id!==page.id))
  assert.deepEqual(config.courses,old.courses);assert.deepEqual(config.teachers,old.teachers);assert.deepEqual(config.bindings,old.bindings)
  const restored=readStored(writeStored({config,revision:10}))
  assert.deepEqual(restored.config,config);assert.equal(restored.revision,10)
  assert.deepEqual(readStored(writeStored(restored)),restored)
  draft.name='取消时的标题';assert.equal(page.name,'自定义 · 综合思维 / Custom 2026')
 }
 assert.deepEqual(config.pages.map(page=>page.id),before.pages.map(page=>page.id))
 assert.deepEqual(config.pages[0],before.pages[0])
 const math=config.pages.find(page=>page.id==='math')!,snapshot=clone(config)
 const crossSubject={name:'语文',modules:clone(configModules(math))}
 crossSubject.modules.find(module=>module.kind==='course')!.options.courseId='ai-chinese'
 assert.throws(()=>saveSubjectConfig(config,'math',crossSubject,'测试'),/不属于当前学科/)
 assert.deepEqual(config,snapshot)
})

test('subject title validation and failed storage leave all fields and modification records unchanged',()=>{
 const config=makeSeed(),page=config.pages.find(page=>page.id==='math')!,before=clone(config)
 const draft={name:'新标题',modules:clone(configModules(page))}
 draft.modules.find(module=>module.kind==='course')!.options.courseId='trial-math'
 for(const name of ['', '  \n\t ',null,42]){
  const invalid=clone(draft);Object.assign(invalid,{name})
  assert.throws(()=>saveSubjectConfig(config,'math',invalid,'测试'),/请填写学科标题/)
  assert.deepEqual(config,before)
 }
 const invalidTeachers=clone(draft)
 invalidTeachers.modules.find(module=>module.kind==='teachers')!.options.teacherSubjects=[]
 assert.throws(()=>saveSubjectConfig(config,'math',invalidTeachers,'测试'),/请选择老师学科/)
 assert.deepEqual(config,before)
 const current={config,revision:3}
 assert.throws(()=>persistChange(current,next=>saveSubjectConfig(next,'math',draft,'测试'),()=>{throw Error('模拟存储失败')}),/模拟存储失败/)
 assert.deepEqual(current,{config:before,revision:3})
 saveSubjectConfig(config,'math',draft,'测试')
 assert.equal(page.name,'新标题')
 assert.equal(configModules(page).find(module=>module.kind==='course')!.options.courseId,'trial-math')
 assert.equal(page.updatedBy,'测试')
})

test('reading old teacher lists removes restrictions without fabricating modification records',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!
 for(const teacherIds of [[],['yuan'],['missing','pending-teacher']]){
  Object.assign(page.modules.find(m=>m.kind==='teachers')!.options,{teacherIds})
  const restored=readStored(JSON.stringify({config,revision:9})),saved=restored.config.pages.find(p=>p.id==='math')!
  assert.deepEqual(teacherSubjectsOf(saved),['3037'])
  assert.ok(!('teacherIds' in saved.modules.find(m=>m.kind==='teachers')!.options))
  assert.equal(saved.updatedAt,undefined);assert.equal(saved.updatedBy,undefined)
  assert.deepEqual(readStored(writeStored(restored)),restored)
 }
})

test('multiple teacher subjects save atomically, deduplicate codes and survive reloads',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='science')!
 const courseId=addSubjectCourseFixture(config,'science'),before=clone(config)
 const draft=clone(configModules(page)),options=draft.find(m=>m.kind==='teachers')!.options
 draft.find(m=>m.kind==='course')!.options.courseId=courseId
 options.teacherSubjects=['3039','3040','3039','3041']
 assert.deepEqual(config,before) // The dialog owns a copy; cancellation discards it.
 saveSubjectConfig(config,'science',{name:page.name,modules:draft},'运营管理员','2026-11-30T06:07:08.000Z')
 const restored=readStored(writeStored({config,revision:7})).config,saved=restored.pages.find(p=>p.id==='science')!
 assert.deepEqual(teacherSubjectsOf(saved),['3039','3040','3041'])
 assert.ok(!('teacherSubject' in saved.modules.find(m=>m.kind==='teachers')!.options))
 assert.equal(saved.updatedAt,'2026-11-30T06:07:08.000Z');assert.equal(saved.updatedBy,'运营管理员')
 assert.deepEqual(restored.pages.filter(p=>p.id!=='science'),before.pages.filter(p=>p.id!=='science'))
 assert.deepEqual(restored.teachers,before.teachers);assert.deepEqual(restored.bindings,before.bindings)
 const valid=clone(restored)
 for(const values of [[],['3039','missing']]){
  const invalid=clone(configModules(saved));invalid.find(m=>m.kind==='teachers')!.options.teacherSubjects=values
  assert.throws(()=>saveSubjectConfig(restored,'science',{name:saved.name,modules:invalid},'其他账号'),/请选择老师学科|无效选项/)
  assert.deepEqual(restored,valid)
 }
 options.teacherSubjects!.push('3036')
 assert.deepEqual(teacherSubjectsOf(saved),['3039','3040','3041'])
})

test('legacy single choices migrate without changing history and explicit arrays take precedence',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!,options=page.modules.find(m=>m.kind==='teachers')!.options
 delete options.teacherSubjects;options.teacherSubject='3039'
 page.updatedAt='2026-11-29T03:04:05.000Z';page.updatedBy='原操作人'
 const before=clone(config),restored=readStored(JSON.stringify({config,revision:4})).config
 assert.deepEqual(config,before)
 const saved=restored.pages.find(p=>p.id==='math')!
 assert.deepEqual(teacherSubjectsOf(saved),['3039'])
 assert.equal(saved.updatedAt,page.updatedAt);assert.equal(saved.updatedBy,page.updatedBy)
 options.teacherSubjects=[]
 assert.deepEqual(teacherSubjectsOf(readStored(JSON.stringify({config})).config.pages.find(p=>p.id==='math')!),[])
 options.teacherSubjects=['math','3037','3036','missing']
 assert.deepEqual(teacherSubjectsOf(readStored(JSON.stringify({config})).config.pages.find(p=>p.id==='math')!),['3037','3036'])
 assert.deepEqual(readStored(writeStored({config:restored,revision:4})).config,restored)
})

test('teacher subject dictionary uses the supplied codes and all 14 choices can be saved and reloaded',()=>{
 const expected=[['3126','英语单词'],['3063','奥数'],['3047','音乐'],['3046','美术'],['3045','编程'],['3044','政治'],['3043','地理'],['3042','历史'],['3041','生物'],['3040','化学'],['3039','物理'],['3038','英语'],['3037','数学'],['3036','语文']]
 assert.deepEqual(teacherSubjects.map(s=>[s.value,s.label]),expected)
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!
 for(const [code] of expected){
  const draft=clone(configModules(page));draft.find(m=>m.kind==='teachers')!.options.teacherSubjects=[code!]
  saveSubjectConfig(config,'math',{name:page.name,modules:draft},'运营管理员')
  const restored=readStored(writeStored({config,revision:1})).config.pages.find(p=>p.id==='math')!
  assert.deepEqual(teacherSubjectsOf(restored),[code])
  assert.deepEqual(restored.modules.find(m=>m.kind==='teachers')!.options.teacherSubjects,[code])
 }
})

test('legacy individual subjects migrate to codes while combined subjects require an explicit dictionary choice',()=>{
 const config=makeSeed(),before=clone(config)
 const expected:Record<string,string[]>={math:['3037'],chinese:['3036'],english:['3038'],science:[],humanities:[]}
 for(const page of config.pages.filter(p=>p.id!=='home')){
  assert.deepEqual(teacherSubjectsOf(page),expected[page.id])
  const options=page.modules.find(m=>m.kind==='teachers')!.options
  delete options.teacherSubjects;options.teacherSubject=page.id
 }
 const restored=readStored(JSON.stringify({config,revision:8})).config
 for(const page of restored.pages.filter(p=>p.id!=='home')){
  assert.deepEqual(teacherSubjectsOf(page),expected[page.id])
  assert.deepEqual(page.modules.find(m=>m.kind==='teachers')!.options.teacherSubjects,expected[page.id])
  assert.ok(!('teacherSubject' in page.modules.find(m=>m.kind==='teachers')!.options))
  assert.equal(page.updatedAt,undefined);assert.equal(page.updatedBy,undefined)
  if(!expected[page.id]!.length){
   const courseId=addSubjectCourseFixture(restored,page.id)
   const snapshot=clone(restored),draft=clone(configModules(page))
   draft.find(module=>module.kind==='course')!.options.courseId=courseId
   assert.throws(()=>saveSubjectConfig(restored,page.id,{name:page.name,modules:draft},'运营管理员'),/请选择老师学科/)
   assert.deepEqual(restored,snapshot)
  }
 }
 assert.deepEqual(restored.teachers,before.teachers);assert.deepEqual(restored.bindings,before.bindings)
 assert.deepEqual(restored.centers,before.centers)
})

test('map address confirmation updates address and hidden coordinates together, preserving center relationships and reloads',()=>{
 const config=makeSeed(),before=clone(config),center=config.centers.find(c=>c.id==='xiaozhai')!
 const point=placeLocation({place_id:123,lat:'34.25',lon:'108.95',name:'测试选点',display_name:'测试选点详细地址',address:{state:'陕西省',city:'西安市',city_district:'雁塔区'}})
 const draft=clone(center) as unknown as Record<string,string|number|boolean|string[]>
 applyMapLocation(draft,point)
 assert.deepEqual(config,before)
 Object.assign(center,draft)
 const saved=readStored(writeStored({config,revision:2})).config
 assert.equal(saved.centers.find(c=>c.id==='xiaozhai')!.address,'测试选点详细地址')
 assert.equal(saved.centers.find(c=>c.id==='xiaozhai')!.lat,34.25)
 assert.equal(saved.centers.find(c=>c.id==='xiaozhai')!.lng,108.95)
 assert.deepEqual(saved.bindings,before.bindings);assert.deepEqual(saved.teachers,before.teachers);assert.deepEqual(saved.courses,before.courses)
 assert.deepEqual(saved.centers.filter(c=>c.id!=='xiaozhai'),before.centers.filter(c=>c.id!=='xiaozhai'))
 const partial={...point,province:'',city:'',district:'',address:'  补充楼层后的地址  '}
 applyMapLocation(draft,partial)
 assert.equal(draft.province,'');assert.equal(draft.city,'');assert.equal(draft.district,'');assert.equal(draft.address,'补充楼层后的地址')
 const unchanged=clone(draft)
 assert.throws(()=>applyMapLocation(draft,{...point,lat:91}),/有效地图位置/)
 assert.throws(()=>applyMapLocation(draft,{...point,address:' '}),/有效地图位置/)
 assert.deepEqual(draft,unchanged)
 assert.equal(validMapPoint(NaN,108),false);assert.equal(validMapPoint(34,181),false)
 assert.throws(()=>placeLocation({lat:'invalid',lon:'108',display_name:'地址'}),/有效地点/)
 const nested=placeLocation({lat:'34.25',lon:'108.95',display_name:'西安地址',address:{state:'陕西省',county:'西安市',city:'雁塔区',city_district:'小寨路街道'}})
 assert.equal(nested.city,'西安市');assert.equal(nested.district,'雁塔区')
 const partialCity=placeLocation({lat:'34.25',lon:'108.95',display_name:'小寨, 雁塔区, 西安市, 陕西省, 中国',address:{state:'陕西省',city:'雁塔区',suburb:'小寨路街道'}})
 assert.equal(partialCity.city,'西安市');assert.equal(partialCity.district,'雁塔区')
})

test('reverse lookup keeps the exact clicked point when the service returns a nearby feature',async()=>{
 const originalFetch=globalThis.fetch
 globalThis.fetch=async()=>new Response(JSON.stringify({lat:'34.2501',lon:'108.9501',name:'附近地标',display_name:'附近地标地址',address:{state:'陕西省',city:'西安市',suburb:'雁塔区'}}),{status:200})
 try{
  const result=await reverseMapPoint(34.25,108.95,new AbortController().signal)
  assert.equal(result.lat,34.25);assert.equal(result.lng,108.95)
  assert.equal(result.address,'附近地标地址');assert.equal(result.district,'雁塔区')
 }finally{globalThis.fetch=originalFetch}
})

test('region cascader covers provinces and municipalities and preserves existing development-zone names without changing shared options',()=>{
 assert.equal(regionOptions.length,34)
 const xian=regionOptions.find(option=>option.value==='陕西省')!.children!.find(option=>option.value==='西安市')!
 assert.ok(xian.children!.some(option=>option.value==='雁塔区'))
 const beijing=regionOptions.find(option=>option.value==='北京市')!
 assert.equal(beijing.children![0]!.value,'北京市')
 assert.ok(beijing.children![0]!.children!.some(option=>option.value==='朝阳区'))
 assert.equal(regionOptions.find(option=>option.value==='重庆市')!.children!.length,1)
 const before=clone(regionOptions),existing=regionOptionsWithCurrent(['陕西省','西安市','高新区'])
 assert.ok(existing.find(option=>option.value==='陕西省')!.children!.find(option=>option.value==='西安市')!.children!.some(option=>option.value==='高新区'))
 assert.deepEqual(regionOptions,before)
})

test('changing region clears the old map location while selecting the same region preserves it',()=>{
 const config=makeSeed(),source=config.centers[0]!,draft=clone(source) as unknown as Record<string,string|number|boolean|string[]>,before=clone(config)
 applyRegionSelection(draft,regionPath(source.province,source.city,source.district))
 assert.deepEqual(draft,source)
 applyRegionSelection(draft,['广东省','广州市','天河区'])
 assert.equal(draft.province,'广东省');assert.equal(draft.city,'广州市');assert.equal(draft.district,'天河区')
 assert.equal(draft.address,'');assert.equal(draft.lat,0);assert.equal(draft.lng,0)
 assert.equal(draft.manager,source.manager);assert.deepEqual(draft.subjects,source.subjects)
 assert.deepEqual(config,before)
 applyRegionSelection(draft,[])
 assert.equal(draft.province,'');assert.equal(draft.city,'');assert.equal(draft.district,'')
})

test('new centers default to all supported subjects after removing service-subject input',()=>{
 const config=makeSeed(),center=newCenter(),before=clone(config)
 assert.equal(center.hours,'')
 assert.deepEqual(center.subjects,['math','chinese','english','science','humanities'])
 assert.equal(center.manager,'');assert.equal(center.address,'')
 center.name='测试中心';center.manager='负责人';config.centers.push(center)
 const binding={...clone(config.bindings[0]!),id:'new-center-binding',centerId:center.id}
 assert.equal(bindingIssue(config,binding),'')
 assert.deepEqual(config.centers.filter(item=>item.id!==center.id),before.centers)
 assert.deepEqual(config.bindings,before.bindings)
})


test('home saves revalidate targets and item identity without changing modification records on failure',()=>{
 const config=makeSeed(),home=config.pages.find(page=>page.id==='home')!,module=home.modules.find(module=>module.kind==='subjects')!,before=clone(config)
 for(const mutate of [
  (draft:typeof module)=>{draft.items[0]!.name='   '},
  (draft:typeof module)=>{Object.assign(draft.items[0]!,{target:42})},
  (draft:typeof module)=>{draft.items.pop()},
  (draft:typeof module)=>{draft.items[1]!.id=draft.items[0]!.id},
  (draft:typeof module)=>{draft.items[0]!.target='https://'}
 ]){
  const draft=clone(module);mutate(draft)
  assert.throws(()=>saveHomeModule(config,draft,'测试运营'))
  assert.deepEqual(config,before)
 }
 const draft=clone(module);draft.items[0]!.target='/pages/course/ai-math'
 assert.equal(homeItemIssue(config,'subjects',draft.items[0]!), '')
 draft.items[0]!.target='';assert.equal(homeItemIssue(config,'subjects',draft.items[0]!), '')
 const classification=home.modules.find(module=>module.kind==='teacherTabs')!.items[0]!
 assert.match(homeItemIssue(config,'teacherTabs',{...classification,target:''}),/分类编码/)
})

test('home item visibility defaults to shown and preserves explicit hidden flags across legacy migration',()=>{
 const config=makeSeed(),home=config.pages.find(page=>page.id==='home')!,modules=configModules(home)
 assert.deepEqual(modules.map(module=>module.items.length),[5,3,2,4,4])
 assert.ok(modules.every(module=>module.items.every(item=>item.visible===true)))
 for(const module of modules){
  module.items[0]!.visible=false
  delete module.items[1]!.visible
  Object.assign(module.items[1]!,{enabled:false})
 }
 const before=clone(config),restored=readStored(JSON.stringify({config,revision:6}))
 const expected=clone(config)
 for(const module of configModules(expected.pages[0]!)){
  module.items[1]!.visible=true
  const old=module.items[1] as typeof module.items[number] & {enabled?:boolean};delete old.enabled
 }
 assert.deepEqual(restored,{config:expected,revision:6})
 assert.deepEqual(readStored(writeStored(restored)),restored);assert.deepEqual(config,before)
})

test('teacher categories can be created from an empty list and appended without changing other modules',()=>{
 const config=makeSeed(),module=config.pages[0]!.modules.find(module=>module.kind==='teacherTabs')!
 module.items=[]
 const before=clone(config),draft=clone(module),created=newTeacherCategory()
 assert.equal(created.name,'');assert.equal(created.target,'');assert.equal(created.visible,true)
 draft.items.push(created)
 assert.throws(()=>saveHomeModule(config,draft,'测试'),/请填写标题/)
 assert.deepEqual(config,before)
 created.name='小学推荐老师'
 assert.throws(()=>saveHomeModule(config,draft,'测试'),/分类编码/)
 assert.deepEqual(config,before)
 created.target='recommended';created.sort=10
 saveHomeModule(config,draft,'新增测试','2026-12-02T02:00:00.000Z')
 const saved=config.pages[0]!.modules.find(current=>current.id===module.id)!
 assert.deepEqual(saved.items,[created]);assert.equal(saved.updatedBy,'新增测试')
 const second=newTeacherCategory();second.name='另一个推荐入口';second.target='recommended';second.sort=20
 assert.notEqual(second.id,created.id)
 const append=clone(saved);append.items.push(second)
 saveHomeModule(config,append,'新增测试')
 const restored=readStored(writeStored({config,revision:3})).config
 assert.deepEqual(restored.pages[0]!.modules.find(current=>current.id===module.id)!.items,[created,second])
 assert.deepEqual(restored.pages[0]!.modules.filter(current=>current.id!==module.id),before.pages[0]!.modules.filter(current=>current.id!==module.id))
 assert.deepEqual(restored.pages.slice(1),before.pages.slice(1));assert.deepEqual(restored.teachers,before.teachers);assert.deepEqual(restored.bindings,before.bindings)
})

test('new category cancellation and failures preserve saved data and fixed modules still reject additions',()=>{
 const config=makeSeed(),module=config.pages[0]!.modules.find(module=>module.kind==='teacherTabs')!,before=clone(config)
 const draft=clone(module),created=newTeacherCategory();created.name='自定义分类';created.target='backbone';created.sort=50
 draft.items.push(created)
 assert.deepEqual(config,before)
 for(const mutate of [
  (value:typeof module)=>{value.items[value.items.length-1]!.id=value.items[0]!.id},
  (value:typeof module)=>{value.items[value.items.length-1]!.id=' '},
  (value:typeof module)=>{value.items[value.items.length-1]!.target='unknown-category'}
 ]){
  const invalid=clone(draft);mutate(invalid)
  assert.throws(()=>saveHomeModule(config,invalid,'失败测试'))
  assert.deepEqual(config,before)
 }
 const current={config,revision:4}
 assert.throws(()=>persistChange(current,next=>saveHomeModule(next,draft,'失败测试'),()=>{throw Error('存储失败')}),/存储失败/)
 assert.deepEqual(current,{config:before,revision:4})
 for(const fixed of configModules(config.pages[0]!).filter(module=>module.kind!=='teacherTabs')){
  const invalid=clone(fixed);invalid.items.push(newTeacherCategory())
  assert.throws(()=>saveHomeModule(config,invalid,'失败测试'),/不支持新增或删除/)
  assert.deepEqual(config,before)
 }
})

test('teacher category deletion saves only the intended remaining items and allows an empty list across reloads',()=>{
 const config=makeSeed(),module=config.pages[0]!.modules.find(module=>module.kind==='teacherTabs')!,before=clone(config)
 const draft=clone(module),deleted=draft.items.splice(1,1)[0]!
 draft.items.forEach((item,index)=>item.sort=(index+1)*10)
 assert.deepEqual(config,before) // Removing from the dialog copy can still be canceled.
 saveHomeModule(config,draft,'删除测试','2026-12-02T04:00:00.000Z')
 const saved=config.pages[0]!.modules.find(value=>value.id===module.id)!
 assert.deepEqual(saved.items,draft.items);assert.ok(!saved.items.some(item=>item.id===deleted.id))
 assert.equal(saved.updatedAt,'2026-12-02T04:00:00.000Z');assert.equal(saved.updatedBy,'删除测试')
 assert.deepEqual(config.pages[0]!.modules.filter(value=>value.id!==module.id),before.pages[0]!.modules.filter(value=>value.id!==module.id))
 assert.deepEqual(config.pages.slice(1),before.pages.slice(1));assert.deepEqual(config.teachers,before.teachers)
 assert.deepEqual(config.bindings,before.bindings);assert.deepEqual(config.courses,before.courses)
 const empty=clone(saved);empty.items=[]
 saveHomeModule(config,empty,'删除测试')
 const restored=readStored(writeStored({config,revision:6}))
 const restoredModule=restored.config.pages[0]!.modules.find(value=>value.id===module.id)!
 assert.deepEqual(restoredModule.items,[]);assert.deepEqual(restoredModule.options,module.options)
 assert.deepEqual(readStored(writeStored(restored)),restored)
 const recreated=clone(restoredModule),item=newTeacherCategory()
 item.name='重新新增';item.target='recommended';recreated.items.push(item)
 saveHomeModule(restored.config,recreated,'新增测试')
 assert.deepEqual(readStored(writeStored(restored)).config.pages[0]!.modules.find(value=>value.id===module.id)!.items,[item])
})

test('category deletion failures do not partially remove items and fixed modules still reject removal',()=>{
 const config=makeSeed(),module=config.pages[0]!.modules.find(value=>value.kind==='teacherTabs')!,before=clone(config)
 const draft=clone(module);draft.items.shift();draft.items[0]!.target='invalid-category'
 assert.throws(()=>saveHomeModule(config,draft,'失败测试'),/分类编码/)
 assert.deepEqual(config,before)
 draft.items[0]!.target='backbone'
 const current={config,revision:4}
 assert.throws(()=>persistChange(current,next=>saveHomeModule(next,draft,'失败测试'),()=>{throw Error('写入失败')}),/写入失败/)
 assert.deepEqual(current,{config:before,revision:4})
 for(const fixed of configModules(config.pages[0]!).filter(value=>value.kind!=='teacherTabs')){
  const invalid=clone(fixed);invalid.items.pop()
  assert.throws(()=>saveHomeModule(config,invalid,'失败测试'),/不支持新增或删除/)
  assert.deepEqual(config,before)
 }
})

test('home visibility saves per module, follows item identity and keeps content, cancellation and failures isolated',()=>{
 const config=makeSeed(),home=config.pages[0]!
 for(const module of configModules(home)){
  const before=clone(config),draft=clone(module)
  draft.items.forEach(item=>item.visible=false)
  assert.deepEqual(config,before)
  draft.items.reverse();draft.items.forEach((item,index)=>item.sort=(index+1)*10)
  const bad=clone(draft);Object.assign(bad.items[0]!,{visible:'false'})
  assert.throws(()=>saveHomeModule(config,bad,'测试运营'),/显示开关值无效/)
  assert.deepEqual(config,before)
  saveHomeModule(config,draft,'测试运营','2026-12-01T10:00:00.000Z')
  const saved=home.modules.find(value=>value.id===module.id)!
  assert.ok(saved.items.every(item=>item.visible===false));assert.deepEqual(saved.items,draft.items)
  assert.equal(saved.updatedAt,'2026-12-01T10:00:00.000Z');assert.equal(saved.updatedBy,'测试运营')
  assert.deepEqual(home.modules.filter(value=>value.id!==module.id),before.pages[0]!.modules.filter(value=>value.id!==module.id))
  assert.deepEqual(config.courses,before.courses);assert.deepEqual(config.bindings,before.bindings)
  assert.deepEqual(config.pages.filter(page=>page.id!=='home'),before.pages.filter(page=>page.id!=='home'))
  const restored=readStored(writeStored({config,revision:7})).config
  assert.deepEqual(restored.pages[0]!.modules.find(value=>value.id===module.id),saved)
  const show=clone(saved);show.items[0]!.visible=true
  saveHomeModule(config,show,'测试运营')
  const current=home.modules.find(value=>value.id===module.id)!
  assert.equal(current.items[0]!.id,show.items[0]!.id);assert.equal(current.items[0]!.visible,true)
  assert.ok(current.items.slice(1).every(item=>item.visible===false))
 }
})

test('each subject requires an existing same-subject course and rejects missing values atomically',()=>{
 const config=makeSeed()
 for(const page of config.pages.filter(page=>page.id!=='home')){
  const courseId=config.courses.find(course=>course.subject===page.id)?.id||addSubjectCourseFixture(config,page.id)
  const before=clone(config),draft={name:`${page.name}已修改`,modules:clone(configModules(page))}
  draft.modules.find(module=>module.kind==='teachers')!.options.teacherSubjects=['3037','3036']
  for(const value of ['', ' \n\t ',undefined,null,42]){
   const invalid=clone(draft);Object.assign(invalid.modules.find(module=>module.kind==='course')!.options,{courseId:value})
   assert.throws(()=>saveSubjectConfig(config,page.id,invalid,'失败测试'),/请选择关联课程/)
   assert.deepEqual(config,before)
  }
  for(const value of ['missing-course',config.courses.find(course=>course.subject!==page.id)!.id]){
   const invalid=clone(draft);invalid.modules.find(module=>module.kind==='course')!.options.courseId=value
   assert.throws(()=>saveSubjectConfig(config,page.id,invalid,'失败测试'),/关联课程不存在|不属于当前学科/)
   assert.deepEqual(config,before)
  }
  draft.modules.find(module=>module.kind==='course')!.options.courseId=courseId
  saveSubjectConfig(config,page.id,draft,'测试运营','2026-12-03T01:00:00.000Z')
  assert.equal(configModules(page).find(module=>module.kind==='course')!.options.courseId,courseId)
  assert.equal(page.name,draft.name);assert.equal(page.updatedBy,'测试运营');assert.equal(page.updatedAt,'2026-12-03T01:00:00.000Z')
  assert.deepEqual(config.pages.filter(value=>value.id!==page.id),before.pages.filter(value=>value.id!==page.id))
  assert.deepEqual(config.teachers,before.teachers);assert.deepEqual(config.bindings,before.bindings);assert.deepEqual(config.courses,before.courses)
  assert.deepEqual(readStored(writeStored({config,revision:5})),{config,revision:5})
 }
})

test('legacy unassociated subjects remain unchanged on read and do not block another valid subject save',()=>{
 const config=makeSeed(),english=config.pages.find(page=>page.id==='english')!
 english.updatedAt='2026-12-01T02:00:00.000Z';english.updatedBy='历史账号'
 const before=clone(config),stored=readStored(JSON.stringify({config,revision:8}))
 assert.deepEqual(stored,{config:before,revision:8});assert.deepEqual(config,before)
 assert.deepEqual(readStored(writeStored(stored)),stored)
 const englishDraft={name:'待修改英语',modules:clone(configModules(english))}
 assert.throws(()=>saveSubjectConfig(stored.config,'english',englishDraft,'测试'),/请选择关联课程/)
 assert.deepEqual(stored,{config:before,revision:8})
 const math=stored.config.pages.find(page=>page.id==='math')!,draft={name:'数学必填课程',modules:clone(configModules(math))}
 saveSubjectConfig(stored.config,'math',draft,'测试')
 assert.deepEqual(stored.config.pages.filter(page=>page.id!=='math'),before.pages.filter(page=>page.id!=='math'))
 assert.equal(stored.config.pages.find(page=>page.id==='english')!.updatedBy,'历史账号')
})

test('home trial course association remains optional after subject courses become mandatory',()=>{
 const config=makeSeed(),trials=config.pages[0]!.modules.find(module=>module.kind==='trials')!,before=clone(config)
 const draft=clone(trials);draft.items[0]!.courseId=''
 saveHomeModule(config,draft,'试听测试')
 const restored=readStored(writeStored({config,revision:2})).config
 assert.equal(restored.pages[0]!.modules.find(module=>module.id===trials.id)!.items[0]!.courseId,'')
 assert.deepEqual(restored.pages.slice(1),before.pages.slice(1))
})

test('legacy jump choices migrate to addresses once without guessing subject routes or altering other data',()=>{
 const config=makeSeed(),home=config.pages.find(page=>page.id==='home')!,module=home.modules.find(module=>module.kind==='subjects')!
 const destinations=[
  {linkType:'subject',target:'math',expected:'math'},
  {linkType:'course',target:'ai-math',expected:config.courses.find(course=>course.id==='ai-math')!.target},
  {linkType:'none',target:'/unused-old-path',expected:''},
  {linkType:'url',target:'https://example.com/configured',expected:'https://example.com/configured'},
  {linkType:'miniapp',target:'wx-example:pages/home/index',expected:'wx-example:pages/home/index'}
 ]
 destinations.forEach((value,index)=>Object.assign(module.items[index]!,{linkType:value.linkType,target:value.target}))
 const tabs=home.modules.find(module=>module.kind==='teacherTabs')!
 tabs.items.forEach(item=>Object.assign(item,{linkType:'none'}))
 module.updatedAt='2026-11-29T00:00:00.000Z';module.updatedBy='历史账号'
 const before=clone(config),migrated=readStored(JSON.stringify({config,revision:9}))
 const saved=migrated.config.pages.find(page=>page.id==='home')!.modules.find(value=>value.id===module.id)!
 destinations.forEach((value,index)=>{
  assert.equal(saved.items[index]!.target,value.expected)
  assert.ok(!('linkType' in saved.items[index]!))
  assert.equal(saved.items[index]!.id,module.items[index]!.id)
 })
 assert.equal(saved.updatedAt,module.updatedAt);assert.equal(saved.updatedBy,module.updatedBy);assert.equal(migrated.revision,9)
 assert.deepEqual(migrated.config.pages[0]!.modules.find(value=>value.kind==='teacherTabs')!.items.map(item=>item.target),tabs.items.map(item=>item.target))
 assert.deepEqual(migrated.config.courses,before.courses);assert.deepEqual(migrated.config.bindings,before.bindings)
 assert.deepEqual(migrated.config.pages.filter(page=>page.id!=='home'),before.pages.filter(page=>page.id!=='home'))
 assert.deepEqual(readStored(writeStored(migrated)),migrated);assert.deepEqual(config,before)
})

test('home addresses save independently of course association and can be cleared without a type selector',()=>{
 const config=makeSeed(),home=config.pages.find(page=>page.id==='home')!,module=home.modules.find(module=>module.kind==='trials')!,draft=clone(module)
 const courseId=draft.items[0]!.courseId,second=clone(draft.items[1]!)
 draft.items[0]!.target='  /pages/custom/index?from=home  '
 saveHomeModule(config,draft,'测试运营')
 let saved=home.modules.find(value=>value.id===module.id)!
 assert.equal(saved.items[0]!.target,'/pages/custom/index?from=home');assert.equal(saved.items[0]!.courseId,courseId)
 assert.deepEqual(saved.items[1],second);assert.ok(saved.items.every(item=>!('linkType' in item)))
 const clear=clone(saved);clear.items[0]!.target='   '
 saveHomeModule(config,clear,'测试运营')
 saved=readStored(writeStored({config,revision:2})).config.pages[0]!.modules.find(value=>value.id===module.id)!
 assert.equal(saved.items[0]!.target,'');assert.equal(saved.items[0]!.courseId,courseId)
})

test('center save isolates unrelated broken relations and rejects missing or duplicate edits atomically',()=>{
 const config=makeSeed(),center=clone(config.centers[0]!)
 config.bindings.push({id:'unrelated-broken',centerId:'lianhu',teacherId:'missing',recommended:false,sort:10})
 const before=clone(config)
 center.hours='';center.name='  小寨学习中心  '
 saveCenter(config,center,center.id)
 assert.equal(config.centers[0]!.name,'小寨学习中心');assert.equal(config.centers[0]!.hours,'')
 assert.deepEqual(config.bindings,before.bindings);assert.deepEqual(config.teachers,before.teachers)
 assert.deepEqual(config.centers.slice(1),before.centers.slice(1))
 const valid=clone(config)
 for(const value of [{...center,name:'莲湖学习中心'},{...center,manager:'   '},{...center,sort:-1}]){
  assert.throws(()=>saveCenter(config,value,center.id));assert.deepEqual(config,valid)
 }
 assert.throws(()=>saveCenter(config,{...center,id:'missing'},'missing'),/已不存在/)
 assert.deepEqual(config,valid)
})

test('completing missing map region preserves its point while changing known region clears it',()=>{
 const point={address:'测试选点',lat:34.25,lng:108.95,province:'陕西省',city:'西安市',district:''}
 const draft:Record<string,string|number|boolean|string[]>={...point}
 applyRegionSelection(draft,['陕西省','西安市','雁塔区'],true)
 assert.equal(draft.address,point.address);assert.equal(draft.lat,point.lat);assert.equal(draft.lng,point.lng)
 applyRegionSelection(draft,['陕西省','西安市','莲湖区'])
 assert.equal(draft.address,'');assert.equal(draft.lat,0);assert.equal(draft.lng,0)
 const conflict:Record<string,string|number|boolean|string[]>={...point}
 applyRegionSelection(conflict,['广东省','广州市','天河区'],true)
 assert.equal(conflict.address,'');assert.equal(conflict.lat,0)
})

test('batch teacher association checks every candidate before adding any relationship',()=>{
 const config=makeSeed(),before=clone(config)
 let id=0
 const createId=()=>`audit-binding-${++id}`
 assert.match(candidateReason(config,'xiaozhai','yuan'),/已关联/)
 assert.match(candidateReason(config,'preparing','pending-teacher'),/实名认证/)
 assert.match(candidateReason(config,'preparing','missing'),/已不存在/)
 assert.throws(()=>addTeacherBindings(config,'preparing',['yuan','pending-teacher'],createId),/实名认证/)
 assert.deepEqual(config,before)
 addTeacherBindings(config,'preparing',['yuan','situ','yuan'],createId)
 const added=config.bindings.filter(binding=>binding.centerId==='preparing')
 assert.deepEqual(added.map(binding=>[binding.teacherId,binding.sort,binding.recommended]),[['yuan',10,false],['situ',20,false]])
 assert.deepEqual(config.bindings.filter(binding=>binding.centerId!=='preparing'),before.bindings)
 assert.deepEqual(config.teachers,before.teachers)
 assert.throws(()=>addTeacherBindings(config,'preparing',['yuan'],createId),/已关联/)
 const noScope=makeSeed();noScope.teachers.find(teacher=>teacher.id==='yuan')!.subjects=[]
 assert.match(candidateReason(noScope,'preparing','yuan'),/授课范围/)
})

test('persistence keeps memory and storage identical and leaves both unchanged on failed transactions',()=>{
 const current={config:makeSeed(),revision:7},before=clone(current)
 let raw=writeStored(current)
 const original=raw
 assert.throws(()=>persistChange(current,config=>{config.centers[0]!.name='不得生效';throw Error('资格变化')},value=>raw=value),/资格变化/)
 assert.equal(raw,original);assert.deepEqual(current,before)
 assert.throws(()=>persistChange(current,config=>{config.centers[0]!.name='不得生效'},()=>{throw Error('存储已满')}),/存储已满/)
 assert.equal(raw,original);assert.deepEqual(current,before)
 const saved=persistChange(current,config=>{config.centers[0]!.hours='';Object.assign(config.bindings[0]!,{subjects:['legacy']})},value=>raw=value)
 assert.equal(saved.revision,8);assert.deepEqual(saved,readStored(raw));assert.deepEqual(current,before)
 assert.ok(!('subjects' in saved.config.bindings[0]!))
})
