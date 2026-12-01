export type PageKey = 'home' | 'math' | 'chinese' | 'english' | 'science' | 'humanities'
export type TeacherType = 'backbone' | 'professional'
export interface Center {id:string;name:string;province:string;city:string;district:string;address:string;landmark:string;lat:number;lng:number;phone:string;hours:string;manager:string;subjects:string[];sort:number;description:string}
export interface Teacher {id:string;name:string;type:TeacherType;avatar:string;school:string;experience:number;subjects:string[];grades:string[];bio:string;verified:boolean}
export interface Binding {id:string;centerId:string;teacherId:string;recommended:boolean;sort:number}
export interface Course {id:string;name:string;subject:string;subtitle:string;image:string;price:number;originalPrice:number;unit:string;minutes:number;mode:string;grades:string[];centerIds:string[];tags:string[];actionText:string;target:string;category?:string;type?:'trial'|'formal'}
export type LinkType = 'none'|'subject'|'course'|'page'|'url'|'miniapp'
export interface ContentItem {id:string;name:string;subtitle?:string;image:string;icon:string;color:string;textColor:string;badge:string;linkType:LinkType;target:string;courseId:string;sort:number}
// Historical fields remain in the storage envelope; current forms edit only their visible fields.
export interface ModuleOptions {title:string;subtitle:string;actionText:string;target:string;showAll:boolean;sticky:boolean;followHome:boolean;sortBy:string;limit:number;courseId:string;teacherSubjects?:string[];teacherSubject?:string;background:string;textColor:string;showAvatar:boolean;showExperience:boolean;showSchool:boolean;showType:boolean;showSubjects:boolean;showBio:boolean;emptyTitle:string;emptyText:string}
export type ModuleKind='location'|'subjects'|'features'|'trials'|'teacherTabs'|'teachers'|'follow'|'navigation'|'course'|'benefits'|'filters'
export interface PageModule {id:string;kind:ModuleKind;name:string;description:string;sort:number;options:ModuleOptions;items:ContentItem[];updatedAt?:string;updatedBy?:string}
export interface PageConfig {id:PageKey;name:string;modules:PageModule[];background:string;primaryColor:string;updatedAt?:string;updatedBy?:string}
export interface Material {id:string;name:string;url:string;category:string;description:string}
export interface DictionaryItem {id:string;name:string;group:'subject'|'grade'|'teacherType';sort:number}
export interface LocationPolicy {radius:number;fallback:'nearby'|'location';sort:'distance'|'manual';precise:boolean;promptCityChange:boolean;allowManual:boolean;allowPositionOnly:boolean;title:string;emptyText:string;defaultCenterId:string}
export interface ConfigState {schema:2;centers:Center[];teachers:Teacher[];bindings:Binding[];courses:Course[];pages:PageConfig[];materials:Material[];dictionaries:DictionaryItem[];location:LocationPolicy}
export interface Stored {config:ConfigState;revision:number}
