import test from 'node:test'
import assert from 'node:assert/strict'
import {makeSeed,newCenter} from '../src/data.ts'
import {bindingIssue,eligibility,visibleTeachers,validateState,clone,configModules,savePageModule,saveSubjectModules,teacherSubjectsOf,teacherSubjects,centerDeleteReason,deleteCenters} from '../src/model.ts'
import {readStored,writeStored} from '../src/persistence.ts'
import {applyMapLocation,placeLocation,validMapPoint,reverseMapPoint} from '../src/map-location.ts'
import {applyRegionSelection,regionOptions,regionOptionsWithCurrent,regionPath} from '../src/regions.ts'

test('seed isolates records and covers the full home and subject modules',()=>{
 const a=makeSeed(),b=makeSeed();assert.equal(a.teachers.length,60);assert.equal(b.teachers.length,60)
 a.teachers[0]!.name='changed';assert.notEqual(b.teachers[0]!.name,'changed')
 assert.equal(a.pages.length,6);assert.equal(a.pages[0]!.modules.length,8)
 assert.ok(a.pages.slice(1).every(p=>p.modules.length===4));assert.deepEqual(validateState(b),[])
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
test('center binding changes only the selected center and deduplicates all-center teacher list',()=>{
 const d=makeSeed(),source=d.bindings.find(b=>b.centerId==='lianhu')!,added={...clone(source),id:'multi-center',centerId:'xiaozhai'}
 const before=visibleTeachers(d,'xiaozhai','math').length,all=visibleTeachers(d,'','math').length
 assert.equal(bindingIssue(d,added),'');d.bindings.push(added)
 assert.equal(visibleTeachers(d,'xiaozhai','math').length,before+1);assert.equal(visibleTeachers(d,'','math').length,all)
 d.bindings=d.bindings.filter(b=>b.id!==added.id);assert.ok(visibleTeachers(d,'lianhu','math').some(t=>t.id===source.teacherId))
})
test('center deletion only blocks teacher associations and rejects a whole batch before changing data',()=>{
 const config=makeSeed(),before=clone(config)
 assert.equal(centerDeleteReason(config,'preparing'),'')
 assert.equal(centerDeleteReason(config,'xiaozhai'),'该中心已关联教师，请先解除关联后再删除。')
 assert.throws(()=>deleteCenters(config,['preparing','xiaozhai']),/该中心已关联教师/)
 assert.deepEqual(config,before)
 // Simulate an association added after a confirmation dialog was opened.
 config.bindings.push({...clone(config.bindings[0]!),id:'late-center-binding',centerId:'preparing'})
 const afterBinding=clone(config)
 assert.throws(()=>deleteCenters(config,['preparing']),/该中心已关联教师/)
 assert.deepEqual(config,afterBinding)
 assert.throws(()=>deleteCenters(config,['missing-center']),/已不存在/)
 assert.deepEqual(config,afterBinding)
})
test('deleting an unbound center ignores old course/default references and removes only those stale references',()=>{
 const config=makeSeed(),centerId=config.location.defaultCenterId
 config.bindings=config.bindings.filter(binding=>binding.centerId!==centerId)
 assert.ok(config.courses.some(course=>course.centerIds.includes(centerId)))
 const before=clone(config)
 assert.equal(centerDeleteReason(config,centerId),'')
 deleteCenters(config,[centerId,'preparing'])
 assert.deepEqual(config.centers,before.centers.filter(center=>![centerId,'preparing'].includes(center.id)))
 assert.equal(config.location.defaultCenterId,'')
 assert.deepEqual(config.location,{...before.location,defaultCenterId:''})
 assert.deepEqual(config.courses,before.courses.map(course=>({...course,centerIds:course.centerIds.filter(id=>id!==centerId)})))
 assert.deepEqual(config.teachers,before.teachers);assert.deepEqual(config.bindings,before.bindings)
 assert.deepEqual(config.pages,before.pages);assert.deepEqual(config.materials,before.materials);assert.deepEqual(config.dictionaries,before.dictionaries)
 const saved=readStored(writeStored({config,revision:4}))
 assert.deepEqual(saved.config,config);assert.deepEqual(validateState(saved.config),[])
})
test('invalid and duplicate relations are rejected; real-name verification remains required',()=>{
 const d=makeSeed(),b=d.bindings[0]!
 assert.match(bindingIssue(d,{...b,id:'duplicate'}),/已绑定/)
 const teacher=d.teachers.find(t=>t.id===b.teacherId)!
 const originalSubjects=[...teacher.subjects]
 teacher.subjects=[];assert.match(bindingIssue(d,b),/老师资料/)
 teacher.subjects=originalSubjects
 teacher.verified=false;assert.match(eligibility(d,b),/实名/);assert.ok(!visibleTeachers(d,'xiaozhai','math').some(t=>t.id===teacher.id))
 teacher.verified=true;assert.equal(eligibility(d,b),'');assert.ok(visibleTeachers(d,b.centerId,'math').some(t=>t.id===teacher.id))
})
test('subject and grade filters use teacher profiles while recommendation stays on each center relation',()=>{
 const d=makeSeed();const b=d.bindings.find(b=>b.teacherId==='yuan')!;d.teachers.find(t=>t.id===b.teacherId)!.grades=['j1'];b.recommended=false
 assert.ok(!visibleTeachers(d,b.centerId,'math','','p1').some(t=>t.id==='yuan'))
 assert.ok(visibleTeachers(d,b.centerId,'math','backbone','j1').some(t=>t.id==='yuan'))
 assert.ok(!visibleTeachers(d,b.centerId,'math','','j1',true).some(t=>t.id==='yuan'))
 assert.deepEqual(visibleTeachers(d,b.centerId,'english'),[])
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
 assert.deepEqual(visibleTeachers(restored.config,'xiaozhai','math').map(t=>t.id),visibleTeachers(expected,'xiaozhai','math').map(t=>t.id))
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
 for(const centerId of [source.centerId,added.centerId]){
  assert.ok(visibleTeachers(config,centerId,'3038','','s2').some(t=>t.id===teacher.id))
  assert.ok(!visibleTeachers(config,centerId,'math').some(t=>t.id===teacher.id))
  assert.ok(!visibleTeachers(config,centerId,'english','','p1').some(t=>t.id===teacher.id))
 }
 assert.ok(visibleTeachers(config,source.centerId,'english','','s2',true).some(t=>t.id===teacher.id))
 assert.ok(!visibleTeachers(config,added.centerId,'english','','s2',true).some(t=>t.id===teacher.id))
 assert.deepEqual(config.bindings,beforeRelations)
 const restored=readStored(writeStored({config,revision:8})).config
 assert.deepEqual(restored.teachers,config.teachers);assert.deepEqual(restored.bindings,beforeRelations)
 restored.bindings=restored.bindings.filter(b=>b.id!==added.id)
 assert.ok(visibleTeachers(restored,source.centerId,'english','','s2').some(t=>t.id===teacher.id))
 assert.deepEqual(restored.teachers,config.teachers)
 assert.deepEqual(restored.bindings,beforeRelations.filter(b=>b.id!==added.id))
})
test('broken subject links are detected',()=>{
 const d=makeSeed(),m=d.pages[0]!.modules[1]!
 m.items[0]!.target='missing-subject';assert.ok(validateState(d).some(i=>i.includes('目标学科页不存在')))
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
 assert.deepEqual(validateState(restored.config),[])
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
 assert.ok(visibleTeachers(migrated.config,b.centerId,'math').some(t=>t.id===b.teacherId))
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
 assert.equal(features.items[2]!.linkType,'url')
 assert.equal(features.items[2]!.target,'https://example.com/learning-assessment')
 const before=clone(config),edited=clone(features)
 edited.items[2]!.target='https://example.com/custom-assessment'
 edited.items.reverse();edited.items.forEach((item,index)=>item.sort=(index+1)*10)
 edited.items[0]!.subtitle='stale field must not return'
 assert.deepEqual(config,before)
 savePageModule(config,'home',edited,'测试运营','2026-11-30T08:00:00.000Z')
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
 features.items[0]!.linkType='url';features.items[0]!.target='https://example.com/custom-volunteer';features.items[0]!.sort=90
 features.items[0]!.subtitle='已移除的副标题';features.items[1]!.subtitle='另一个旧副标题'
 features.updatedAt='2026-11-29T01:02:03.000Z';features.updatedBy='历史账号'
 const before=clone(config),existing=clone(features.items).map(item=>{delete item.subtitle;return item})
 const migrated=readStored(JSON.stringify({config,revision:8})),saved=migrated.config.pages[0]!.modules.find(m=>m.kind==='features')!
 assert.equal(saved.items.length,3);assert.deepEqual(saved.items.slice(0,2),existing)
 assert.equal(saved.items[2]!.name,'学习能力评估');assert.equal(saved.items[2]!.sort,100)
 assert.equal(saved.items[2]!.linkType,'url');assert.equal(saved.items[2]!.target,'https://example.com/learning-assessment')
 assert.equal(new Set(saved.items.map(item=>item.id)).size,3)
 assert.equal(saved.updatedAt,features.updatedAt);assert.equal(saved.updatedBy,features.updatedBy);assert.equal(migrated.revision,8)
 assert.deepEqual(readStored(writeStored(migrated)),migrated)
 assert.deepEqual(config,before)
 assert.deepEqual(migrated.config.pages[0]!.modules.filter(m=>m.kind!=='features'),before.pages[0]!.modules.filter(m=>m.kind!=='features'))
 assert.deepEqual(migrated.config.centers,before.centers);assert.deepEqual(migrated.config.teachers,before.teachers);assert.deepEqual(migrated.config.bindings,before.bindings)
})
test('saving a home module records its editor and time with its images, preserving other modules and reloads',()=>{
 const config=makeSeed(),home=config.pages.find(p=>p.id==='home')!
 assert.ok(home.modules.every(m=>m.updatedAt===undefined&&m.updatedBy===undefined))
 const source=clone(home.modules.find(m=>m.kind==='subjects')!),edited=clone(source)
 const untouched=clone(home.modules.filter(m=>m.id!==edited.id))
 edited.items[0]!.image='data:image/svg+xml;base64,PHN2Zy8+'
 savePageModule(config,'home',edited,'运营管理员','2026-11-29T01:02:03.000Z')
 const saved=home.modules.find(m=>m.id===edited.id)!
 assert.equal(saved.updatedAt,'2026-11-29T01:02:03.000Z');assert.equal(saved.updatedBy,'运营管理员')
 assert.equal(saved.items[0]!.image,edited.items[0]!.image)
 assert.equal(edited.updatedAt,undefined);assert.deepEqual(source.items[0]!.image,'')
 assert.deepEqual(home.modules.filter(m=>m.id!==edited.id),untouched)
 const restored=readStored(writeStored({config,revision:2})).config
 assert.deepEqual(restored.pages.find(p=>p.id==='home')!.modules.find(m=>m.id===edited.id),saved)
 savePageModule(restored,'home',saved,'另一位管理员','2026-11-29T02:03:04.000Z')
 const latest=restored.pages.find(p=>p.id==='home')!.modules.find(m=>m.id===edited.id)!
 assert.equal(latest.updatedAt,'2026-11-29T02:03:04.000Z');assert.equal(latest.updatedBy,'另一位管理员')
 assert.deepEqual(latest.items,saved.items)
 const subject=clone(config.pages.find(p=>p.id==='math')!.modules[0]!)
 savePageModule(config,'math',subject,'运营管理员','2026-11-29T02:03:04.000Z')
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
 for(const input of rejected){assert.throws(()=>saveSubjectModules(config,'math',input,'运营管理员'),/不完整/);assert.deepEqual(config,before)}
 assert.throws(()=>saveSubjectModules(config,'home',draft,'运营管理员'),/不存在/)
 saveSubjectModules(config,'math',draft,'运营管理员','2026-11-29T03:04:05.000Z')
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
 saveSubjectModules(config,'chinese',draft,'运营管理员','2026-11-29T03:04:05.000Z')
 const restored=readStored(writeStored({config,revision:2})).config,saved=restored.pages.find(p=>p.id==='chinese')!
 assert.equal(saved.updatedAt,'2026-11-29T03:04:05.000Z');assert.equal(saved.updatedBy,'运营管理员')
 assert.equal(saved.modules.find(m=>m.kind==='course')!.options.actionText,'立即体验')
 assert.deepEqual(restored.pages.filter(p=>p.id!=='chinese'),before.pages.filter(p=>p.id!=='chinese'))
 const validSaved=clone(restored)
 assert.throws(()=>saveSubjectModules(restored,'chinese',draft.slice(0,1),'其他操作人','2026-11-29T04:05:06.000Z'),/不完整/)
 assert.deepEqual(restored,validSaved)
 saveSubjectModules(restored,'chinese',configModules(saved),'另一位管理员','2026-11-29T05:06:07.000Z')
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
 saveSubjectModules(config,'math',draft,'运营管理员','2026-11-29T06:07:08.000Z')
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
 assert.throws(()=>saveSubjectModules(restored,'math',invalid,'另一位管理员'),/请选择老师学科/)
 assert.deepEqual(restored,valid)
 invalid.find(m=>m.kind==='teachers')!.options.teacherSubjects=['3037']
 invalid.find(m=>m.kind==='course')!.options.courseId='ai-chinese'
 assert.throws(()=>saveSubjectModules(restored,'math',invalid,'另一位管理员'),/不属于当前学科/)
 assert.deepEqual(restored,valid)
})

test('reading old teacher lists removes restrictions without fabricating modification records',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!
 for(const teacherIds of [[],['yuan'],['missing','pending-teacher']]){
  Object.assign(page.modules.find(m=>m.kind==='teachers')!.options,{teacherIds})
  const restored=readStored(JSON.stringify({config,revision:9})),saved=restored.config.pages.find(p=>p.id==='math')!
  assert.deepEqual(teacherSubjectsOf(saved),['3037'])
  assert.ok(!('teacherIds' in saved.modules.find(m=>m.kind==='teachers')!.options))
  assert.equal(saved.updatedAt,undefined);assert.equal(saved.updatedBy,undefined)
  assert.deepEqual(visibleTeachers(restored.config,'',teacherSubjectsOf(saved)).map(t=>t.id),visibleTeachers(config,'','math').map(t=>t.id))
  assert.deepEqual(readStored(writeStored(restored)),restored)
 }
})

test('teacher subject results automatically include new matching teachers and still follow center eligibility',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!
 assert.equal(visibleTeachers(config,'',teacherSubjectsOf(page)).length,58)
 const template=config.teachers.find(t=>t.id==='yuan')!
 config.teachers.push({...clone(template),id:'new-math',name:'新数学老师'})
 config.teachers.find(t=>t.id==='new-math')!.grades=['j1']
 config.bindings.push({id:'new-math-binding',teacherId:'new-math',centerId:'xiaozhai',sort:1000,recommended:false})
 assert.ok(visibleTeachers(config,'xiaozhai',teacherSubjectsOf(page)).some(t=>t.id==='new-math'))
 assert.ok(!visibleTeachers(config,'lianhu',teacherSubjectsOf(page)).some(t=>t.id==='new-math'))
 assert.ok(!visibleTeachers(config,'xiaozhai',teacherSubjectsOf(page),'','p1').some(t=>t.id==='new-math'))
 assert.ok(!visibleTeachers(config,'xiaozhai',teacherSubjectsOf(page),'','j1',true).some(t=>t.id==='new-math'))
 config.teachers.find(t=>t.id==='new-math')!.verified=false
 assert.ok(!visibleTeachers(config,'xiaozhai',teacherSubjectsOf(page)).some(t=>t.id==='new-math'))
 const draft=clone(configModules(page));draft.find(m=>m.kind==='teachers')!.options.teacherSubjects=['3036']
 saveSubjectModules(config,'math',draft,'运营管理员')
 assert.deepEqual(visibleTeachers(config,'',teacherSubjectsOf(page)),[])
 config.teachers.push({...clone(template),id:'new-chinese',name:'新语文老师',subjects:['chinese']})
 config.bindings.push({id:'new-chinese-binding',teacherId:'new-chinese',centerId:'xiaozhai',sort:1000,recommended:false})
 assert.deepEqual(visibleTeachers(config,'xiaozhai',teacherSubjectsOf(page)).map(t=>t.id),['new-chinese'])
 assert.deepEqual(page.modules.find(m=>m.kind==='teachers')!.options.teacherSubjects,['3036'])
})


test('multiple teacher subjects save atomically, deduplicate codes and survive reloads',()=>{
 const config=makeSeed(),page=config.pages.find(p=>p.id==='science')!,before=clone(config)
 const draft=clone(configModules(page)),options=draft.find(m=>m.kind==='teachers')!.options
 options.teacherSubjects=['3039','3040','3039','3041']
 assert.deepEqual(config,before) // The dialog owns a copy; cancellation discards it.
 saveSubjectModules(config,'science',draft,'运营管理员','2026-11-30T06:07:08.000Z')
 const restored=readStored(writeStored({config,revision:7})).config,saved=restored.pages.find(p=>p.id==='science')!
 assert.deepEqual(teacherSubjectsOf(saved),['3039','3040','3041'])
 assert.ok(!('teacherSubject' in saved.modules.find(m=>m.kind==='teachers')!.options))
 assert.equal(saved.updatedAt,'2026-11-30T06:07:08.000Z');assert.equal(saved.updatedBy,'运营管理员')
 assert.deepEqual(restored.pages.filter(p=>p.id!=='science'),before.pages.filter(p=>p.id!=='science'))
 assert.deepEqual(restored.teachers,before.teachers);assert.deepEqual(restored.bindings,before.bindings)
 const valid=clone(restored)
 for(const values of [[],['3039','missing']]){
  const invalid=clone(configModules(saved));invalid.find(m=>m.kind==='teachers')!.options.teacherSubjects=values
  assert.throws(()=>saveSubjectModules(restored,'science',invalid,'其他账号'),/请选择老师学科|无效选项/)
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

test('multi-subject matching is a union and preserves center, eligibility, recommendation and grade rules',()=>{
 const config=makeSeed(),template=config.teachers.find(t=>t.id==='yuan')!
 config.teachers.push({...clone(template),id:'multi',subjects:['3039','3040'],grades:['j1']},
  {...clone(template),id:'chemistry',subjects:['3040'],grades:['j1']},
  {...clone(template),id:'unverified',subjects:['3039'],verified:false})
 config.bindings.push({id:'multi-a',centerId:'xiaozhai',teacherId:'multi',recommended:true,sort:1},
  {id:'multi-b',centerId:'lianhu',teacherId:'multi',recommended:false,sort:2},
  {id:'chemistry-a',centerId:'xiaozhai',teacherId:'chemistry',recommended:false,sort:3},
  {id:'unverified-a',centerId:'xiaozhai',teacherId:'unverified',recommended:true,sort:4})
 const selected=['3039','3040']
 assert.deepEqual(visibleTeachers(config,'',selected).map(t=>t.id),['multi','chemistry'])
 assert.deepEqual(visibleTeachers(config,'xiaozhai',selected,'','j1',true).map(t=>t.id),['multi'])
 assert.deepEqual(visibleTeachers(config,'lianhu',selected).map(t=>t.id),['multi'])
 assert.deepEqual(visibleTeachers(config,'lianhu',selected,'','',true),[])
 assert.deepEqual(visibleTeachers(config,'xiaozhai',selected,'','p1'),[])
 assert.deepEqual(visibleTeachers(config,'xiaozhai',[],template.type),[])
 assert.deepEqual(visibleTeachers(config,'xiaozhai',['3039','3037']).map(t=>t.id),['multi',...visibleTeachers(config,'xiaozhai','3037').map(t=>t.id)])
})

test('teacher subject dictionary uses the supplied codes and all 14 choices can be saved and reloaded',()=>{
 const expected=[['3126','英语单词'],['3063','奥数'],['3047','音乐'],['3046','美术'],['3045','编程'],['3044','政治'],['3043','地理'],['3042','历史'],['3041','生物'],['3040','化学'],['3039','物理'],['3038','英语'],['3037','数学'],['3036','语文']]
 assert.deepEqual(teacherSubjects.map(s=>[s.value,s.label]),expected)
 const config=makeSeed(),page=config.pages.find(p=>p.id==='math')!
 for(const [code] of expected){
  const draft=clone(configModules(page));draft.find(m=>m.kind==='teachers')!.options.teacherSubjects=[code!]
  saveSubjectModules(config,'math',draft,'运营管理员')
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
   const snapshot=clone(restored),draft=clone(configModules(page))
   assert.throws(()=>saveSubjectModules(restored,page.id,draft,'运营管理员'),/请选择老师学科/)
   assert.deepEqual(restored,snapshot)
  }
 }
 assert.deepEqual(restored.teachers,before.teachers);assert.deepEqual(restored.bindings,before.bindings)
 assert.deepEqual(restored.centers,before.centers)
})

test('dictionary filters match exact teacher subjects without merging unrelated subjects',()=>{
 const config=makeSeed()
 assert.deepEqual(visibleTeachers(config,'','3037').map(t=>t.id),visibleTeachers(config,'','math').map(t=>t.id))
 const template=config.teachers.find(t=>t.id==='yuan')!
 for(const code of ['3039','3040','3063']){
  config.teachers.push({...clone(template),id:code,name:code,subjects:[code]})
  config.bindings.push({id:`binding-${code}`,teacherId:code,centerId:'xiaozhai',sort:200,recommended:false})
 }
 assert.deepEqual(visibleTeachers(config,'xiaozhai','3039').map(t=>t.id),['3039'])
 assert.deepEqual(visibleTeachers(config,'xiaozhai','3040').map(t=>t.id),['3040'])
 assert.deepEqual(visibleTeachers(config,'xiaozhai','3063').map(t=>t.id),['3063'])
 assert.ok(!visibleTeachers(config,'xiaozhai','3037').some(t=>['3039','3040','3063'].includes(t.id)))
 assert.deepEqual(visibleTeachers(config,'lianhu','3039'),[])
 config.teachers.find(t=>t.id==='3039')!.verified=false
 assert.deepEqual(visibleTeachers(config,'xiaozhai','3039'),[])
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
