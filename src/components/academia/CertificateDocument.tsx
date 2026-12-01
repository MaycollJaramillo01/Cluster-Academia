import QRCode from 'qrcode';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { VStack } from '@astryxdesign/core/VStack';
import { formatDate } from '@/lib/crm/format';
import type { Certificate } from '@/lib/valux/certificates';

export async function CertificateDocument({ certificate, verificationUrl }: {
  certificate: Omit<Certificate, 'share_code'>;
  verificationUrl?: string;
}) {
  const qrDataUrl = verificationUrl
    ? await QRCode.toDataURL(verificationUrl, { margin: 1, width: 120, color: { dark: '#0E0E0E', light: '#FFFFFF' } })
    : '';

  return (
    <article id="constancia-documento" aria-label="Constancia de finalización" className="min-w-0 rounded-academy-xl border border-academy-line bg-white p-3 shadow-sm sm:p-5 print:break-inside-avoid print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <VStack gap={8} hAlign="center" className="rounded-academy-lg border border-academy-line border-t-4 border-t-academy-action px-5 py-10 text-center sm:px-12 sm:py-14">
        <VStack gap={1.5} hAlign="center">
          <p className="w-fit rounded-academy-full bg-academy-mustard-soft px-3 py-1 text-xs font-bold uppercase tracking-widest text-academy-mustard-ink">
            Certificado oficial · Honduras
          </p>
          <p className="font-academy-heading text-sm font-bold uppercase tracking-widest text-academy-primary">
            Clúster Academia · Aprende haciendo
          </p>
        </VStack>
        <VStack as="header" gap={4} className="w-full">
          <Heading level={1} className="font-academy-heading text-3xl font-medium tracking-tight text-academy-ink sm:text-5xl print:text-5xl">
            Constancia de finalización
          </Heading>
          <p className="text-sm text-academy-muted">Otorgada a</p>
          <p className="break-words font-academy-heading text-3xl font-bold leading-tight text-academy-ink sm:text-4xl">{certificate.student_name}</p>
          <p className="text-sm text-academy-muted">por completar satisfactoriamente el curso práctico</p>
          <p className="break-words font-academy-heading text-xl font-semibold leading-snug text-academy-primary sm:text-2xl">{certificate.course_title}</p>
        </VStack>
        <dl className="grid w-full gap-4 border-t border-academy-line pt-6 text-sm sm:grid-cols-3 print:grid-cols-3">
          <VStack gap={1}><dt className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Finalización</dt><dd className="font-semibold text-academy-ink">{formatDate(certificate.completed_at)}</dd></VStack>
          <VStack gap={1}><dt className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Clases completadas</dt><dd className="font-semibold text-academy-ink">{certificate.lesson_count}</dd></VStack>
          <VStack gap={1}><dt className="text-xs font-semibold uppercase tracking-wide text-academy-muted">Emisión</dt><dd className="font-semibold text-academy-ink">{formatDate(certificate.issued_at)}</dd></VStack>
        </dl>
        <HStack as="footer" gap={4} align="center" justify="between" wrap="wrap" className="w-full border-t border-academy-line pt-5 text-left text-xs text-academy-muted">
          <VStack gap={1} className="min-w-0 flex-1">
            <p>Folio <code className="break-all font-mono font-semibold text-academy-ink">{certificate.id}</code></p>
            <p>Tegucigalpa · San Pedro Sula, Honduras</p>
            {verificationUrl ? <p className="break-all">Verificación: <a href={verificationUrl} className="text-academy-primary underline underline-offset-2">{verificationUrl}</a></p> : null}
          </VStack>
          {qrDataUrl ? (
            <figure className="shrink-0 rounded-academy-sm border border-academy-line bg-white p-1.5">
              {/* Data URL generada en servidor para impresión y verificación QR. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="Código QR de verificación oficial" width={88} height={88} className="size-20" />
            </figure>
          ) : null}
        </HStack>
      </VStack>
    </article>
  );
}
