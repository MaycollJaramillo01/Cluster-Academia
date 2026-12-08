import type { ImageSourcePropType } from 'react-native';
import type { CourseDTO, CourseTopicId } from './CourseModel';

/* eslint-disable @typescript-eslint/no-require-imports */
export const HERO_ART: ImageSourcePropType = require('../../../assets/hero.jpg');
const META_ADS_ART: ImageSourcePropType = require('../../../assets/course-meta-ads.jpg');
const TOPIC_ART: Record<CourseTopicId, ImageSourcePropType> = {
  marketing: require('../../../assets/course-marketing.jpg'),
  diseno: require('../../../assets/course-diseno.jpg'),
  ventas: require('../../../assets/course-ventas.jpg'),
  tecnologia: require('../../../assets/course-tecnologia.jpg'),
};
/* eslint-enable @typescript-eslint/no-require-imports */

export class CourseArtwork {
  static forCourse(course: Pick<CourseDTO, 'slug' | 'topicId' | 'coverUrl'>): ImageSourcePropType {
    if (course.coverUrl && /^https?:\/\//i.test(course.coverUrl)) {
      return { uri: course.coverUrl };
    }
    if (course.slug === 'meta-ads-negocios-locales') {
      return META_ADS_ART;
    }
    return TOPIC_ART[course.topicId] || TOPIC_ART.marketing;
  }
}
