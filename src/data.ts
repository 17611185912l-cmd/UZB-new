import teacherSeed from './teacher-seed.json' with { type: 'json' }
import { grades, subjects, types, normalizeConfig, learningAssessmentItem } from './model.ts'
import type {ConfigState,ContentItem,ModuleKind,ModuleOptions,PageKey,PageModule,Teacher,Binding,Center} from './types'
export const uid=(prefix='item')=>`${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`
export const newCenter=():Center=>({id:uid('center'),name:'',province:'陕西省',city:'西安市',district:'',address:'',landmark:'',lat:0,lng:0,phone:'',manager:'',hours:'',description:'',sort:50,subjects:subjects.map(subject=>subject.value)})
const options=():ModuleOptions=>({title:'',subtitle:'',actionText:'',target:'',showAll:true,sticky:true,followHome:true,sortBy:'manual',limit:20,courseId:'',background:'#ffffff',textColor:'#333333',showAvatar:true,showExperience:true,showSchool:true,showType:true,showSubjects:true,showBio:true,emptyTitle:'暂无符合条件的教员',emptyText:'试试调整学习中心、教师类型或年级'})
const item=(name:string,extra:Partial<ContentItem>={}):ContentItem=>({id:uid(),name,subtitle:'',image:'',icon:'Reading',color:'#eef5ff',textColor:'#334155',badge:'',linkType:'none',target:'',courseId:'',sort:10,...extra})
const moduleOf=(kind:ModuleKind,name:string,description:string,sort:number,items:ContentItem[]=[],extra:Partial<ModuleOptions>={}):PageModule=>({id:uid(kind),kind,name,description,sort,options:{...options(),...extra},items:items.map((i,n)=>({...i,sort:(n+1)*10}))})
const homeModules=()=>[
 moduleOf('location','定位与学习中心','顶部定位文案、学习中心标签与选择入口',10,[],{title:'选择学习中心',subtitle:'当前位置',actionText:'手动选择地区'}),
 moduleOf('subjects','金刚位','五个学科的名称、图标、展示与跳转',20,subjects.map((s,i)=>item(s.label,{icon:['Reading','Notebook','ChatDotRound','Experiment','Collection'][i],target:s.value,linkType:s.value==='math'?'subject':'none',color:['#fff3e3','#fff0e8','#e9f2ff','#edf5ff','#e9f8f5'][i]}))),
 moduleOf('features','瓷片区','单词速记软件、高考志愿与学习能力评估入口',30,[item('单词速记软件',{color:'#ffe8d0',textColor:'#8a5a35',icon:'Notebook'}),item('高考志愿',{color:'#e0f1ff',textColor:'#43708f',icon:'School'}),learningAssessmentItem(uid('feature'))]),
 moduleOf('trials','体验试听','两张试听卡片、关联课程与入口文案',40,[item('全科体验试听',{subtitle:'专业教员 · 一对一指导',courseId:'trial-math',color:'#fff3e4',icon:'Reading'}),item('优AI体验课',{subtitle:'智能拓展 · 教练伴学',courseId:'ai-math',color:'#eaf3ff',icon:'Monitor'})],{title:'体验试听'}),
 moduleOf('teacherTabs','教师分类','推荐、骨干、专业、AI单词速记及全部入口',50,[item('推荐',{target:'recommended'}),item('骨干教员',{target:'backbone'}),item('专业教员',{target:'professional'}),item('AI单词速记',{target:'vocabulary'})],{actionText:'全部',showAll:true}),
 moduleOf('teachers','推荐教师列表','按中心绑定关系筛选与排序教师',60,[],{title:'推荐教员',sortBy:'manual',limit:10}),
 moduleOf('follow','公众号关注栏','关注提示、按钮文案、二维码与链接',70,[item('关注优坐标公众号',{subtitle:'获取更多学习资讯',icon:'ChatDotRound'})],{title:'关注优坐标公众号',actionText:'立即关注',background:'#f4f7ff'}),
 moduleOf('navigation','底部导航','首页、上课、消息、我的的图标与目标',80,['首页','上课','消息','我的'].map((n,i)=>item(n,{icon:['House','Calendar','ChatDotRound','User'][i],target:['/pages/home/index','/pages/course/index','/pages/message/index','/pages/my/index'][i],linkType:'page'})))
]
export function makeSeed():ConfigState {
 const teachers=JSON.parse(JSON.stringify(teacherSeed.teachers)) as Teacher[]
 teachers.push({id:'pending-teacher',name:'许教员（待认证）',type:'professional',avatar:'/assets/subject-portrait-2.svg',school:'陕西师范大学',experience:4,subjects:['math'],grades:['j1','j2','j3'],bio:'初中数学基础讲解与错题复盘。',verified:false,})
 teachers.push({id:'disabled-teacher',name:'赵教员',type:'backbone',avatar:'/assets/subject-portrait-1.svg',school:'西北大学',experience:8,subjects:['math'],grades:['s1','s2','s3'],bio:'高中数学综合训练。',verified:true,})
 return normalizeConfig({schema:2,centers:[
  {id:'xiaozhai',name:'小寨学习中心',province:'陕西省',city:'西安市',district:'雁塔区',address:'小寨商圈教学点（演示地址）',landmark:'玺岸广场',lat:34.224,lng:108.947,phone:'029-88880001',hours:'周一至周日 09:00–21:00',manager:'陈老师',subjects:subjects.map(s=>s.value),sort:10,description:'提供小学、初中、高中教学服务。'},
  {id:'lianhu',name:'莲湖学习中心',province:'陕西省',city:'西安市',district:'莲湖区',address:'莲湖教学点（演示地址）',landmark:'莲湖商圈',lat:34.280,lng:108.900,phone:'029-88880002',hours:'周一至周日 09:00–21:00',manager:'李老师',subjects:subjects.map(s=>s.value),sort:20,description:'专业教师线下伴学与学科辅导。'},
  {id:'gaoxin',name:'高新学习中心',province:'陕西省',city:'西安市',district:'高新区',address:'高新教学点（演示地址）',landmark:'高新商圈',lat:34.210,lng:108.860,phone:'029-88880003',hours:'周一至周日 09:00–21:00',manager:'王老师',subjects:subjects.map(s=>s.value),sort:30,description:'学科拓展与个性化学习支持。'},
  {id:'preparing',name:'曲江学习中心',province:'陕西省',city:'西安市',district:'曲江新区',address:'曲江教学点（筹备演示）',landmark:'曲江',lat:34.19,lng:108.97,phone:'029-88880004',hours:'暂未营业',manager:'待定',subjects:['math'],sort:40,description:'曲江学习中心演示资料。'}
 ],teachers,bindings:JSON.parse(JSON.stringify(teacherSeed.bindings)) as Binding[],courses:[
 {id:'ai-math',type:'formal',name:'优AI数学拓展【专业教练伴学直播课】',subject:'math',subtitle:'数学思维拓展与个性化练习',image:'',price:39.9,originalPrice:99,unit:'课时',minutes:60,mode:'1V1',grades:grades.map(g=>g.value),centerIds:['xiaozhai','lianhu','gaoxin'],tags:['小初高','60分钟','1V1'],actionText:'立即报名',target:'/pages/course/ai-math'},
 {id:'trial-math',type:'trial',name:'全科体验试听',subject:'math',subtitle:'一对一体验，了解学习情况',image:'',price:1,originalPrice:99,unit:'次',minutes:60,mode:'1V1',grades:grades.map(g=>g.value),centerIds:['xiaozhai','lianhu','gaoxin'],tags:['体验试听','专业教员'],actionText:'预约试听',target:'/pages/trial/index'},
 {id:'ai-chinese',type:'trial',name:'优AI语文素养体验课',subject:'chinese',subtitle:'阅读表达与思维拓展',image:'',price:39.9,originalPrice:99,unit:'课时',minutes:60,mode:'1V1',grades:grades.slice(0,9).map(g=>g.value),centerIds:['xiaozhai','lianhu'],tags:['小初','60分钟'],actionText:'立即报名',target:'/pages/course/ai-chinese'}
 ],pages:[{id:'home',name:'首页',background:'#ffffff',primaryColor:'#2672eb',modules:homeModules()},...subjects.map(s=>({id:s.value as PageKey,name:s.label,background:'#ffffff',primaryColor:'#2672eb',modules:[
 moduleOf('course','顶部课程卡片','体验课标签、关联课程、价格、按钮与底色',10,[],{title:`${s.label}体验课`,courseId:s.value==='chinese'?'ai-chinese':s.value==='math'?'ai-math':'',background:'#fff5f2',actionText:'立即报名'}),
 moduleOf('benefits','服务保障','四项文字保障，与课程卡片共用底色',20,['教员实名认证','课程支持试听','学习效果跟踪','售后全程跟进'].map(n=>item(n)),{background:'#fff5f2'}),
 moduleOf('filters','教师筛选','学习中心、教师类型、年级与默认策略',30,[item('学习中心',{target:'center'}),item('教师类型',{target:'type'}),item('年级',{target:'grade'})],{followHome:true,sticky:true}),
 moduleOf('teachers','学科教师列表','绑定教师、卡片字段、排序、空结果文案',40,[],{title:`${s.label}教员`,limit:20})
 ]}))],materials:[1,2,3].map(n=>({id:`portrait-${n}`,name:`教师头像 ${n}`,url:`/assets/subject-portrait-${n}.svg`,category:'教师头像',description:'复用现有原型本地素材'})),dictionaries:[...subjects.map((s,i)=>({id:s.value,name:s.label,group:'subject' as const,sort:i*10})),...grades.map((g,i)=>({id:g.value,name:g.label,group:'grade' as const,sort:i*10})),...types.map((t,i)=>({id:t.value,name:t.label,group:'teacherType' as const,sort:i*10}))],location:{radius:50,fallback:'nearby',sort:'distance',precise:true,promptCityChange:true,allowManual:true,allowPositionOnly:true,title:'选择学习中心',emptyText:'当前城市暂无学习中心，您可以查看邻近城市的学习中心。',defaultCenterId:'xiaozhai'}})
}
