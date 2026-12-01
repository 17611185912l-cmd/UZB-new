<script setup lang="ts">
import type {Course} from '../types'
import {courseGradeLabel,courseSubjectLabel,courseTypeLabel} from '../course-display'
const money=(course:Course)=>`¥${course.price.toFixed(2)}`
</script>
<template>
 <el-table-column label="课程" min-width="260"><template #default="{row}"><b>{{row.name}}</b><small v-if="row.subtitle" class="cell-sub">{{row.subtitle}}</small></template></el-table-column>
 <el-table-column label="分类 / 科目" min-width="145"><template #default="{row}">{{row.category||'未配置'}} / {{courseSubjectLabel(row)}}</template></el-table-column>
 <el-table-column label="年级" min-width="150" show-overflow-tooltip><template #default="{row}">{{courseGradeLabel(row)}}</template></el-table-column>
 <el-table-column label="类型" width="90"><template #default="{row}"><el-tag v-if="row.type">{{courseTypeLabel(row)}}</el-tag><span v-else>未配置</span></template></el-table-column>
 <el-table-column label="时长" width="95"><template #default="{row}">{{row.minutes}} 分钟</template></el-table-column>
 <el-table-column label="价格" width="100"><template #default="{row}">{{money(row)}}</template></el-table-column>
</template>
