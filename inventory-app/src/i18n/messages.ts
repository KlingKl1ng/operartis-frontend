// Messages in English from the server (backend/inventory_*.py) and from the check of a file (operartis-security.js),
// in the other two languages. An unknown message is shown as it came.
import type { LangCode } from '../../../app-shared/hooks';

type Pair = { vi: string; de: string };
const exact: Record<string, Pair> = {
  // The forecast and the figures of a product.
  'The lead time must be a number of days.': { vi: 'Thời gian giao hàng phải là một số ngày.', de: 'Die Lieferzeit muss eine Anzahl von Tagen sein.' },
  'The review period must be at least 1 day.': { vi: 'Kỳ kiểm kho phải ít nhất 1 ngày.', de: 'Die Überprüfungsperiode muss mindestens 1 Tag sein.' },
  'The target service level must be above 50% and below 100%, given as a share (0.95 for 95%).': { vi: 'Mục tiêu dịch vụ phải trên 50% và dưới 100%.', de: 'Das Serviceziel muss über 50 % und unter 100 % liegen.' },
  'The starting stock must be a number of zero or more.': { vi: 'Tồn kho phải là số không âm.', de: 'Der Bestand muss null oder größer sein.' },
  'The minimum order quantity must be a number of zero or more.': { vi: 'Số lượng đặt tối thiểu phải là số không âm.', de: 'Die Mindestmenge muss null oder größer sein.' },
  'The order interval must be at least one review.': { vi: 'Kỳ đặt hàng phải ít nhất bằng một lần kiểm kho.', de: 'Der Bestellzyklus muss mindestens eine Prüfung umfassen.' },
  'The order quantity must be above zero.': { vi: 'Số lượng đặt phải lớn hơn 0.', de: 'Die Bestellmenge muss größer als null sein.' },
  'The backorders must be a number of zero or more.': { vi: 'Nợ đơn phải là số không âm.', de: 'Der Rückstand muss null oder größer sein.' },
  'The safety factor must be a number.': { vi: 'Hệ số an toàn phải là một số.', de: 'Der Sicherheitsfaktor muss eine Zahl sein.' },
  'The forecast spread is negative: P90 is below P50.': { vi: 'Độ phân tán của dự báo bị âm: P90 thấp hơn P50.', de: 'Die Streuung der Prognose ist negativ: P90 liegt unter P50.' },
  'The error paths of the forecast run cannot be read.': { vi: 'Không đọc được các chuỗi sai số của lần chạy dự báo.', de: 'Die Fehlerpfade des Prognoselaufs lassen sich nicht lesen.' },
  'The ratio paths of the forecast run cannot be read.': { vi: 'Không đọc được các chuỗi tỷ lệ của lần chạy dự báo.', de: 'Die Verhältnispfade des Prognoselaufs lassen sich nicht lesen.' },
  'The forecast is empty.': { vi: 'Dự báo trống.', de: 'Die Prognose ist leer.' },
  'The forecast dates must be in ascending order, each date once.': { vi: 'Các ngày dự báo phải tăng dần, mỗi ngày một lần.', de: 'Die Prognosedaten müssen aufsteigend sein, jedes Datum einmal.' },
  'Open orders need a forecast with dates that can be read.': { vi: 'Để tính các đơn đang về, dự báo cần có ngày đọc được.', de: 'Für offene Bestellungen braucht die Prognose lesbare Daten.' },
  'The forecast has a missing or unusable value.': { vi: 'Dự báo có giá trị thiếu hoặc không dùng được.', de: 'In der Prognose fehlt ein Wert oder er ist nicht verwendbar.' },
  'This policy was calculated from a forecast run that has changed or is gone. Optimize again.': { vi: 'Chính sách này được tính từ một lần chạy dự báo đã thay đổi hoặc không còn. Hãy tối ưu lại.', de: 'Diese Politik stammt aus einem Prognoselauf, der sich geändert hat oder nicht mehr vorhanden ist. Optimieren Sie neu.' },
  'This forecast allows negative values. The inventory optimizer needs a demand forecast that is never below zero.': { vi: 'Dự báo này cho phép giá trị âm. Để tối ưu tồn kho, dự báo nhu cầu không được thấp hơn 0.', de: 'Diese Prognose lässt negative Werte zu. Für die Bestandsoptimierung darf die Nachfrageprognose nie unter null liegen.' },
  'The quantity of an open order must be above zero.': { vi: 'Số lượng của đơn đang về phải lớn hơn 0.', de: 'Die Menge einer offenen Bestellung muss größer als null sein.' },
  'Lead-time probabilities must be numbers of zero or more.': { vi: 'Xác suất của thời gian giao hàng phải là số không âm.', de: 'Die Wahrscheinlichkeiten der Lieferzeit müssen null oder größer sein.' },
  'The average of a Poisson lead time must be above zero.': { vi: 'Trung bình của thời gian giao hàng Poisson phải lớn hơn 0.', de: 'Der Mittelwert einer Poisson-Lieferzeit muss größer als null sein.' },
  'A binomial lead time needs at least 1 trial and a probability between 0 and 1.': { vi: 'Thời gian giao hàng nhị thức cần ít nhất 1 phép thử và xác suất từ 0 đến 1.', de: 'Eine binomiale Lieferzeit braucht mindestens 1 Versuch und eine Wahrscheinlichkeit zwischen 0 und 1.' },
  'The shortest lead time is longer than the longest.': { vi: 'Thời gian giao ngắn nhất lại dài hơn thời gian giao dài nhất.', de: 'Die kürzeste Lieferzeit ist länger als die längste.' },
  "The forecast run has no figure for this product's forecast error.": { vi: 'Lần chạy dự báo không có số liệu về sai số dự báo của sản phẩm này.', de: 'Der Prognoselauf enthält keine Angabe zum Prognosefehler dieses Produkts.' },
  'Quarterly and yearly forecasts are spread evenly over the days of each period.': { vi: 'Dự báo theo quý và theo năm được chia đều cho các ngày của mỗi kỳ.', de: 'Quartals- und Jahresprognosen werden gleichmäßig auf die Tage jeder Periode verteilt.' },
  'It has no products.': { vi: 'Lần chạy không có sản phẩm nào.', de: 'Er enthält keine Produkte.' },
  // The queue.
  'The inventory queue is full. Please try again shortly.': { vi: 'Hàng đợi đang đầy. Hãy thử lại sau ít phút.', de: 'Die Warteschlange ist voll. Bitte versuchen Sie es in Kürze noch einmal.' },
  'You already have inventory optimizations running or waiting. Wait for one to finish or cancel it.': { vi: 'Bạn đang có lần tối ưu khác đang chạy hoặc đang chờ. Hãy đợi một lần hoàn tất hoặc hủy nó.', de: 'Es laufen oder warten bereits Optimierungen von Ihnen. Warten Sie, bis eine fertig ist, oder brechen Sie sie ab.' },
  'Batch optimization failed': { vi: 'Lần tối ưu không thành công.', de: 'Die Optimierung ist fehlgeschlagen.' },
  'Optimization failed': { vi: 'Không thể tối ưu.', de: 'Die Optimierung ist fehlgeschlagen.' },
  'Job not found.': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  // The library.
  'Saved input not found': { vi: 'Không tìm thấy dữ liệu đã lưu.', de: 'Die gespeicherten Eingabedaten wurden nicht gefunden.' },
  'Input version not found': { vi: 'Không tìm thấy phiên bản này.', de: 'Diese Version wurde nicht gefunden.' },
  'Your inventory library is full (100 MB). Delete saved inputs you no longer need.': { vi: 'Thư viện của bạn đã đầy (100 MB). Hãy xóa dữ liệu không còn cần.', de: 'Ihre Bibliothek ist voll (100 MB). Löschen Sie Eingabedaten, die Sie nicht mehr brauchen.' },
  'This input is too large to save (10 MB). Use fewer products or a shorter forecast.': { vi: 'Dữ liệu quá lớn để lưu (10 MB). Hãy dùng ít sản phẩm hơn hoặc dự báo ngắn hơn.', de: 'Diese Eingabedaten sind zu groß zum Speichern (10 MB). Verwenden Sie weniger Produkte oder eine kürzere Prognose.' },
  'The products to optimize must be products of this version, each named once.': { vi: 'Các sản phẩm cần tối ưu phải thuộc phiên bản này, mỗi sản phẩm một lần.', de: 'Die Produkte müssen zu dieser Version gehören, jedes einmal genannt.' },
  'Optimization not found': { vi: 'Không tìm thấy lần tối ưu.', de: 'Die Optimierung wurde nicht gefunden.' },
  'Only a completed optimization can be saved': { vi: 'Chỉ có thể lưu lần tối ưu đã hoàn tất.', de: 'Nur eine abgeschlossene Optimierung lässt sich speichern.' },
  'This optimization was not started from this version': { vi: 'Lần tối ưu này không bắt đầu từ phiên bản này.', de: 'Diese Optimierung wurde nicht aus dieser Version gestartet.' },
  'Template not found': { vi: 'Không tìm thấy mẫu.', de: 'Die Vorlage wurde nicht gefunden.' },
  // The parameter sheet.
  'The file is too large (5 MB at most).': { vi: 'Tệp quá lớn (tối đa 5 MB).', de: 'Die Datei ist zu groß (höchstens 5 MB).' },
  'Upload the parameters as an .xlsx or .csv file.': { vi: 'Hãy tải tham số lên bằng tệp .xlsx hoặc .csv.', de: 'Laden Sie die Parameter als .xlsx- oder .csv-Datei hoch.' },
  'No product column found. The sheet needs a column named "SKU".': { vi: 'Không tìm thấy cột sản phẩm. Bảng cần một cột tên “SKU”.', de: 'Keine Produktspalte gefunden. Die Tabelle braucht eine Spalte mit dem Namen „SKU“.' },
  'The Excel file cannot be opened.': { vi: 'Không mở được tệp Excel.', de: 'Die Excel-Datei lässt sich nicht öffnen.' },
  'The CSV file must be saved as UTF-8.': { vi: 'Tệp CSV phải được lưu dạng UTF-8.', de: 'Die CSV-Datei muss als UTF-8 gespeichert sein.' },
  'This product has more than one row.': { vi: 'Sản phẩm này có nhiều hơn một dòng.', de: 'Dieses Produkt hat mehr als eine Zeile.' },
  'The policy must be rsS or rsq.': { vi: 'Chính sách phải là rsS hoặc rsq.', de: 'Die Politik muss rsS oder rsq sein.' },
  'The stock must be zero or more.': { vi: 'Tồn kho phải từ 0 trở lên.', de: 'Der Bestand muss null oder größer sein.' },
  'The lead time must be above zero days.': { vi: 'Thời gian giao hàng phải lớn hơn 0 ngày.', de: 'Die Lieferzeit muss größer als null Tage sein.' },
  'The minimum order quantity must be zero or more.': { vi: 'Số lượng đặt tối thiểu phải từ 0 trở lên.', de: 'Die Mindestmenge muss null oder größer sein.' },
  'The backorders must be zero or more.': { vi: 'Nợ đơn phải từ 0 trở lên.', de: 'Der Rückstand muss null oder größer sein.' },
  'The service level must be above 50% and below 100%.': { vi: 'Mức dịch vụ phải trên 50% và dưới 100%.', de: 'Das Servicelevel muss über 50 % und unter 100 % liegen.' },
  'The service measure must be alpha_c, alpha_p or beta.': { vi: 'Thước đo dịch vụ phải là alpha_c, alpha_p hoặc beta.', de: 'Das Servicemaß muss alpha_c, alpha_p oder beta sein.' },
};
const patterns: Array<[RegExp, Pair]> = [
  [/^The forecast has no demand value on (.+)\.$/, { vi: 'Dự báo thiếu nhu cầu vào $1.', de: 'In der Prognose fehlt die Nachfrage am $1.' }],
  [/^The forecast demand on (.+) is negative\.$/, { vi: 'Nhu cầu dự báo vào $1 bị âm.', de: 'Die Prognosenachfrage am $1 ist negativ.' }],
  [/^The forecast has no P90 value on (.+)\.$/, { vi: 'Dự báo thiếu giá trị P90 vào $1.', de: 'In der Prognose fehlt der P90-Wert am $1.' }],
  [/^P90 is below P50 on (.+) \((.+) against (.+)\); P90 is the high-demand boundary\.$/, { vi: 'P90 thấp hơn P50 vào $1 ($2 so với $3); P90 là cận trên của nhu cầu.', de: 'P90 liegt am $1 unter P50 ($2 gegenüber $3); P90 ist die Obergrenze der Nachfrage.' }],
  [/^The forecast spans (.+) days; the most the simulation takes is (.+)\.$/, { vi: 'Dự báo kéo dài $1 ngày; mô phỏng nhận tối đa $2 ngày.', de: 'Die Prognose umfasst $1 Tage; die Simulation nimmt höchstens $2.' }],
  [/^The arrival date of an open order cannot be read: (.*)\.$/, { vi: 'Không đọc được ngày về của một đơn: $1.', de: 'Das Ankunftsdatum einer offenen Bestellung ist nicht lesbar: $1.' }],
  [/^Lead-time probabilities must add up to 1; they add up to (.+)\.$/, { vi: 'Tổng xác suất của thời gian giao hàng phải bằng 1; hiện là $1.', de: 'Die Wahrscheinlichkeiten der Lieferzeit müssen 1 ergeben; sie ergeben $1.' }],
  [/^A (.+) forecast cannot be used; the optimizer takes daily, weekly or monthly forecasts\.$/, { vi: 'Không dùng được dự báo dạng $1; cần dự báo theo ngày, tuần hoặc tháng.', de: 'Eine Prognose mit der Frequenz $1 ist nicht verwendbar; nötig sind Tages-, Wochen- oder Monatsprognosen.' }],
  [/^This optimization is (.+), not completed\.$/, { vi: 'Lần tối ưu này chưa hoàn tất (trạng thái: $1).', de: 'Diese Optimierung ist nicht abgeschlossen (Status: $1).' }],
  [/^An input holds up to (\d+) products\.$/, { vi: 'Một bộ dữ liệu chứa tối đa $1 sản phẩm.', de: 'Eingabedaten fassen höchstens $1 Produkte.' }],
  [/^You can keep up to (\d+) saved inputs\. Delete one to save another\.$/, { vi: 'Bạn có thể giữ tối đa $1 bộ dữ liệu. Hãy xóa một bộ để lưu bộ khác.', de: 'Sie können höchstens $1 Eingabedaten speichern. Löschen Sie eine, um eine andere zu speichern.' }],
  [/^A saved input keeps up to (\d+) versions\. Save it as a new input instead\.$/, { vi: 'Mỗi bộ dữ liệu giữ tối đa $1 phiên bản. Hãy lưu thành dữ liệu mới.', de: 'Gespeicherte Eingabedaten fassen höchstens $1 Versionen. Speichern Sie sie als neue Eingabedaten.' }],
  [/^The review period must be a whole number from (\d+) to (\d+)\.$/, { vi: 'Kỳ kiểm kho phải là số nguyên từ $1 đến $2.', de: 'Die Überprüfungsperiode muss eine ganze Zahl von $1 bis $2 sein.' }],
  [/^The order interval must be a whole number from (\d+) to (\d+)\.$/, { vi: 'Kỳ đặt hàng phải là số nguyên từ $1 đến $2.', de: 'Der Bestellzyklus muss eine ganze Zahl von $1 bis $2 sein.' }],
  [/^The sheet has more than (\d+) rows\.$/, { vi: 'Bảng có hơn $1 dòng.', de: 'Die Tabelle hat mehr als $1 Zeilen.' }],
  [/^Unsupported file type\. Please upload: (.+)$/, { vi: 'Loại tệp này không dùng được. Hãy chọn: $1', de: 'Dieser Dateityp geht nicht. Wählen Sie: $1' }],
  [/^File is too large\. Maximum upload size is (\d+) MB\.$/, { vi: 'Tệp quá lớn, tối đa $1 MB.', de: 'Die Datei ist zu groß, höchstens $1 MB.' }],
  [/^Workbook has too many sheets\. Maximum allowed is (\d+)\.$/, { vi: 'Tệp có quá nhiều trang tính, tối đa $1.', de: 'Die Datei hat zu viele Blätter, höchstens $1.' }],
  [/^Sheet "(.+)" has too many rows\. Maximum allowed is (\d+)\.$/, { vi: 'Trang tính “$1” có quá nhiều dòng, tối đa $2.', de: 'Das Blatt „$1“ hat zu viele Zeilen, höchstens $2.' }],
];
/** Messages that carry another one at their end. */
const framed: Array<[RegExp, Pair]> = [
  [/^This forecast run has no product the optimizer can use\. ([\s\S]*)$/, { vi: 'Lần chạy dự báo này không có sản phẩm nào dùng được.', de: 'Dieser Prognoselauf enthält kein verwendbares Produkt.' }],
  [/^(?:Simulation|Monte Carlo|Optimization) Error: ([\s\S]*)$/, { vi: 'Không tính được.', de: 'Die Berechnung ist fehlgeschlagen.' }],
];

export function messageIn(lang: LangCode, message: string): string {
  if (lang === 'en') return message;
  if (exact[message]) return exact[message][lang];
  for (const [pattern, texts] of patterns) if (pattern.test(message)) return message.replace(pattern, texts[lang]);
  for (const [pattern, texts] of framed) { const found = pattern.exec(message); if (found) return `${texts[lang]} ${messageIn(lang, found[1])}`.trim(); }
  return message;
}
