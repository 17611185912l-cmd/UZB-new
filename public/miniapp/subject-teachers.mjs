import { CAMPUSES } from './campus-model.mjs?v=district-location';

// All additions below are fictional prototype records. Source card visuals
// are retained with mathematics-only tags; the existing portraits are reused.
const primary = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
const junior = ['j1', 'j2', 'j3'];
const senior = ['s1', 's2', 's3'];

export const FILTERS = [
  { key: 'center', label: '学习中心', all: '全部学习中心', options: CAMPUSES.map(c => ({ value: c.id, label: c.name, shortLabel: c.name.replace(/学习中心$/, '') })) },
  { key: 'grade', label: '年级', all: '全部年级', options: [
    ...['一年级', '二年级', '三年级', '四年级', '五年级', '六年级'].map((label, i) => ({ value: primary[i], label })),
    ...['初一', '初二', '初三'].map((label, i) => ({ value: junior[i], label })),
    ...['高一', '高二', '高三'].map((label, i) => ({ value: senior[i], label })),
  ] },
  { key: 'type', label: '教师类型', all: '全部教师类型', options: [
    { value: 'backbone', label: '明星教员' }, { value: 'professional', label: '骨干教员' },
  ] },
];

const sourceTeachers = [
  { id: 'yuan', name: '袁教员', experience: 8, type: 'backbone', centers: ['xiaozhai'], grades: [...primary, ...junior],
    subjects: ['小学数学', '初中数学'],
    image: 'subject-teacher-1.svg', description: '袁教员，明星教员，8年经验，咸阳师范学院，小学数学、初中数学。' },
  { id: 'situ', name: '司徒教员', experience: 10, type: 'professional', centers: ['gaoxin'], grades: senior,
    subjects: ['高中数学'],
    image: 'subject-teacher-2.svg', description: '司徒教员，骨干教员，10年经验，西安文理学院，高中数学。' },
  { id: 'wang-lianhu', name: '王教员', experience: 3, type: 'professional', centers: ['lianhu'], grades: junior,
    subjects: ['初中数学'],
    image: 'subject-teacher-3.svg', description: '王教员，骨干教员，3年经验，宝鸡文理学院，初中数学。' },
  { id: 'wang-xiaozhai', name: '王教员', experience: 3, type: 'professional', centers: ['xiaozhai'], grades: junior,
    subjects: ['初中数学'],
    image: 'subject-teacher-4.svg', description: '王教员，骨干教员，3年经验，宝鸡文理学院，初中数学。' },
];

const stages = [
  { id: 'primary', grades: primary, subjects: ['小学数学'],
    summaries: [
      '从数感与计算基础入手，结合生活情境讲解，培养读题和独立思考的习惯。',
      '重视图形理解与应用题分析，用分步练习帮助学生梳理解题方法。',
      '围绕易错点开展针对性练习，兼顾学习兴趣、计算准确率与表达能力。',
    ] },
  { id: 'junior', grades: junior, subjects: ['初中数学'],
    summaries: [
      '梳理代数与几何知识，重视解题过程和错题复盘，帮助建立完整知识框架。',
      '从基础概念到综合应用分层练习，着重培养逻辑推理与规范书写。',
      '结合章节重点开展专项训练，用典型例题讲清思路与常见易错点。',
    ] },
  { id: 'senior', grades: senior, subjects: ['高中数学'],
    summaries: [
      '围绕函数、数列与解析几何梳理方法，重视基础巩固与综合题思路分析。',
      '按知识模块开展分层训练，结合错题分析帮助学生建立复习计划。',
      '注重数学思想和解题策略，以典型问题串联知识，提升审题与推理能力。',
    ] },
];
const surnames = [
  '陈', '李', '张', '刘', '赵', '周', '吴', '徐', '孙', '朱', '胡', '郭', '何', '高', '林', '罗', '郑', '梁',
  '谢', '宋', '唐', '许', '韩', '冯', '邓', '曹', '彭', '曾', '萧', '田', '董', '潘', '于', '蒋', '蔡', '余',
  '杜', '叶', '程', '苏', '魏', '吕', '丁', '任', '沈', '姚', '卢', '姜', '崔', '钟', '谭', '陆', '汪', '范',
];
const schools = ['渭南师范学院', '商洛学院', '西安文理学院', '咸阳师范学院', '宝鸡文理学院', '安康学院'];
const types = FILTERS.find(filter => filter.key === 'type').options;

// Three distinct teachers per center, stage and type; each stage covers its
// stated grades, so every center + type + grade combination has >= 3 results.
const demoTeachers = CAMPUSES.flatMap((center, centerIndex) => stages.flatMap((stage, stageIndex) =>
  types.flatMap((type, typeIndex) => Array.from({ length: 3 }, (_, profileIndex) => {
    const index = centerIndex * 18 + stageIndex * 6 + typeIndex * 3 + profileIndex;
    const name = `${surnames[index]}教员`;
    const experience = (type.value === 'backbone' ? 7 : 3) + (index % 6);
    const school = schools[(index + stageIndex) % schools.length];
    return {
      id: `demo-${center.id}-${stage.id}-${type.value}-${profileIndex + 1}`,
      demo: true, name, type: type.value, typeLabel: type.label,
      centers: [center.id], grades: [...stage.grades], school, experience,
      subjects: [...stage.subjects], summary: stage.summaries[profileIndex],
      portrait: `subject-portrait-${profileIndex + 1}.svg`,
      description: `${name}，${type.label}，${experience}年经验，${school}，${center.name}，${stage.subjects.join('、')}。虚构演示资料。`,
    };
  }))));

export const TEACHERS = [...sourceTeachers, ...demoTeachers];

export function filterTeachers({ center = '', grade = '', type = '' } = {}) {
  return TEACHERS.filter(teacher => (!center || teacher.centers.includes(center))
    && (!grade || teacher.grades.includes(grade)) && (!type || teacher.type === type));
}
