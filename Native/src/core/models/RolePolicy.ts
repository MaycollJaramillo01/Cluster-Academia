export type AppRole = 'alumno' | 'profesor' | 'contenido' | 'finanzas' | 'superadmin';

const LABELS: Record<AppRole, string> = {
  alumno: 'Alumno',
  profesor: 'Profesor',
  contenido: 'Admin de contenido',
  finanzas: 'Finanzas',
  superadmin: 'Superadmin',
};

const DESCRIPTIONS: Record<AppRole, string> = {
  alumno: 'Acceso a cursos, avance, notas y constancias QR.',
  profesor: 'Gestiona sus cursos, alumnos inscritos, ventas y liquidaciones.',
  contenido: 'Administra catálogo, lecciones, misiones, blog y revisiones.',
  finanzas: 'Gestiona ventas, transferencias, reembolsos y liquidaciones.',
  superadmin: 'Acceso completo a Academia, Maestros y Panel de gestión.',
};

export class RolePolicy {
  static label(role?: AppRole | null): string {
    return LABELS[role || 'alumno'] || 'Alumno';
  }

  static description(role?: AppRole | null): string {
    return DESCRIPTIONS[role || 'alumno'] || DESCRIPTIONS.alumno;
  }

  static canAccessTeacherPanel(role?: AppRole | null): boolean {
    return role === 'profesor' || role === 'contenido' || role === 'superadmin';
  }

  static isStaff(role?: AppRole | null): boolean {
    return Boolean(role && role !== 'alumno');
  }

  static canManageContent(role?: AppRole | null): boolean {
    return role === 'contenido' || role === 'superadmin';
  }

  static canManageFinance(role?: AppRole | null): boolean {
    return role === 'finanzas' || role === 'superadmin';
  }

  static canOperateCourse(role?: AppRole | null): boolean {
    return role === 'profesor' || role === 'contenido' || role === 'superadmin';
  }
}
