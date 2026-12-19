import type { Resource } from '../types'

export function filterResources(resources: Resource[], query: string, subject = 'All', type = 'All'): Resource[] {
  const needle = query.trim().toLocaleLowerCase()
  return resources.filter(resource => {
    const searchable = [resource.title, resource.title_bn, resource.summary, resource.summary_bn, resource.subject, ...resource.topics, ...resource.keywords]
      .filter(Boolean).join(' ').toLocaleLowerCase()
    return (!needle || searchable.includes(needle)) &&
      (subject === 'All' || resource.subject === subject) &&
      (type === 'All' || resource.content_type === type)
  })
}
