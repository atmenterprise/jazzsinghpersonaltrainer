import { readFile } from 'node:fs/promises';
import { database } from '../server/db.js';
import { validate } from '../server/content.js';

const source = JSON.parse(await readFile(new URL('../src/data/about.json', import.meta.url), 'utf8'));
const { cta_text, cta_note, whatsapp_text, whatsapp_url } = validate('about', source);
const project = process.env.PUBLIC_PROJECT_ID || process.env.SEED_PROJECT_SLUG || 'jazboom';
const sql = database();
const [row] = await sql`
  WITH target AS (
    SELECT id FROM admin_content
    WHERE project_id = ${project} AND resource = 'about'
    ORDER BY CASE WHEN source_key ~ '^[0-9]+$' THEN source_key::bigint END ASC NULLS LAST, created_at, id
    LIMIT 1
  )
  UPDATE admin_content AS content
  SET data = ${JSON.stringify({ cta_note, whatsapp_text, whatsapp_url })}::jsonb
    || content.data
    || CASE WHEN content.data ? 'cta_note' THEN '{}'::jsonb
       ELSE jsonb_build_object('cta_text', ${cta_text}::text) END,
    version = content.version + 1,
    updated_at = now()
  FROM target
  WHERE content.id = target.id
    AND NOT (content.data ?& ARRAY['cta_note', 'whatsapp_text', 'whatsapp_url'])
  RETURNING content.data ->> 'cta_text' AS booking_text,
    content.data ->> 'cta_note' AS booking_note,
    content.data ->> 'whatsapp_text' AS whatsapp_text,
    content.data ->> 'whatsapp_url' AS whatsapp_url
`;

if (row) {
  console.log(`Updated About Me actions for ${project}.`, row);
} else {
  const [existing] = await sql`SELECT id FROM admin_content WHERE project_id = ${project} AND resource = 'about' LIMIT 1`;
  if (!existing) throw new Error(`No About Me record exists for ${project}.`);
  console.log(`About Me actions are already configured for ${project}.`);
}
