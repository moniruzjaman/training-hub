export type Resource = {
  id: string; title: string; title_bn?: string; summary: string; summary_bn?: string;
  subject: string; topics: string[]; keywords: string[]; content_type: string; language: string;
  audiences: string[]; learning_level: string; estimated_minutes: number; content_url: string;
  source_title: string; source_url: string; review_status: 'Draft'|'Under review'|'Verified'|'User provided';
}
export type AgendaItem = { id: string; title: string; minutes: number; kind: 'Learning'|'Activity'|'Discussion'|'Break' }
export type UploadedAttachment = { id: string; name: string; type: string; size: number }
export type TrainingSession = {
  session_id: string; title: string; subject: string; description: string; objectives: string[];
  audience: string; language: string; date: string; duration: number; venue: string;
  agenda: AgendaItem[]; resource_ids: string[]; attachments?: UploadedAttachment[]; trainer_notes: string; updated_at: string;
}
