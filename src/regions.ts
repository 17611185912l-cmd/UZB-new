import areas from 'china-area-data'

export interface RegionOption {value:string;label:string;children?:RegionOption[]}
const municipalities=new Set(['110000','120000','310000','500000'])
const specialRegions=new Set(['810000','820000'])
export const regionOptions:RegionOption[]=Object.entries(areas['86']??{}).map(([provinceCode,province])=>{
 const cities:RegionOption[]=[]
 if(specialRegions.has(provinceCode)){
  cities.push({value:province,label:province,children:Object.values(areas[provinceCode]??{}).map(district=>({value:district,label:district}))})
 }else for(const [cityCode,cityName] of Object.entries(areas[provinceCode]??{})){
  const city=municipalities.has(provinceCode)?province:cityName
  const districts=Object.values(areas[cityCode]??{}).filter(district=>!['市辖区','县'].includes(district)).map(district=>({value:district,label:district}))
  const existing=cities.find(option=>option.value===city)
  if(existing)existing.children?.push(...districts)
  else cities.push({value:city,label:city,children:districts})
 }
 return {value:province,label:province,children:cities}
})

// Keep existing development-zone names visible without rewriting saved center data.
export function regionOptionsWithCurrent(path:string[]):RegionOption[]{
 const result:RegionOption[]=structuredClone(regionOptions)
 let level=result
 for(const [index,name] of path.entries()){
  if(!name)break
  let option=level.find(item=>item.value===name)
  if(!option){option={value:name,label:name};level.push(option)}
  if(index<2){option.children??=[];level=option.children}
 }
 return result
}
export function regionPath(province:unknown,city:unknown,district:unknown):string[]{
 const path:string[]=[]
 for(const part of [province,city,district]){if(typeof part!=='string'||!part.trim())break;path.push(part)}
 return path
}
export function applyRegionSelection(record:Record<string,string|number|boolean|string[]>,path:string[],completeMapRegion=false):void {
 const previous=regionPath(record.province,record.city,record.district)
 const completing=completeMapRegion&&path.length===3&&['province','city','district'].every((key,index)=>!record[key]||record[key]===path[index])
 for(const [index,key] of ['province','city','district'].entries())record[key!]=path[index]??''
 if(!completing&&previous.join('\0')!==path.join('\0')){record.address='';record.lat=0;record.lng=0}
}
