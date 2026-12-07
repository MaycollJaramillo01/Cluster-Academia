import { revalidatePath } from 'next/cache';

export function refreshAcademia() {
  revalidatePath('/dashboard', 'layout');
  revalidatePath('/academia', 'layout');
}
