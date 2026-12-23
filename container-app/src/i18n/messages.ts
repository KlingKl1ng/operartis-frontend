// Messages in English from the server (backend/container) and from the check of a file (operartis-security.js), in the
// other two languages. An unknown message is shown as it came. What can be wrong in a file comes with a code instead and
// is in the texts, under "file".
import type { LangCode } from '../../../app-shared/hooks';

type Pair = { vi: string; de: string; en?: string };

const exact: Record<string, Pair> = {
  // The run.
  'Container Optimization is not enabled.': { vi: 'Tối ưu hóa container chưa được bật.', de: 'Die Container-Optimierung ist nicht freigeschaltet.' },
  'Job not found.': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  'Job not found': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  'No goods are selected.': { vi: 'Chưa chọn hàng nào.', de: 'Keine Waren ausgewählt.' },
  'The load breaks a rule.': { vi: 'Phương án xếp vi phạm một điều kiện.', de: 'Die Beladung verletzt eine Regel.' },
  'The plan is not ready.': { vi: 'Phương án xếp chưa sẵn sàng.', de: 'Der Beladeplan ist noch nicht fertig.' },
  'Optimization failed': { vi: 'Không thể tối ưu.', de: 'Die Optimierung ist fehlgeschlagen.' },
  'interrupted: the server restarted during the run': { en: 'The server restarted during the run. Optimize again.', vi: 'Máy chủ khởi động lại khi đang tính. Hãy tối ưu lại.', de: 'Der Server wurde während der Berechnung neu gestartet. Optimieren Sie neu.' },
  // The data of a plan.
  'Every goods line needs its own id.': { vi: 'Mỗi dòng hàng cần một mã riêng.', de: 'Jede Warenzeile braucht eine eigene ID.' },
  'The last axle group must stand behind the front support.': { vi: 'Nhóm trục cuối phải nằm sau điểm đỡ phía trước.', de: 'Die letzte Achsgruppe muss hinter der vorderen Abstützung stehen.' },
  // The library.
  'Saved plan not found': { vi: 'Không tìm thấy kế hoạch đã lưu.', de: 'Der gespeicherte Plan wurde nicht gefunden.' },
  'Version not found': { vi: 'Không tìm thấy phiên bản này.', de: 'Diese Version wurde nicht gefunden.' },
  'Result not found': { vi: 'Không tìm thấy phương án xếp.', de: 'Der Beladeplan wurde nicht gefunden.' },
  'Your plan library is full (100 MB). Delete plans you no longer need.': { vi: 'Thư viện của bạn đã đầy (100 MB). Hãy xóa những kế hoạch không còn cần.', de: 'Ihre Bibliothek ist voll (100 MB). Löschen Sie Pläne, die Sie nicht mehr brauchen.' },
  'Only a finished, verified load plan can be saved': { vi: 'Chỉ có thể lưu phương án xếp đã hoàn tất và qua kiểm tra.', de: 'Nur ein fertiger, geprüfter Beladeplan lässt sich speichern.' },
  'This load plan was computed from other data than this version': { vi: 'Phương án xếp này được tính từ dữ liệu khác với phiên bản này.', de: 'Dieser Beladeplan stammt aus anderen Daten als diese Version.' },
};

const patterns: Array<[RegExp, Pair]> = [
  [/^The plan has (\d+) units; at most (\d+) can be planned at once\.$/, { vi: 'Kế hoạch có $1 kiện; mỗi lần lập được tối đa $2 kiện.', de: 'Der Plan hat $1 Packstücke; höchstens $2 lassen sich auf einmal planen.' }],
  [/^At most (\d+) boxes can be checked at once\.$/, { vi: 'Mỗi lần kiểm tra được tối đa $1 kiện.', de: 'Höchstens $1 Packstücke lassen sich auf einmal prüfen.' }],
  [/^A .+ vehicle needs the axle groups (.+)\.$/, { vi: 'Loại xe này cần các nhóm trục: $1.', de: 'Dieses Fahrzeug braucht die Achsgruppen: $1.' }],
  [/^The plan did not pass the check: (.+)$/, { vi: 'Phương án xếp không qua được kiểm tra: $1', de: 'Der Beladeplan hat die Prüfung nicht bestanden: $1' }],
  [/^You can keep up to (\d+) saved plans\. Delete one to save another\.$/, { vi: 'Bạn có thể giữ tối đa $1 kế hoạch. Hãy xóa một kế hoạch để lưu kế hoạch khác.', de: 'Sie können höchstens $1 Pläne speichern. Löschen Sie einen, um einen anderen zu speichern.' }],
  [/^A plan keeps up to (\d+) versions\. Save it as a new plan instead\.$/, { vi: 'Mỗi kế hoạch giữ tối đa $1 phiên bản. Hãy lưu thành kế hoạch mới.', de: 'Ein Plan fasst höchstens $1 Versionen. Speichern Sie ihn als neuen Plan.' }],
  // The check of a file on this page.
  [/^Unsupported file type\. Please upload: (.+)$/, { vi: 'Loại tệp này không dùng được. Hãy chọn: $1', de: 'Dieser Dateityp geht nicht. Wählen Sie: $1' }],
  [/^File is too large\. Maximum upload size is (\d+) MB\.$/, { vi: 'Tệp quá lớn, tối đa $1 MB.', de: 'Die Datei ist zu groß, höchstens $1 MB.' }],
];

export function messageIn(lang: LangCode, message: string): string {
  // The check of the data puts its own words before the message.
  const plain = message.replace(/^(?:body: )?Value error, /, '');
  const own = exact[plain];
  if (own) return own[lang] ?? plain;
  for (const [pattern, texts] of patterns) if (pattern.test(plain)) return texts[lang] ? plain.replace(pattern, texts[lang]) : plain;
  return plain;
}
