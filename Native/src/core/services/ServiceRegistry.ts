import { ApiClient } from '../api/ApiClient';
import { resolveApiBaseUrl } from '../api/resolveApiBaseUrl';
import { StorageAdapter } from '../storage/StorageAdapter';
import { ManageService } from './ManageService';
import {
  AuthService,
  CertificateService,
  ContentService,
  CourseService,
  ProfileService,
  TeacherService,
} from './AcademiaServices';

export class ServiceRegistry {
  private static instance: ServiceRegistry | null = null;

  readonly storage: StorageAdapter;
  readonly api: ApiClient;
  readonly auth: AuthService;
  readonly courses: CourseService;
  readonly profile: ProfileService;
  readonly certificates: CertificateService;
  readonly content: ContentService;
  readonly teacher: TeacherService;
  readonly manage: ManageService;

  private constructor() {
    const baseUrl = resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL || '');
    this.storage = new StorageAdapter();
    this.api = new ApiClient(baseUrl);
    this.auth = new AuthService(this.api);
    this.courses = new CourseService(this.api);
    this.profile = new ProfileService(this.api);
    this.certificates = new CertificateService(this.api);
    this.content = new ContentService(this.api);
    this.teacher = new TeacherService(this.api);
    this.manage = new ManageService(this.api);
  }

  static getInstance(): ServiceRegistry {
    if (!ServiceRegistry.instance) {
      ServiceRegistry.instance = new ServiceRegistry();
    }
    return ServiceRegistry.instance;
  }
}

export const services = ServiceRegistry.getInstance();
