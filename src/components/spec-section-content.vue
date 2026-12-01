<script setup lang="ts">
import type {SpecSection} from '../spec-types'
import {documentationNotice} from '../prototype-spec'
withDefaults(defineProps<{section:SpecSection;detail?:string;showNotice?:boolean}>(),{showNotice:true})
</script>
<template>
 <article class="spec-content" data-prototype-documentation="true" data-exclude-from-product="true">
  <p v-if="showNotice" class="documentation-notice" role="note">{{documentationNotice}}</p>
  <p v-if="detail" class="spec-current">当前对象：{{detail}}</p>
  <p>{{section.summary}}</p><p class="spec-entry">入口：{{section.entry}}</p>
  <p class="spec-refs">关联需求：{{section.requirements.join('、')}}</p>
  <template v-if="section.fields.length"><h3>字段与校验</h3><div class="spec-table-wrap"><table class="spec-table"><thead><tr><th>字段 / 数据键</th><th>控件 / 必填</th><th>规则</th></tr></thead><tbody><tr v-for="field in section.fields" :key="field.key+field.name"><td>{{field.name}}<small>{{field.key}}</small></td><td>{{field.control}}<small>必填：{{field.required}}</small></td><td>{{field.rule}}</td></tr></tbody></table></div></template>
  <h3>规则与状态</h3><ul><li v-for="rule in section.rules" :key="rule">{{rule}}</li></ul>
  <h3>操作及保存边界</h3><ol><li v-for="flow in section.flows" :key="flow">{{flow}}</li></ol>
  <h3>测试场景基线</h3><section v-for="scenario in section.cases" :key="scenario.id" class="spec-scenario"><h4>{{scenario.id}} · {{scenario.title}}</h4><p>前置：{{scenario.given}}</p><b>步骤</b><ol><li v-for="step in scenario.steps" :key="step">{{step}}</li></ol><b>预期</b><ul><li v-for="result in scenario.expected" :key="result">{{result}}</li></ul></section>
  <template v-if="section.limits.length"><h3>当前边界</h3><ul><li v-for="limit in section.limits" :key="limit">{{limit}}</li></ul></template>
 </article>
</template>
