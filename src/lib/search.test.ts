import { describe, expect, it } from 'vitest'
import { filterResources } from './search'
import type { Resource } from '../types'

const data: Resource[] = [
  {id:'a',title:'Communication skills',title_bn:'যোগাযোগ দক্ষতা',summary:'Listening',subject:'Communication',topics:['presentation'],keywords:['যোগাযোগ'],content_type:'Guide',language:'Bengali',audiences:['General'],learning_level:'Beginner',estimated_minutes:10,content_url:'',source_title:'Draft',source_url:'',review_status:'Draft'},
  {id:'b',title:'Digital basics',summary:'Computer use',subject:'Digital skills',topics:[],keywords:['computer'],content_type:'Video',language:'English',audiences:['General'],learning_level:'Beginner',estimated_minutes:5,content_url:'',source_title:'Draft',source_url:'',review_status:'Draft'}
]
describe('filterResources',()=>{
 it('matches Bengali text and keywords without case sensitivity',()=>expect(filterResources(data,'যোগাযোগ').map(x=>x.id)).toEqual(['a']))
 it('filters by subject and content type together',()=>expect(filterResources(data,'','Digital skills','Video').map(x=>x.id)).toEqual(['b']))
 it('returns an empty list when there is no match',()=>expect(filterResources(data,'unlisted topic')).toEqual([]))
})
