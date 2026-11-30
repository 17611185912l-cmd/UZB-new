import {ElMessage,ElMessageBox} from 'element-plus'
import {h} from 'vue'
import ContextGuide from './components/context-guide.vue'
import {errorText} from './store'
export async function execute(action:()=>Promise<void>,message='已保存，配置已生效'){try{await action();ElMessage.success(message);return true}catch(e){ElMessage.error(errorText(e));return false}}
export async function confirmAction(message:string,title='确认操作',guideContext?:string){try{const content=guideContext?h('div',{class:'confirmation-body'},[h(ContextGuide,{context:guideContext}),h('p',message)]):message;await ElMessageBox.confirm(content,title,{confirmButtonText:'确定',cancelButtonText:'取消',type:'warning',closeOnClickModal:false,closeOnPressEscape:false});return true}catch{return false}}
