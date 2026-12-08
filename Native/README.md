# Cluster Academia · Expo Universal (Web + iOS + Android)

Aplicación unificada en **React Native + Expo Router** con el sistema de diseño **«Aprende Haciendo» (Manual Oficial)**.

## Arquitectura modular
- `src/core/`: clases OOP (`ApiClient`, `ApiError`, `StorageAdapter`, `CourseModel`, `LessonModel`, `MoneyFormatter`, `BaseService`, `CourseService`, `AuthService`, `ProfileService`, `CertificateService`, `ServiceRegistry`, `QueryKeys`).
- `src/state/`: estado global con **Zustand** (`useAuthStore` persistente multiplataforma, `useUiStore` para filtros y toasts).
- `src/shared/`: tokens de diseño (`theme/tokens.ts`), `ErrorBoundary` de clase, `Skeleton` animados, primitivas estandarizadas (`Screen`, `Card`, `Button`, `Badge`, `ProgressBar`, `EmptyState`, `ToastHost`) y controles de **React Hook Form** (`FormInput`, `FormSwitch`).
- `src/features/`: módulos de dominio con hooks de **TanStack Query** y esquemas **Zod**.
- `app/`: rutas universales de **Expo Router** (`(tabs)/index`, `catalog`, `my-courses`, `profile`, `auth/login`, `course/[slug]`, `course/[slug]/[lesson]`).

## Comandos
```bash
cd Native
npm install
npm run web        # Abrir en navegador web
npm run ios        # Simulador iOS
npm run android    # Emulador Android
npm run typecheck  # Verificación TypeScript
npm run build:web  # Exportación web estática
```

Si `EXPO_PUBLIC_API_URL` queda vacío, la app funciona automáticamente con datos locales de demostración para probar todo el flujo sin backend.
