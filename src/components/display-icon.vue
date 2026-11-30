<script setup lang="ts">
import {computed} from 'vue'
import {Reading,Notebook,ChatDotRound,Collection,School,Monitor,House,Calendar,User,Location,Star,Phone,ArrowRight,Search,MoreFilled,Close,Check,Money,OfficeBuilding,SetUp,Picture} from '@element-plus/icons-vue'
const props=defineProps<{name:string}>()
const icons={Reading,Notebook,ChatDotRound,Collection,School,Monitor,House,Calendar,User,Location,Star,Phone,ArrowRight,Search,MoreFilled,Close,Check,Money,OfficeBuilding,SetUp,Picture}
const icon=computed(()=>icons[props.name as keyof typeof icons]||Reading)
</script><template><el-icon><component :is="icon"/></el-icon></template>
