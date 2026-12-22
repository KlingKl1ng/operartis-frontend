// Texts of the pages for an invitation and a new password. English for the markup is in the two HTML files, its
// translations are here under the same data-t key.
import type { Lang, MarkupText } from '../site/language';

export type Notice = 'checking' | 'invalid' | 'offline' | 'short' | 'mismatch' | 'done';

export interface AccountText {
  title: string;
  submit: string;
  submitting: string;
  /** The headline once the link is of no use any more; the notice "invalid" says what to do then. */
  refused: string;
  notices: Record<Exclude<Notice, 'mismatch'>, string> & { mismatch?: string };
}

export const passwordText: Record<Lang, { show: string; hide: string }> = {
  en: { show: 'Show password', hide: 'Hide password' },
  vi: { show: 'Hiện mật khẩu', hide: 'Ẩn mật khẩu' },
  de: { show: 'Passwort anzeigen', hide: 'Passwort verbergen' },
};

export const inviteText: Record<Lang, AccountText> = {
  en: {
    title: 'Operartis | Your invitation',
    submit: 'Activate account',
    submitting: 'Activating…',
    refused: 'This invitation no longer works.',
    notices: {
      checking: 'Checking your invitation…',
      invalid: 'If you have already used it, you can sign in. If not, ask us for a new one.',
      offline: 'We could not reach our server. Please try again in a few minutes.',
      short: 'Please use at least 8 characters.',
      done: 'Your account is active. One moment…',
    },
  },
  vi: {
    title: 'Operartis | Lời mời của bạn',
    submit: 'Kích hoạt tài khoản',
    submitting: 'Đang kích hoạt…',
    refused: 'Lời mời này không còn dùng được.',
    notices: {
      checking: 'Đang kiểm tra lời mời của bạn…',
      invalid: 'Nếu đã dùng lời mời, bạn có thể đăng nhập. Nếu chưa, hãy liên hệ chúng tôi để nhận lời mời mới.',
      offline: 'Không kết nối được với máy chủ của chúng tôi. Vui lòng thử lại sau vài phút.',
      short: 'Vui lòng dùng ít nhất 8 ký tự.',
      done: 'Tài khoản của bạn đã được kích hoạt. Vui lòng đợi một chút…',
    },
  },
  de: {
    title: 'Operartis | Ihre Einladung',
    submit: 'Konto aktivieren',
    submitting: 'Wird aktiviert…',
    refused: 'Diese Einladung gilt nicht mehr.',
    notices: {
      checking: 'Ihre Einladung wird geprüft…',
      invalid: 'Wenn Sie sie schon verwendet haben, können Sie sich anmelden. Wenn nicht, bitten Sie uns um eine neue.',
      offline: 'Unser Server ist gerade nicht erreichbar. Bitte versuchen Sie es in einigen Minuten noch einmal.',
      short: 'Bitte verwenden Sie mindestens 8 Zeichen.',
      done: 'Ihr Konto ist aktiv. Einen Moment…',
    },
  },
};

export const resetText: Record<Lang, AccountText> = {
  en: {
    title: 'Operartis | New password',
    submit: 'Save password',
    submitting: 'Saving…',
    refused: 'This link no longer works.',
    notices: {
      checking: 'Checking your link…',
      invalid: 'On the sign-in page, choose “Forgot password?” and we will send you a new one.',
      offline: inviteText.en.notices.offline,
      short: inviteText.en.notices.short,
      mismatch: 'The two passwords are not the same.',
      done: 'Your new password is saved. You can sign in with it now.',
    },
  },
  vi: {
    title: 'Operartis | Mật khẩu mới',
    submit: 'Lưu mật khẩu',
    submitting: 'Đang lưu…',
    refused: 'Liên kết này không còn dùng được.',
    notices: {
      checking: 'Đang kiểm tra liên kết của bạn…',
      invalid: 'Ở trang đăng nhập, hãy chọn “Quên mật khẩu?” để chúng tôi gửi cho bạn một liên kết mới.',
      offline: inviteText.vi.notices.offline,
      short: inviteText.vi.notices.short,
      mismatch: 'Hai mật khẩu không giống nhau.',
      done: 'Mật khẩu mới đã được lưu. Bây giờ bạn có thể đăng nhập bằng mật khẩu này.',
    },
  },
  de: {
    title: 'Operartis | Neues Passwort',
    submit: 'Passwort speichern',
    submitting: 'Wird gespeichert…',
    refused: 'Dieser Link gilt nicht mehr.',
    notices: {
      checking: 'Ihr Link wird geprüft…',
      invalid: 'Wählen Sie auf der Anmeldeseite „Passwort vergessen?“, dann senden wir Ihnen einen neuen.',
      offline: inviteText.de.notices.offline,
      short: inviteText.de.notices.short,
      mismatch: 'Die beiden Passwörter sind nicht gleich.',
      done: 'Ihr neues Passwort ist gespeichert. Sie können sich jetzt damit anmelden.',
    },
  },
};

const both = {
  vi: {
    'f.email': 'Email',
    'f.length': 'ít nhất 8 ký tự',
    'to.signin': 'Đăng nhập',
    'help.p': 'Bạn gặp trục trặc?',
    'help.a': 'Viết cho chúng tôi',
  },
  de: {
    'f.email': 'E-Mail',
    'f.length': 'mindestens 8 Zeichen',
    'to.signin': 'Anmelden',
    'help.p': 'Etwas funktioniert nicht?',
    'help.a': 'Schreiben Sie uns',
  },
};

export const inviteMarkup: MarkupText = {
  vi: {
    ...both.vi,
    'side.h': 'Một chỗ dành cho bạn.',
    'in.h': 'Chào mừng bạn đến với Operartis',
    'in.p': 'Chọn mật khẩu để kích hoạt tài khoản.',
    'f.name': 'Họ và tên',
    'f.password': 'Mật khẩu',
  },
  de: {
    ...both.de,
    'side.h': 'Ein Platz für Sie.',
    'in.h': 'Willkommen bei Operartis',
    'in.p': 'Wählen Sie ein Passwort, um Ihr Konto zu aktivieren.',
    'f.name': 'Vor- und Nachname',
    'f.password': 'Passwort',
  },
};

export const resetMarkup: MarkupText = {
  vi: {
    ...both.vi,
    'side.h': 'Trở lại với kế hoạch sau một phút.',
    're.h': 'Chọn mật khẩu mới',
    're.p': 'Cho tài khoản Operartis của bạn.',
    'f.new': 'Mật khẩu mới',
    'f.again': 'Nhập lại mật khẩu mới',
  },
  de: {
    ...both.de,
    'side.h': 'In einer Minute zurück bei Ihren Plänen.',
    're.h': 'Neues Passwort wählen',
    're.p': 'Für Ihr Operartis-Konto.',
    'f.new': 'Neues Passwort',
    'f.again': 'Neues Passwort wiederholen',
  },
};
