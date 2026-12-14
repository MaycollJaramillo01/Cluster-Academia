import { createHash } from 'node:crypto';
import type { Contact } from './types';

export function marker(kind: 'duplicate'|'alert', parts: unknown[]) {
  return kind+':'+createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

type Person = Pick<Contact, 'id'|'email'|'name'|'phone'>;
export function duplicateGroups(people: Person[]) {
  const buckets = new Map<string,Person[]>();
  for (const person of people) {
    const email = person.email.trim().toLowerCase();
    const phone = person.phone?.replace(/\D/g,'') || '';
    const name = person.name.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').trim().replace(/\s+/g,' ');
    const keys = [];
    if (email && !email.endsWith('.invalid')) keys.push('Correo|' + email);
    if (phone.length >= 8 && phone.length <= 15) keys.push('Teléfono|' + phone);
    if (name.length >= 6 && name.includes(' ') && /\p{L}/u.test(name)) keys.push('Nombre|' + name);
    for (const key of keys) {
      const group = buckets.get(key) || [];
      group.push(person);
      buckets.set(key,group);
    }
  }
  const groups = new Map<string,{ people:Person[]; reasons:string[]; key:string }>();
  for (const [key,members] of buckets) {
    if (members.length < 2) continue;
    const hash = marker('duplicate', members.slice().sort((a,b) => a.id.localeCompare(b.id)).map(p => [p.id,p.name,p.email,p.phone]));
    const group = groups.get(hash) || { people:members, reasons:[], key:hash };
    group.reasons.push(key.split('|')[0]);
    groups.set(hash,group);
  }
  return [...groups.values()].sort((a,b) => Number(a.reasons.join() === 'Nombre') - Number(b.reasons.join() === 'Nombre'));
}
