import { crm } from '@/lib/crm/db';

export const APPLICATION_FIELDS = [
  'photo_url', 'birth_date', 'birth_place', 'nationality', 'identity_number', 'gender', 'marital_status',
  'address', 'phone', 'blood_type', 'height_weight', 'alt_contact', 'favorite_colors', 'favorite_food',
  'favorite_dessert', 'hobby', 'occupation', 'workplace', 'education_level', 'profession', 'org_value',
  'skills', 'social_media', 'medical_condition', 'allergies', 'signature', 'declaration_date',
] as const;

export type ApplicationField = (typeof APPLICATION_FIELDS)[number];

export async function insertApplication(email: string, fullName: string, fields: Record<ApplicationField, string>) {
  const sql = await crm();
  const values = APPLICATION_FIELDS.map((key) => fields[key] || '');
  await sql`
    INSERT INTO valux_applications (
      id, email, full_name, photo_url, birth_date, birth_place, nationality, identity_number, gender,
      marital_status, address, phone, blood_type, height_weight, alt_contact, favorite_colors, favorite_food,
      favorite_dessert, hobby, occupation, workplace, education_level, profession, org_value, skills,
      social_media, medical_condition, allergies, signature, declaration_date
    ) VALUES (
      ${crypto.randomUUID()}, ${email}, ${fullName},
      ${values[0]}, ${values[1]}, ${values[2]}, ${values[3]}, ${values[4]}, ${values[5]}, ${values[6]},
      ${values[7]}, ${values[8]}, ${values[9]}, ${values[10]}, ${values[11]}, ${values[12]}, ${values[13]},
      ${values[14]}, ${values[15]}, ${values[16]}, ${values[17]}, ${values[18]}, ${values[19]}, ${values[20]},
      ${values[21]}, ${values[22]}, ${values[23]}, ${values[24]}, ${values[25]}, ${values[26]}
    )
  `;
}
