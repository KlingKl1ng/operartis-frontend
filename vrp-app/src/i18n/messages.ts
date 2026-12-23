// Messages in English from the server (backend/vrp) and from the check of a file (operartis-security.js), in the other
// two languages. An unknown message is shown as it came.
import type { LangCode } from '../../../app-shared/hooks';

/** `en` where the server's own words help nobody who plans routes. */
type Pair = { vi: string; de: string; en?: string };
type Rule = [RegExp, Pair];

const exact: Record<string, Pair> = {
  // The check of the data.
  'Select at least one customer to plan.': { vi: 'Hãy chọn ít nhất một khách hàng để lập kế hoạch.', de: 'Wählen Sie mindestens einen Kunden zum Einplanen.' },
  'Road reachability and individual time-window feasibility will be checked when solving.': { vi: 'Đường đi và khung giờ của từng khách sẽ được kiểm tra khi tối ưu.', de: 'Ob jeder Kunde über Straßen und in seinem Zeitfenster erreichbar ist, wird beim Optimieren geprüft.' },
  // Reading a file.
  'The uploaded file is not a readable XLSX workbook': { vi: 'Không đọc được tệp Excel này.', de: 'Diese Excel-Mappe ist nicht lesbar.' },
  'The uploaded scenario file is empty': { vi: 'Tệp trống.', de: 'Die Datei ist leer.' },
  'The uploaded scenario file exceeds the 10 MB limit': { vi: 'Tệp lớn hơn 10 MB.', de: 'Die Datei ist größer als 10 MB.' },
  'Use an .xlsx workbook or a .json scenario file': { vi: 'Hãy dùng tệp .xlsx hoặc tệp kịch bản .json.', de: 'Verwenden Sie eine .xlsx-Mappe oder ein Szenario als .json-Datei.' },
  // The run.
  'Vehicle Routing is not enabled.': { vi: 'Định tuyến phương tiện chưa được bật.', de: 'Die Fahrzeugroutenplanung ist nicht freigeschaltet.' },
  'Vehicle Routing is not enabled for this account.': { vi: 'Định tuyến phương tiện chưa được bật cho tài khoản này.', de: 'Die Fahrzeugroutenplanung ist für dieses Konto nicht freigeschaltet.' },
  'VRP job not found.': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  'Verified result is unavailable.': { vi: 'Không có kết quả đã kiểm tra.', de: 'Ein geprüftes Ergebnis liegt nicht vor.' },
  'VRP result is not ready for export.': { vi: 'Kế hoạch chưa sẵn sàng để xuất.', de: 'Der Plan ist noch nicht bereit für den Export.' },
  'Normalized scenario is unavailable.': { vi: 'Không còn dữ liệu của kế hoạch này.', de: 'Die Daten zu diesem Plan liegen nicht mehr vor.' },
  'Optimization failed': { vi: 'Không thể tối ưu.', de: 'Die Optimierung ist fehlgeschlagen.' },
  'VRP solver time limit was reached': { vi: 'Đã hết thời gian tính toán.', de: 'Die Rechenzeit ist abgelaufen.' },
  'interrupted: API process restarted before the in-process VRP job completed': { vi: 'Máy chủ khởi động lại khi đang tính. Hãy tối ưu lại.', de: 'Der Server wurde während der Berechnung neu gestartet. Optimieren Sie neu.' },
  'haversine routing is disabled': { vi: 'Khoảng cách đường chim bay đã bị tắt trên máy chủ.', de: 'Luftlinien-Entfernungen sind auf dem Server abgeschaltet.' },
  // The library.
  'Saved scenario not found': { vi: 'Không tìm thấy kịch bản đã lưu.', de: 'Das gespeicherte Szenario wurde nicht gefunden.' },
  'Your scenario library is full (100 MB). Delete scenarios you no longer need.': { vi: 'Thư viện của bạn đã đầy (100 MB). Hãy xóa những kịch bản không còn cần.', de: 'Ihre Bibliothek ist voll (100 MB). Löschen Sie Szenarien, die Sie nicht mehr brauchen.' },
  'Scenario version not found': { vi: 'Không tìm thấy phiên bản này.', de: 'Diese Version wurde nicht gefunden.' },
  'Solve job not found': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  'Only a completed, verified plan can be saved': { vi: 'Chỉ có thể lưu kế hoạch đã hoàn tất và qua kiểm tra.', de: 'Nur ein fertiger, geprüfter Plan lässt sich speichern.' },
  'This plan was solved from different data than this version': { vi: 'Kế hoạch này được lập từ dữ liệu khác với phiên bản này.', de: 'Dieser Plan stammt aus anderen Daten als diese Version.' },
  // The check of the plan.
  'The independent verifier rejected part of the solution.': { vi: 'Phép kiểm tra độc lập từ chối một phần của kế hoạch.', de: 'Die unabhängige Prüfung hat einen Teil des Plans abgelehnt.' },
  'The solution has a verification warning.': { vi: 'Phép kiểm tra có một lưu ý về kế hoạch.', de: 'Die Prüfung hat einen Hinweis zum Plan.' },
};

const patterns: Rule[] = [
  // The check of the data.
  [/^Duplicate (.+) ID: (.+)$/, { vi: 'Mã bị trùng: $2.', de: 'ID doppelt vergeben: $2.' }],
  [/^Depot (.+) references unknown vehicle type (.+)\.$/, { vi: 'Kho $1 nhắc đến loại xe không có: $2.', de: 'Depot $1 nennt einen unbekannten Fahrzeugtyp: $2.' }],
  [/^Vehicle type (.+) references unknown depot (.+)\.$/, { vi: 'Loại xe $1 nhắc đến kho không có: $2.', de: 'Fahrzeugtyp $1 nennt ein unbekanntes Depot: $2.' }],
  [/^Vehicle type (.+) has no enabled physical vehicle\.$/, { vi: 'Loại xe $1 không có xe nào sẵn sàng.', de: 'Für den Fahrzeugtyp $1 ist kein Fahrzeug verfügbar.' }],
  [/^Vehicle (.+) references unknown vehicle type (.+)\.$/, { vi: 'Xe $1 thuộc loại xe không có: $2.', de: 'Fahrzeug $1 hat einen unbekannten Typ: $2.' }],
  [/^Vehicle (.+) references unknown home depot (.+)\.$/, { vi: 'Xe $1 thuộc kho không có: $2.', de: 'Fahrzeug $1 hat ein unbekanntes Heimatdepot: $2.' }],
  [/^Vehicle (.+) is not compatible with home depot (.+)\.$/, { vi: 'Xe $1 không phù hợp với kho của mình ($2).', de: 'Fahrzeug $1 passt nicht zu seinem Heimatdepot $2.' }],
  [/^Vehicle (.+) shift must lie inside depot (.+) operating hours\.$/, { vi: 'Ca của xe $1 phải nằm trong giờ mở cửa của kho $2.', de: 'Die Schicht von Fahrzeug $1 muss innerhalb der Öffnungszeiten von Depot $2 liegen.' }],
  [/^Customer (.+) references unknown depot (.+)\.$/, { vi: 'Khách hàng $1 nhắc đến kho không có: $2.', de: 'Kunde $1 nennt ein unbekanntes Depot: $2.' }],
  [/^Customer (.+) references unknown vehicle type (.+)\.$/, { vi: 'Khách hàng $1 nhắc đến loại xe không có: $2.', de: 'Kunde $1 nennt einen unbekannten Fahrzeugtyp: $2.' }],
  [/^Customer (.+) demand exceeds every compatible vehicle capacity\.$/, { vi: 'Nhu cầu của khách hàng $1 vượt tải trọng của mọi xe phù hợp.', de: 'Der Bedarf von Kunde $1 übersteigt die Kapazität jedes passenden Fahrzeugs.' }],
  [/^Customer (.+) has no compatible depot and enabled vehicle\.$/, { vi: 'Khách hàng $1 không có kho và xe phù hợp nào đang sẵn sàng.', de: 'Für Kunde $1 gibt es kein passendes Depot mit verfügbarem Fahrzeug.' }],
  [/^Customer (.+) cannot be reached, served, and returned within its hard constraints\.$/, { vi: 'Không xe nào đến, phục vụ khách hàng $1 và về kho kịp giờ.', de: 'Kunde $1 lässt sich nicht rechtzeitig anfahren und bedienen, mit Rückkehr zum Depot.' }],
  // Reading a file.
  [/^Workbook is missing required sheets: (.+)$/, { vi: 'Tệp Excel thiếu các trang tính: $1.', de: 'In der Mappe fehlen die Blätter: $1.' }],
  [/^Workbook data does not match the VRP schema: ([\s\S]+)$/, { vi: 'Dữ liệu trong tệp Excel không đúng quy cách: $1', de: 'Die Daten der Mappe passen nicht zum erwarteten Aufbau: $1' }],
  [/^The uploaded JSON scenario is invalid: ([\s\S]+)$/, { vi: 'Kịch bản JSON không hợp lệ: $1', de: 'Das JSON-Szenario ist ungültig: $1' }],
  [/^(.+) is required$/, { vi: 'Thiếu giá trị: $1.', de: 'Es fehlt: $1.' }],
  [/^(.+) must be a number$/, { vi: 'Phải là một số: $1.', de: 'Muss eine Zahl sein: $1.' }],
  [/^(.+) must be TRUE or FALSE$/, { vi: 'Phải là TRUE hoặc FALSE: $1.', de: 'Muss TRUE oder FALSE sein: $1.' }],
  [/^(.+) must use HH:MM or HH:MM:SS$/, { vi: 'Phải viết theo dạng HH:MM: $1.', de: 'Muss als HH:MM geschrieben sein: $1.' }],
  [/^(.+) is outside the supported planning horizon$/, { vi: 'Nằm ngoài khoảng thời gian lập kế hoạch (48 giờ): $1.', de: 'Liegt außerhalb des Planungszeitraums von 48 Stunden: $1.' }],
  [/^(.+) must use YYYY-MM-DD$/, { vi: 'Phải viết theo dạng YYYY-MM-DD: $1.', de: 'Muss als YYYY-MM-DD geschrieben sein: $1.' }],
  [/^Unknown scenario template: (.+)$/, { vi: 'Không tìm thấy ví dụ này.', de: 'Dieses Beispiel wurde nicht gefunden.' }],
  // The library.
  [/^You can keep up to (\d+) saved scenarios\. Delete one to save another\.$/, { vi: 'Bạn có thể giữ tối đa $1 kịch bản. Hãy xóa một kịch bản để lưu kịch bản khác.', de: 'Sie können höchstens $1 Szenarien speichern. Löschen Sie eines, um ein anderes zu speichern.' }],
  [/^A scenario keeps up to (\d+) versions\. Save it as a new scenario instead\.$/, { vi: 'Mỗi kịch bản giữ tối đa $1 phiên bản. Hãy lưu thành kịch bản mới.', de: 'Ein Szenario fasst höchstens $1 Versionen. Speichern Sie es als neues Szenario.' }],
  // The roads. The public road service takes 100 places in one request and refuses more.
  [/^OSRM request failed: HTTP Error 400.*$/s, {
    en: 'The road service refused the request, most likely because there are too many places. It may take only 100 at once, depots and customers together.',
    vi: 'Dịch vụ bản đồ đường từ chối yêu cầu, nhiều khả năng vì có quá nhiều địa điểm. Mỗi lần có thể chỉ nhận 100 địa điểm, tính cả kho và khách hàng.',
    de: 'Der Straßendienst hat die Anfrage abgelehnt, wahrscheinlich wegen zu vieler Orte. Er nimmt womöglich nur 100 auf einmal an, Depots und Kunden zusammen.',
  }],
  [/^OSRM (?:request failed|returned|table response).*$/s, { en: 'The road service did not answer properly. Try again in a few minutes.', vi: 'Dịch vụ bản đồ đường không trả lời đúng. Hãy thử lại sau ít phút.', de: 'Der Straßendienst hat nicht richtig geantwortet. Versuchen Sie es in ein paar Minuten noch einmal.' }],
  [/^(?:OSRM_BASE_URL is required|no road-network matrix provider).*$/is, { vi: 'Máy chủ chưa có dịch vụ bản đồ đường.', de: 'Auf dem Server ist kein Straßendienst eingerichtet.' }],
  // The check of the plan.
  [/^Unknown unserved customer (.+)\.$/, { vi: 'Kế hoạch nhắc đến khách hàng không có: $1.', de: 'Der Plan nennt einen unbekannten Kunden: $1.' }],
  [/^Unserved customer (.+) has no reason code\.$/, { vi: 'Khách hàng $1 không được phục vụ mà không có lý do.', de: 'Für den nicht bedienten Kunden $1 fehlt der Grund.' }],
  [/^Unknown physical vehicle (.+)\.$/, { vi: 'Kế hoạch dùng xe không có: $1.', de: 'Der Plan nutzt ein unbekanntes Fahrzeug: $1.' }],
  [/^Vehicle (.+) appears more than once\.$/, { vi: 'Xe $1 xuất hiện nhiều hơn một lần.', de: 'Fahrzeug $1 kommt mehr als einmal vor.' }],
  [/^Disabled vehicle (.+) was used\.$/, { vi: 'Kế hoạch dùng xe $1, dù xe không sẵn sàng.', de: 'Der Plan nutzt Fahrzeug $1, obwohl es nicht verfügbar ist.' }],
  [/^Vehicle (.+) has the wrong type in the result\.$/, { vi: 'Xe $1 có sai loại xe trong kế hoạch.', de: 'Fahrzeug $1 hat im Plan den falschen Typ.' }],
  [/^Vehicle (.+) has the wrong home depot in the result\.$/, { vi: 'Xe $1 có sai kho trong kế hoạch.', de: 'Fahrzeug $1 hat im Plan das falsche Heimatdepot.' }],
  [/^Vehicle result (.+) has no trips\.$/, { vi: 'Xe $1 không có chuyến nào.', de: 'Fahrzeug $1 hat keine Fahrt.' }],
  [/^Vehicle (.+) trips overlap or omit reload time\.$/, { vi: 'Các chuyến của xe $1 chồng lên nhau hoặc thiếu thời gian lấy hàng.', de: 'Die Fahrten von Fahrzeug $1 überschneiden sich oder lassen keine Zeit zum Nachladen.' }],
  [/^Trip (.+) does not use vehicle (.+)'s home depot\.$/, { vi: 'Chuyến $1 không xuất phát từ kho của xe $2.', de: 'Fahrt $1 nutzt nicht das Heimatdepot von Fahrzeug $2.' }],
  [/^Trip (.+) lies outside vehicle (.+)'s shift\.$/, { vi: 'Chuyến $1 nằm ngoài ca của xe $2.', de: 'Fahrt $1 liegt außerhalb der Schicht von Fahrzeug $2.' }],
  [/^Trip (.+) lies outside depot operating hours\.$/, { vi: 'Chuyến $1 nằm ngoài giờ mở cửa của kho.', de: 'Fahrt $1 liegt außerhalb der Öffnungszeiten des Depots.' }],
  [/^Trip (.+) exceeds vehicle capacity\.$/, { vi: 'Chuyến $1 vượt tải trọng của xe.', de: 'Fahrt $1 übersteigt die Kapazität des Fahrzeugs.' }],
  [/^Trip (.+) (?:references unknown|has|stop sequence).*$/, { vi: 'Số liệu của chuyến $1 không khớp.', de: 'Die Angaben zu Fahrt $1 stimmen nicht.' }],
  [/^Customer (.+) is incompatible with its depot or vehicle\.$/, { vi: 'Khách hàng $1 không phù hợp với kho hoặc xe được giao.', de: 'Kunde $1 passt nicht zu seinem Depot oder Fahrzeug.' }],
  [/^Customer (.+) is served after its hard time window\.$/, { vi: 'Khách hàng $1 được phục vụ sau khung giờ.', de: 'Kunde $1 wird nach seinem Zeitfenster bedient.' }],
  [/^Customer (.+) is neither served nor unserved\.$/, { vi: 'Khách hàng $1 không có trong kế hoạch.', de: 'Kunde $1 fehlt im Plan.' }],
  [/^Customer (.+) appears (\d+) times\.$/, { vi: 'Khách hàng $1 xuất hiện $2 lần.', de: 'Kunde $1 kommt $2-mal vor.' }],
  [/^Stop (.+) has an incorrect .+\.$/, { vi: 'Giờ hoặc tải trọng tại điểm dừng $1 không khớp.', de: 'Zeit oder Ladung am Stopp $1 stimmt nicht.' }],
  [/^Road arc (.+) -> (.+) is unreachable\.$/, { vi: 'Không có đường từ $1 đến $2.', de: 'Von $1 nach $2 führt keine Straße.' }],
  [/^Solution status should be .+\.$/, { vi: 'Trạng thái của kế hoạch không đúng.', de: 'Der Status des Plans stimmt nicht.' }],
  [/^Objective component .+ is incorrect\.$/, { vi: 'Chi phí của kế hoạch không khớp khi tính lại.', de: 'Die Kosten des Plans stimmen beim Nachrechnen nicht.' }],
  // The check of a file on this page.
  [/^Unsupported file type\. Please upload: (.+)$/, { vi: 'Loại tệp này không dùng được. Hãy chọn: $1', de: 'Dieser Dateityp geht nicht. Wählen Sie: $1' }],
  [/^File is too large\. Maximum upload size is (\d+) MB\.$/, { vi: 'Tệp quá lớn, tối đa $1 MB.', de: 'Die Datei ist zu groß, höchstens $1 MB.' }],
];

/** Messages that carry another one at their end. */
const framed: Array<[RegExp, Pair & { en: string }]> = [
  [/^Scenario failed road-network validation: ([\s\S]*)$/, { en: '', vi: '', de: '' }],
  [/^solver_timeout: ([\s\S]*)$/, { en: '', vi: '', de: '' }],
  [/^matrix_provider_error: ([\s\S]*)$/, { en: 'The driving times could not be found.', vi: 'Không tra được thời gian lái xe.', de: 'Die Fahrzeiten ließen sich nicht ermitteln.' }],
  [/^Independent VRP verification failed: ([\s\S]*)$/, { en: 'The plan did not pass its check:', vi: 'Kế hoạch không qua được kiểm tra:', de: 'Der Plan hat die Prüfung nicht bestanden:' }],
];

const SHOWN = 4;
const more: Record<LangCode, (count: number) => string> = { en: (count) => `and ${count} more`, vi: (count) => `và ${count} lỗi khác`, de: (count) => `und ${count} weitere` };
/**
 * The check of a file's structure answers with a report for programmers: a line for each field, then its problem and a
 * web address. The fields and their problems are what a user can work with, and the first few of them are enough.
 */
export function fieldsIn(lang: LangCode, report: string): string {
  const found = [...report.matchAll(/^(\S[^\n]*)\n[ \t]+([^\n]+?) \[type=/gm)].map(([, field, problem]) => `${field}: ${problem}`);
  if (!found.length) return report;
  return `${found.slice(0, SHOWN).join('; ')}${found.length > SHOWN ? `; ${more[lang](found.length - SHOWN)}` : ''}.`;
}

export function messageIn(lang: LangCode, message: string): string {
  if (/validation errors? for /.test(message)) {
    const [frame, report] = message.split(/(?<=^[^:\n]+: )/);
    if (report) return messageIn(lang, frame + fieldsIn(lang, report));
  }
  for (const [pattern, texts] of framed) {
    const found = pattern.exec(message);
    // Several findings may follow one another, joined by "; ".
    if (found) return [texts[lang], ...found[1].split('; ').map((part) => messageIn(lang, part))].filter(Boolean).join(' ');
  }
  const own = exact[message]?.[lang];
  if (own) return own;
  for (const [pattern, texts] of patterns) if (pattern.test(message)) return texts[lang] ? message.replace(pattern, texts[lang]) : message;
  return message;
}
