// Messages in English from the server (backend/abcxyz.py, abcxyz_library.py) and from the check of a file
// (operartis-security.js, domain/source.ts), in the other two languages. An unknown message is shown as it came.
import type { LangCode } from '../../../app-shared/hooks';

type Pair = { vi: string; de: string };
const exact: Record<string, Pair> = {
  'The file is empty.': { vi: 'Tệp trống.', de: 'Die Datei ist leer.' },
  'The file needs a header row and at least one data row.': { vi: 'Tệp cần một dòng tiêu đề và ít nhất một dòng dữ liệu.', de: 'Die Datei braucht eine Kopfzeile und mindestens eine Datenzeile.' },
  'The file could not be read as an Excel workbook.': { vi: 'Không thể đọc tệp như một tệp Excel.', de: 'Die Datei konnte nicht als Excel-Datei gelesen werden.' },
  'The file is larger than 10 MB.': { vi: 'Tệp lớn hơn 10 MB.', de: 'Die Datei ist größer als 10 MB.' },
  'Save .xlsx or .csv files.': { vi: 'Hãy lưu tệp .xlsx hoặc .csv.', de: 'Speichern Sie .xlsx- oder .csv-Dateien.' },
  'Column mapping is too large.': { vi: 'Có quá nhiều cột được chọn.', de: 'Es sind zu viele Spalten gewählt.' },
  'Invalid column mapping.': { vi: 'Các cột được chọn không hợp lệ.', de: 'Die Spaltenauswahl ist ungültig.' },
  'Choose at least one demand period column.': { vi: 'Hãy chọn ít nhất một cột kỳ.', de: 'Wählen Sie mindestens eine Periodenspalte.' },
  'The column mapping does not match the file.': { vi: 'Các cột được chọn không khớp với tệp.', de: 'Die Spaltenauswahl passt nicht zur Datei.' },
  'The item, unit value and period columns must all be different.': { vi: 'Cột mặt hàng, cột đơn giá và các cột kỳ phải khác nhau.', de: 'Artikel-, Stückwert- und Periodenspalten müssen verschieden sein.' },
  'Dataset not found.': { vi: 'Không tìm thấy bộ dữ liệu.', de: 'Der Datensatz wurde nicht gefunden.' },
  'Template not found.': { vi: 'Không tìm thấy mẫu.', de: 'Die Vorlage wurde nicht gefunden.' },
  'Enter a dataset name.': { vi: 'Hãy nhập tên bộ dữ liệu.', de: 'Geben Sie einen Namen für den Datensatz ein.' },
  'Your dataset library has reached its 100 MB limit. Delete an unused dataset first.': { vi: 'Thư viện của bạn đã đạt giới hạn 100 MB. Hãy xóa một bộ dữ liệu không dùng trước.', de: 'Ihre Bibliothek hat die Grenze von 100 MB erreicht. Löschen Sie zuerst einen nicht genutzten Datensatz.' },
  'No headers supplied.': { vi: 'Thiếu dòng tiêu đề.', de: 'Es fehlt die Kopfzeile.' },
  'No data rows supplied.': { vi: 'Thiếu các dòng dữ liệu.', de: 'Es fehlen die Datenzeilen.' },
  'SKU column was not found in the uploaded data.': { vi: 'Không tìm thấy cột mặt hàng trong dữ liệu.', de: 'Die Artikelspalte wurde in den Daten nicht gefunden.' },
  'Cost/value column was not found in the uploaded data.': { vi: 'Không tìm thấy cột đơn giá trong dữ liệu.', de: 'Die Stückwertspalte wurde in den Daten nicht gefunden.' },
};
const patterns: Array<[RegExp, Pair]> = [
  [/^Unsupported file type\. Please upload: (.+)$/, { vi: 'Loại tệp này không dùng được. Hãy chọn: $1', de: 'Dieser Dateityp geht nicht. Wählen Sie: $1' }],
  [/^File is too large\. Maximum upload size is (\d+) MB\.$/, { vi: 'Tệp quá lớn, tối đa $1 MB.', de: 'Die Datei ist zu groß, höchstens $1 MB.' }],
  [/^Workbook has too many sheets\. Maximum allowed is (\d+)\.$/, { vi: 'Tệp có quá nhiều trang tính, tối đa $1.', de: 'Die Datei hat zu viele Blätter, höchstens $1.' }],
  [/^Sheet "(.+)" has too many rows\. Maximum allowed is (\d+)\.$/, { vi: 'Trang tính “$1” có quá nhiều dòng, tối đa $2.', de: 'Das Blatt „$1“ hat zu viele Zeilen, höchstens $2.' }],
  [/^The file has more than (\d+) columns\.$/, { vi: 'Tệp có hơn $1 cột.', de: 'Die Datei hat mehr als $1 Spalten.' }],
  [/^A library can contain up to (\d+) datasets\.$/, { vi: 'Thư viện có thể chứa tối đa $1 bộ dữ liệu.', de: 'Eine Bibliothek fasst höchstens $1 Datensätze.' }],
  [/^Each dataset can contain up to (\d+) versions\.$/, { vi: 'Mỗi bộ dữ liệu có tối đa $1 phiên bản.', de: 'Ein Datensatz fasst höchstens $1 Versionen.' }],
  [/^ABC-XYZ analysis failed: ([\s\S]*)$/, { vi: 'Phân tích không thành công: $1', de: 'Die Analyse ist fehlgeschlagen: $1' }],
  [/^Demand columns were not found: (.+)$/, { vi: 'Không tìm thấy các cột kỳ: $1', de: 'Diese Periodenspalten wurden nicht gefunden: $1' }],
];

export function messageIn(lang: LangCode, message: string): string {
  if (lang === 'en') return message;
  if (exact[message]) return exact[message][lang];
  for (const [pattern, texts] of patterns) if (pattern.test(message)) return message.replace(pattern, texts[lang]);
  return message;
}
