// The imprint (Impressum) of a company registered in Germany (Section 5 DDG). The German version is the binding one.
// This is a legal text: change it only on purpose, in all three languages, and with a new date.
import type { LegalText } from '../document';
import type { Lang } from '../../site/language';

export const imprint: Record<Lang, LegalText> = {
  en: {
    title: 'Imprint',
    updated: 'Last updated: 29 November 2026',
    lead: 'Legal notice for operartis.io under Section 5 of the German Digital Services Act (DDG). The German version is the legally binding one.',
    contents: 'On this page',
    sections: [
      {
        id: 'provider',
        title: 'Service provider',
        blocks: [
          'Operartis is operated by:',
          [
            'Operartis Analytics GmbH',
            'Yorckstraße 30',
            '67061 Ludwigshafen am Rhein',
            'Germany',
          ],
        ],
      },
      {
        id: 'represented',
        title: 'Represented by',
        blocks: [
          [
            'Managing director: Linh Tran',
          ],
        ],
      },
      {
        id: 'contact',
        title: 'Contact',
        blocks: [
          [
            'Email: info@operartis.io',
          ],
        ],
      },
      {
        id: 'dispute',
        title: 'Consumer dispute resolution',
        blocks: [
          'We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.',
        ],
      },
      {
        id: 'links',
        title: 'Links to other websites',
        blocks: [
          'Our pages link to websites of third parties. We have no influence on their content; the provider or operator of each linked site is responsible for it. We checked the linked pages for obvious legal violations when we added the links. If we become aware of a violation, we remove the link promptly.',
        ],
      },
    ],
  },
  vi: {
    title: 'Thông tin pháp lý',
    updated: 'Cập nhật lần cuối: 29 tháng 11 năm 2026',
    lead: 'Thông tin về đơn vị vận hành operartis.io theo Điều 5 Luật Dịch vụ Kỹ thuật số Đức (DDG). Bản tiếng Đức là bản có giá trị pháp lý.',
    contents: 'Trên trang này',
    sections: [
      {
        id: 'provider',
        title: 'Đơn vị cung cấp dịch vụ',
        blocks: [
          'Operartis được vận hành bởi:',
          [
            'Operartis Analytics GmbH',
            'Yorckstraße 30',
            '67061 Ludwigshafen am Rhein',
            'Đức',
          ],
        ],
      },
      {
        id: 'represented',
        title: 'Người đại diện',
        blocks: [
          [
            'Giám đốc điều hành: Linh Tran',
          ],
        ],
      },
      {
        id: 'contact',
        title: 'Liên hệ',
        blocks: [
          [
            'Email: info@operartis.io',
          ],
        ],
      },
      {
        id: 'dispute',
        title: 'Giải quyết tranh chấp với người tiêu dùng',
        blocks: [
          'Chúng tôi không sẵn sàng và không có nghĩa vụ tham gia thủ tục giải quyết tranh chấp tại cơ quan hòa giải người tiêu dùng.',
        ],
      },
      {
        id: 'links',
        title: 'Liên kết đến trang web khác',
        blocks: [
          'Trang của chúng tôi có liên kết đến trang web của bên thứ ba. Chúng tôi không kiểm soát nội dung của các trang này; nhà cung cấp hoặc đơn vị vận hành trang đó chịu trách nhiệm. Khi đặt liên kết, chúng tôi đã kiểm tra các trang được liên kết để phát hiện vi phạm pháp luật rõ ràng. Nếu biết được vi phạm, chúng tôi sẽ gỡ liên kết ngay.',
        ],
      },
    ],
  },
  de: {
    title: 'Impressum',
    updated: 'Stand: 29. November 2026',
    lead: 'Anbieterkennzeichnung für operartis.io nach § 5 Digitale-Dienste-Gesetz (DDG).',
    contents: 'Auf dieser Seite',
    sections: [
      {
        id: 'provider',
        title: 'Angaben gemäß § 5 DDG',
        blocks: [
          'Operartis wird betrieben von:',
          [
            'Operartis Analytics GmbH',
            'Yorckstraße 30',
            '67061 Ludwigshafen am Rhein',
            'Deutschland',
          ],
        ],
      },
      {
        id: 'represented',
        title: 'Vertreten durch',
        blocks: [
          [
            'Geschäftsführung: Linh Tran',
          ],
        ],
      },
      {
        id: 'contact',
        title: 'Kontakt',
        blocks: [
          [
            'E-Mail: info@operartis.io',
          ],
        ],
      },
      {
        id: 'dispute',
        title: 'Verbraucherstreitbeilegung',
        blocks: [
          'Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.',
        ],
      },
      {
        id: 'links',
        title: 'Links zu anderen Websites',
        blocks: [
          'Unsere Seiten enthalten Links zu Websites Dritter. Auf deren Inhalte haben wir keinen Einfluss; verantwortlich ist stets der jeweilige Anbieter oder Betreiber. Die verlinkten Seiten wurden zum Zeitpunkt der Verlinkung auf erkennbare Rechtsverstöße geprüft. Werden uns Rechtsverletzungen bekannt, entfernen wir den Link umgehend.',
        ],
      },
    ],
  },
};
