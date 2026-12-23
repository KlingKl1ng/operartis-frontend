// Messages in English from the server (backend/auth.py, api_docs.py, forecasting/customer_api.py), in the other two
// languages. An unknown message is shown as it came.
import type { LangCode } from '../../../app-shared/hooks';

type Pair = { vi: string; de: string };

const exact: Record<string, Pair> = {
  // Signing in.
  'Not authenticated.': { vi: 'Bạn chưa đăng nhập.', de: 'Sie sind nicht angemeldet.' },
  'Session expired.': { vi: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.', de: 'Ihre Anmeldung ist abgelaufen. Bitte melden Sie sich neu an.' },
  'User is not active.': { vi: 'Tài khoản này không hoạt động.', de: 'Dieses Konto ist nicht aktiv.' },
  'Invalid CSRF token.': { vi: 'Trang này đã mở quá lâu. Hãy tải lại trang.', de: 'Diese Seite war zu lange offen. Bitte laden Sie sie neu.' },
  'Confirm your password to continue.': { vi: 'Hãy xác nhận mật khẩu để tiếp tục.', de: 'Bestätigen Sie Ihr Passwort, um fortzufahren.' },
  'Too many attempts. Try again in 15 minutes.': { vi: 'Quá nhiều lần thử. Hãy thử lại sau 15 phút.', de: 'Zu viele Versuche. Versuchen Sie es in 15 Minuten noch einmal.' },
  // The profile and the password.
  'Current password is invalid.': { vi: 'Mật khẩu hiện tại không đúng.', de: 'Das aktuelle Passwort stimmt nicht.' },
  'Password is incorrect.': { vi: 'Mật khẩu không đúng.', de: 'Das Passwort stimmt nicht.' },
  'Gender value is not supported.': { vi: 'Không dùng được giới tính này.', de: 'Diese Angabe zum Geschlecht ist nicht möglich.' },
  'Time zone is not supported.': { vi: 'Không dùng được múi giờ này.', de: 'Diese Zeitzone ist nicht möglich.' },
  'Avatar must be a PNG, JPEG, or WebP image.': { vi: 'Ảnh phải là tệp PNG, JPEG hoặc WebP.', de: 'Das Bild muss eine PNG-, JPEG- oder WebP-Datei sein.' },
  'Avatar image could not be read.': { vi: 'Không đọc được ảnh này.', de: 'Das Bild konnte nicht gelesen werden.' },
  'Avatar image must be 256 KB or smaller.': { vi: 'Ảnh chỉ được tối đa 256 KB.', de: 'Das Bild darf höchstens 256 KB groß sein.' },
  // API keys and the guides.
  'API keys are not configured on this server.': { vi: 'Máy chủ này chưa thiết lập khóa API.', de: 'Auf diesem Server sind API-Schlüssel nicht eingerichtet.' },
  'API key owner is not active.': { vi: 'Tài khoản của khóa này không hoạt động.', de: 'Das Konto zu diesem Schlüssel ist nicht aktiv.' },
  'API key name contains unsupported characters.': { vi: 'Tên khóa có ký tự không dùng được.', de: 'Der Name des Schlüssels enthält Zeichen, die nicht möglich sind.' },
  'At most 5 active API keys are allowed per user.': { vi: 'Mỗi tài khoản có tối đa 5 khóa API đang hoạt động.', de: 'Ein Konto kann höchstens 5 aktive API-Schlüssel haben.' },
  'API key not found.': { vi: 'Không tìm thấy khóa API này.', de: 'Dieser API-Schlüssel wurde nicht gefunden.' },
  'API not found.': { vi: 'Không tìm thấy API này.', de: 'Diese API wurde nicht gefunden.' },
  'The API guide is not available.': { vi: 'Hướng dẫn API hiện không có.', de: 'Die Anleitung zur API ist nicht verfügbar.' },
  'Sample file not found.': { vi: 'Không tìm thấy tệp mẫu này.', de: 'Diese Beispieldatei wurde nicht gefunden.' },
  // Files.
  'Artifact not found.': { vi: 'Không tìm thấy tệp này. Có thể tệp đã bị xóa.', de: 'Diese Datei wurde nicht gefunden. Vielleicht ist sie schon gelöscht.' },
  'Artifact file not found.': { vi: 'Không tìm thấy tệp này. Có thể tệp đã bị xóa.', de: 'Diese Datei wurde nicht gefunden. Vielleicht ist sie schon gelöscht.' },
  // The organization.
  'Admin access required.': { vi: 'Chỉ quản trị viên mới làm được việc này.', de: 'Das können nur Administratoren.' },
  'Administrator access is required.': { vi: 'Chỉ quản trị viên mới làm được việc này.', de: 'Das können nur Administratoren.' },
  'User not found.': { vi: 'Không tìm thấy tài khoản này.', de: 'Dieses Konto wurde nicht gefunden.' },
  'User already exists.': { vi: 'Địa chỉ này đã có tài khoản.', de: 'Zu dieser Adresse gibt es schon ein Konto.' },
  'Role must be owner, admin, member, or user.': { vi: 'Không có vai trò này.', de: 'Diese Rolle gibt es nicht.' },
  'Status must be active, suspended or ended.': { vi: 'Không có trạng thái này.', de: 'Diesen Status gibt es nicht.' },
  'Severity must be info, success, warning, or error.': { vi: 'Không có mức độ này.', de: 'Diese Art gibt es nicht.' },
  'Only owners can invite admins.': { vi: 'Chỉ chủ sở hữu mới mời được quản trị viên.', de: 'Nur Eigentümer können Administratoren einladen.' },
  'Only the primary owner can invite owners.': { vi: 'Chỉ chủ sở hữu chính mới mời được chủ sở hữu.', de: 'Nur der Hauptinhaber kann Eigentümer einladen.' },
  'Only owners can manage owner or admin accounts.': { vi: 'Chỉ chủ sở hữu mới thay đổi được tài khoản của chủ sở hữu và quản trị viên.', de: 'Konten von Eigentümern und Administratoren können nur Eigentümer ändern.' },
  'Only the primary owner can manage owner accounts.': { vi: 'Chỉ chủ sở hữu chính mới thay đổi được tài khoản của chủ sở hữu.', de: 'Konten von Eigentümern kann nur der Hauptinhaber ändern.' },
  'The primary owner account cannot be changed by another admin.': { vi: 'Người khác không thay đổi được tài khoản của chủ sở hữu chính.', de: 'Das Konto des Hauptinhabers kann niemand sonst ändern.' },
  'At least one active owner or admin is required.': { vi: 'Phải có ít nhất một chủ sở hữu hoặc quản trị viên đang hoạt động.', de: 'Mindestens ein Eigentümer oder Administrator muss aktiv bleiben.' },
  'You cannot demote your own owner account.': { vi: 'Bạn không thể hạ vai trò của chính mình.', de: 'Sie können sich nicht selbst herabstufen.' },
  'You cannot remove your own admin access.': { vi: 'Bạn không thể bỏ quyền quản trị của chính mình.', de: 'Sie können sich die Rechte als Administrator nicht selbst nehmen.' },
  'You cannot suspend or end your own account.': { vi: 'Bạn không thể tạm ngưng hoặc kết thúc tài khoản của chính mình.', de: 'Sie können Ihr eigenes Konto nicht sperren oder beenden.' },
  'You cannot manage sessions for this account.': { vi: 'Bạn không thay đổi được các lần đăng nhập của tài khoản này.', de: 'Sie können die Anmeldungen dieses Kontos nicht verwalten.' },
  'You cannot change your own session policy or revoke your own sessions here.': { vi: 'Bạn không thể đổi các lần đăng nhập của chính mình ở đây.', de: 'Ihre eigenen Anmeldungen können Sie hier nicht ändern.' },
  'Invite not found.': { vi: 'Không tìm thấy lời mời này.', de: 'Diese Einladung wurde nicht gefunden.' },
  'Accepted invites cannot be revoked.': { vi: 'Không thể thu hồi lời mời đã được chấp nhận.', de: 'Eine angenommene Einladung lässt sich nicht widerrufen.' },
};

const patterns: Array<[RegExp, Pair]> = [
  [/^String should have at least (\d+) characters?$/, { vi: 'Cần ít nhất $1 ký tự.', de: 'Mindestens $1 Zeichen.' }],
  [/^String should have at most (\d+) characters?$/, { vi: 'Tối đa $1 ký tự.', de: 'Höchstens $1 Zeichen.' }],
  [/^value is not a valid email address: .+$/, { vi: 'Địa chỉ email này không đúng.', de: 'Diese E-Mail-Adresse ist nicht gültig.' }],
  [/^expires_in_days must be between 1 and (\d+)\.$/, { vi: 'Thời hạn phải từ 1 đến $1 ngày.', de: 'Die Gültigkeit muss zwischen 1 und $1 Tagen liegen.' }],
];

export function messageIn(lang: LangCode, message: string): string {
  const plain = message.replace(/^Value error, /, '');
  if (lang === 'en') return plain;
  const own = exact[plain];
  if (own) return own[lang];
  for (const [pattern, texts] of patterns) if (pattern.test(plain)) return plain.replace(pattern, texts[lang]);
  return plain;
}
