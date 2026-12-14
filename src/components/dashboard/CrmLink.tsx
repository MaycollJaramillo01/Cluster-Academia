import type { ComponentProps } from 'react';

// Cargar la ficha y los filtros con la sesión y las cifras actuales, incluso después de una edición.
export default function CrmLink(props: ComponentProps<'a'>) {
  return <a {...props} />;
}
