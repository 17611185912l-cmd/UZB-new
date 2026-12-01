import type {Course} from './types'
import {grades,labelOf,subjects,teacherSubjects} from './model'

export const courseTypes=[{value:'trial',label:'体验课'},{value:'formal',label:'正式课'}]
export const courseSubjectOptions=[...teacherSubjects].reverse()
const legacyCourseSubjects:Record<string,string>={math:'3037',chinese:'3036',english:'3038'}
export const courseSubjectValue=(value:string)=>legacyCourseSubjects[value]??value
export function courseSubjectLabel(course:Course):string {
 return labelOf(course.subject,[...subjects,...teacherSubjects])||'未配置'
}
export function courseGradeLabel(course:Course):string {
 return course.grades.map(value=>labelOf(value,grades)).join('、')||'未配置'
}
export function courseTypeLabel(course:Course):string {
 return course.type?labelOf(course.type,courseTypes):'未配置'
}
