// Messages in English from the server (backend/surgery, and backend/workforce for the theatre staff demand) and from the
// check of a file (operartis-security.js), in the other two languages. An unknown message is shown as it came.
import type { LangCode } from '../../../app-shared/hooks';

type Pair = { vi: string; de: string };

const exact: Record<string, Pair> = {
  // The run.
  'Surgery Scheduling is not enabled.': { vi: 'Lập lịch phẫu thuật chưa được bật.', de: 'Die OP-Planung ist nicht freigeschaltet.' },
  'Surgery Scheduling is not enabled for this account.': { vi: 'Lập lịch phẫu thuật chưa được bật cho tài khoản này.', de: 'Die OP-Planung ist für dieses Konto nicht freigeschaltet.' },
  'Workforce Scheduling is not enabled.': { vi: 'Điều phối nhân sự chưa được bật.', de: 'Die Personaleinsatzplanung ist nicht freigeschaltet.' },
  'Workforce Scheduling is not enabled for this account.': { vi: 'Điều phối nhân sự chưa được bật cho tài khoản này.', de: 'Die Personaleinsatzplanung ist für dieses Konto nicht freigeschaltet.' },
  'Job not found.': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  'Unknown template.': { vi: 'Không có ví dụ này.', de: 'Dieses Beispiel gibt es nicht.' },
  'The planning queue is full. Please try again shortly.': { vi: 'Hàng chờ lập lịch đã đầy. Hãy thử lại sau ít phút.', de: 'Die Warteschlange ist voll. Bitte versuchen Sie es gleich noch einmal.' },
  'You already have plans running or waiting. Wait for one to finish or cancel it.': { vi: 'Bạn đang có lịch mổ đang lập hoặc đang chờ. Hãy đợi một lịch hoàn tất hoặc dừng nó.', de: 'Es laufen oder warten bereits Pläne von Ihnen. Warten Sie, bis einer fertig ist, oder stoppen Sie ihn.' },
  'The planning was interrupted by a server restart. Please run it again.': { vi: 'Máy chủ khởi động lại khi đang lập lịch. Hãy lập lại.', de: 'Der Server wurde während der Planung neu gestartet. Bitte planen Sie neu.' },
  'The planning was cancelled': { vi: 'Đã dừng lập lịch.', de: 'Die Planung wurde gestoppt.' },
  // The library.
  'Saved input not found': { vi: 'Không tìm thấy dữ liệu đã lưu.', de: 'Die gespeicherte Eingabe wurde nicht gefunden.' },
  'Version not found': { vi: 'Không tìm thấy phiên bản này.', de: 'Diese Version wurde nicht gefunden.' },
  'A plan is kept only with an input that passes the input check': { vi: 'Lịch mổ chỉ được lưu cùng dữ liệu đã qua kiểm tra.', de: 'Ein Plan wird nur mit einer Eingabe gespeichert, die die Prüfung besteht.' },
  'This plan names a case that is not part of this version': { vi: 'Lịch mổ này có một ca không thuộc phiên bản này.', de: 'Dieser Plan nennt einen Fall, der nicht zu dieser Version gehört.' },
  // The roster from Workforce Scheduling.
  'Saved roster not found.': { vi: 'Không tìm thấy lịch trực đã lưu.', de: 'Der gespeicherte Dienstplan wurde nicht gefunden.' },
  'This roster has no ward.': { vi: 'Lịch trực này không có khoa nào.', de: 'Dieser Dienstplan hat keine Station.' },
  'A team role is listed twice.': { vi: 'Một vai trò của kíp mổ bị liệt kê hai lần.', de: 'Eine Teamrolle steht doppelt in der Liste.' },
  'Choose a Workforce roster and the team of one room first.': { vi: 'Hãy chọn lịch trực và kíp của một phòng mổ trước.', de: 'Wählen Sie zuerst einen Dienstplan und das Team eines Saals.' },
  // A file.
  'The file is empty': { vi: 'Tệp trống.', de: 'Die Datei ist leer.' },
  'The file is not a readable Excel workbook (.xlsx)': { vi: 'Tệp này không phải tệp Excel (.xlsx) đọc được.', de: 'Die Datei ist keine lesbare Excel-Mappe (.xlsx).' },
  'Use the Excel template (.xlsx) or a .json file': { vi: 'Hãy dùng mẫu Excel (.xlsx) hoặc tệp .json.', de: 'Verwenden Sie die Excel-Vorlage (.xlsx) oder eine .json-Datei.' },
  // What is wrong with a value in a file.
  'is empty': { vi: 'đang trống', de: 'ist leer' },
  'use either weekdays or dates, not both': { vi: 'hãy dùng thứ trong tuần hoặc ngày cụ thể, không dùng cả hai', de: 'verwenden Sie Wochentage oder Daten, nicht beides' },
  'is empty, but the case has a planned room or is locked': { vi: 'đang trống, nhưng ca đã có phòng mổ hoặc đã khóa', de: 'ist leer, der Fall hat aber einen geplanten Saal oder ist fixiert' },
  'write weekdays such as Mon, Wed, Fri, not dates': { vi: 'hãy ghi thứ trong tuần như Mon, Wed, Fri, không ghi ngày', de: 'geben Sie Wochentage wie Mon, Wed, Fri an, keine Daten' },
  'Field required': { vi: 'thiếu giá trị', de: 'Angabe fehlt' },
  'Extra inputs are not permitted': { vi: 'mục này không được dùng', de: 'dieses Feld gibt es nicht' },
  // What is wrong with the data itself.
  'give either dates or weekdays': { vi: 'hãy nêu ngày cụ thể hoặc thứ trong tuần', de: 'geben Sie Daten oder Wochentage an' },
  'weekdays run from 0 (Monday) to 6 (Sunday)': { vi: 'thứ trong tuần đi từ 0 (thứ Hai) đến 6 (Chủ nhật)', de: 'Wochentage gehen von 0 (Montag) bis 6 (Sonntag)' },
  'a session must end after it starts': { vi: 'buổi mổ phải kết thúc sau khi bắt đầu', de: 'eine Sitzung muss nach ihrem Beginn enden' },
  'a closure must end on or after its first day': { vi: 'ngày đóng phòng không được kết thúc trước ngày đầu tiên', de: 'eine Sperrung darf nicht vor ihrem ersten Tag enden' },
  'a team limit must end after it starts': { vi: 'giới hạn kíp mổ phải kết thúc sau khi bắt đầu', de: 'eine Teamgrenze muss nach ihrem Beginn enden' },
  'a locked case needs its planned date and room': { vi: 'ca đã khóa cần có ngày và phòng mổ', de: 'ein fixierter Fall braucht seinen Termin und seinen Saal' },
  // The check of the input.
  'The urgency classes are not listed from most to least urgent: a later class has a higher weight than an earlier one.': { vi: 'Các mức độ khẩn không được xếp từ khẩn nhất đến ít khẩn nhất: một mức đứng sau có trọng số cao hơn mức đứng trước.', de: 'Die Dringlichkeitsklassen stehen nicht von der höchsten zur niedrigsten: Eine spätere Klasse hat ein höheres Gewicht als eine frühere.' },
  'No beds are given, so the plan does not look at ICU or ward beds.': { vi: 'Chưa có số giường, nên lịch mổ không xét đến giường ICU hay giường khoa.', de: 'Es sind keine Betten angegeben, der Plan achtet daher nicht auf Intensiv- oder Stationsbetten.' },
  // Why a session is closed to a case.
  'the room has no such session on that day': { vi: 'phòng không có buổi mổ đó trong ngày này', de: 'der Saal hat an diesem Tag keine solche Sitzung' },
  'the day is before the case is ready': { vi: 'ngày này trước khi ca sẵn sàng', de: 'der Tag liegt, bevor der Fall bereit ist' },
  'the room is not open to the case\'s specialty on that day': { vi: 'phòng không dành cho chuyên khoa của ca trong ngày này', de: 'der Saal ist an diesem Tag nicht für das Fachgebiet des Falls offen' },
  'the room lacks equipment the case needs': { vi: 'phòng thiếu thiết bị mà ca cần', de: 'dem Saal fehlt Ausstattung, die der Fall braucht' },
  'the case may not be done in that room': { vi: 'ca không được mổ ở phòng này', de: 'der Fall darf nicht in diesem Saal operiert werden' },
  'the session is too short for it, together with the locked cases before it': { vi: 'buổi mổ quá ngắn cho ca này cùng các ca đã khóa trước đó', de: 'die Sitzung ist zusammen mit den fixierten Fällen davor zu kurz' },
  'the surgeon does not operate on that day': { vi: 'phẫu thuật viên không mổ trong ngày này', de: 'der Operateur operiert an diesem Tag nicht' },
  'the surgeon\'s day is full with the locked cases before it': { vi: 'ngày làm của phẫu thuật viên đã kín với các ca đã khóa trước đó', de: 'der Tag des Operateurs ist mit den fixierten Fällen davor voll' },
  'no ICU bed is free': { vi: 'không còn giường ICU trống', de: 'kein Intensivbett ist frei' },
  'no ward bed is free': { vi: 'không còn giường khoa trống', de: 'kein Stationsbett ist frei' },
  'there is no theatre team for one more room at that time': { vi: 'không có kíp mổ cho thêm một phòng vào giờ đó', de: 'für einen weiteren Saal gibt es zu dieser Zeit kein OP-Team' },
  'it is longer than the session, overtime included': { vi: 'ca dài hơn buổi mổ, kể cả thời gian quá giờ', de: 'er ist länger als die Sitzung samt Überzeit' },
  'it is longer than the surgeon\'s operating time on a day': { vi: 'ca dài hơn thời gian mổ mỗi ngày của phẫu thuật viên', de: 'er ist länger als die Operationszeit des Operateurs an einem Tag' },
  'there is no theatre team at that time': { vi: 'không có kíp mổ vào giờ đó', de: 'es gibt zu dieser Zeit kein OP-Team' },
};

const THINGS: Record<string, Pair> = {
  specialty: { vi: 'chuyên khoa', de: 'Fachgebiet' }, room: { vi: 'phòng mổ', de: 'Saal' }, surgeon: { vi: 'phẫu thuật viên', de: 'Operateur' },
  urgency: { vi: 'mức độ khẩn', de: 'Dringlichkeit' }, 'urgency class': { vi: 'mức độ khẩn', de: 'Dringlichkeitsklasse' }, case: { vi: 'ca mổ', de: 'Fall' },
  Room: { vi: 'Phòng mổ', de: 'Saal' }, 'Room calendar row': { vi: 'Dòng lịch phòng mổ', de: 'Zeile im Saalkalender' }, Closure: { vi: 'Lần đóng phòng', de: 'Sperrung' },
  'Surgeon day': { vi: 'Ngày làm của phẫu thuật viên', de: 'Operateur-Tag' }, Case: { vi: 'Ca', de: 'Fall' }, ICU: { vi: 'ICU', de: 'Intensivstation' }, ward: { vi: 'khoa', de: 'Station' },
};

/** `$1` is what the message says there; `{1}` is the same, itself a message to translate; `[1]` is a kind of thing. */
const patterns: Array<[RegExp, Pair]> = [
  // The run.
  [/^Case (?!.+ names the )(.+) is not in the input\.$/, { vi: 'Ca $1 không có trong dữ liệu.', de: 'Fall $1 ist nicht in der Eingabe.' }],
  [/^The independent check refused the plan: (.+)$/, { vi: 'Bước kiểm tra độc lập không chấp nhận lịch mổ: {1}', de: 'Die getrennte Prüfung hat den Plan abgelehnt: {1}' }],
  // The check of a plan.
  [/^Case (.+) is planned more than once\.$/, { vi: 'Ca $1 bị xếp nhiều hơn một lần.', de: 'Fall $1 ist mehrfach geplant.' }],
  [/^Room (.+) has no session (.+) on (\S+)\.$/, { vi: 'Phòng $1 không có buổi $2 vào $3.', de: 'Saal $1 hat am $3 keine Sitzung $2.' }],
  [/^Case (.+) is planned on (\S+), before it is ready on (\S+)\.$/, { vi: 'Ca $1 được xếp vào $2, trước ngày sẵn sàng $3.', de: 'Fall $1 ist am $2 geplant, bevor er am $3 bereit ist.' }],
  [/^Room (.+) is not open to the specialty of case (.+) on (\S+)\.$/, { vi: 'Phòng $1 không dành cho chuyên khoa của ca $2 vào $3.', de: 'Saal $1 ist am $3 nicht für das Fachgebiet von Fall $2 offen.' }],
  [/^Room (.+) lacks equipment that case (.+) needs\.$/, { vi: 'Phòng $1 thiếu thiết bị mà ca $2 cần.', de: 'Saal $1 fehlt Ausstattung, die Fall $2 braucht.' }],
  [/^Case (.+) may not be done in room (.+)\.$/, { vi: 'Ca $1 không được mổ ở phòng $2.', de: 'Fall $1 darf nicht in Saal $2 operiert werden.' }],
  [/^Room (.+), session (.+) on (\S+) needs (\d+) minutes but has (\d+)\.$/, { vi: 'Phòng $1, buổi $2 vào $3 cần $4 phút nhưng chỉ có $5.', de: 'Saal $1, Sitzung $2 am $3 braucht $4 Minuten, hat aber $5.' }],
  [/^Surgeon (.+) does not operate on (\S+) but has cases\.$/, { vi: 'Phẫu thuật viên $1 không mổ vào $2 nhưng vẫn có ca.', de: 'Operateur $1 operiert am $2 nicht, hat aber Fälle.' }],
  [/^Surgeon (.+) has (\d+) minutes of cases on (\S+), more than the limit of (\d+)\.$/, { vi: 'Phẫu thuật viên $1 có $2 phút mổ vào $3, vượt giới hạn $4.', de: 'Operateur $1 hat am $3 Fälle von $2 Minuten, mehr als die Grenze von $4.' }],
  [/^(\d+) planned patients need a (ICU|ward) bed on (\S+), but (\d+) are free\.$/, { vi: '$1 bệnh nhân cần giường [2] vào $3, nhưng chỉ còn $4 giường.', de: '$1 geplante Patienten brauchen am $3 ein Bett ([2]), frei sind aber $4.' }],
  [/^(\d+) rooms run at the same time on (\S+), but there are teams for (\d+)\.$/, { vi: '$1 phòng mổ chạy cùng lúc vào $2, nhưng chỉ có kíp cho $3 phòng.', de: 'Am $2 laufen $1 Säle gleichzeitig, Teams gibt es aber nur für $3.' }],
  [/^Case (.+) must stay in room (.+) on (\S+)\.$/, { vi: 'Ca $1 phải giữ phòng $2 vào $3.', de: 'Fall $1 muss am $3 in Saal $2 bleiben.' }],
  // The library.
  [/^Your input library is full \((\d+) MB\)\. Delete inputs you no longer need\.$/, { vi: 'Thư viện của bạn đã đầy ($1 MB). Hãy xóa những dữ liệu không còn cần.', de: 'Ihre Bibliothek ist voll ($1 MB). Löschen Sie Eingaben, die Sie nicht mehr brauchen.' }],
  [/^You can keep up to (\d+) saved inputs\. Delete one to save another\.$/, { vi: 'Bạn có thể giữ tối đa $1 mục dữ liệu. Hãy xóa một mục để lưu mục khác.', de: 'Sie können höchstens $1 Eingaben speichern. Löschen Sie eine, um eine andere zu speichern.' }],
  [/^An input keeps up to (\d+) versions\. Save it as a new input instead\.$/, { vi: 'Mỗi mục dữ liệu giữ tối đa $1 phiên bản. Hãy lưu thành dữ liệu mới.', de: 'Eine Eingabe fasst höchstens $1 Versionen. Speichern Sie sie als neue Eingabe.' }],
  // The roster from Workforce Scheduling.
  [/^Ward (.+) is not part of this roster\.$/, { vi: 'Khoa $1 không thuộc lịch trực này.', de: 'Station $1 gehört nicht zu diesem Dienstplan.' }],
  [/^Skill (.+) is not part of this roster\.$/, { vi: 'Chuyên môn $1 không thuộc lịch trực này.', de: 'Die Qualifikation $1 gehört nicht zu diesem Dienstplan.' }],
  // A file.
  [/^The file is larger than (\d+) MB$/, { vi: 'Tệp lớn hơn $1 MB.', de: 'Die Datei ist größer als $1 MB.' }],
  [/^The file is not valid JSON: .+: line (\d+) column (\d+) \(char \d+\)$/, { vi: 'Tệp JSON không hợp lệ ở dòng $1, vị trí $2.', de: 'Die Datei ist kein gültiges JSON, der Fehler steht in Zeile $1 an Stelle $2.' }],
  [/^The file is not valid JSON: (.+)$/, { vi: 'Tệp JSON không hợp lệ: $1', de: 'Die Datei ist kein gültiges JSON: $1' }],
  [/^These sheets are missing: (.+)$/, { vi: 'Thiếu các trang tính: $1', de: 'Diese Blätter fehlen: $1' }],
  [/^Sheet (.+) has more than (\d+) rows$/, { vi: 'Trang $1 có hơn $2 dòng.', de: 'Blatt $1 hat mehr als $2 Zeilen.' }],
  [/^Sheet (.+?), row (\d+), (.+?): (.+)$/, { vi: 'Trang $1, dòng $2, $3: {4}', de: 'Blatt $1, Zeile $2, $3: {4}' }],
  [/^Sheet (.+?): (.+) is empty$/, { vi: 'Trang $1: $2 đang trống.', de: 'Blatt $1: $2 ist leer.' }],
  [/^The data does not fit the input format: (.+)$/, { vi: 'Dữ liệu không đúng định dạng: {1}', de: 'Die Daten passen nicht zum Eingabeformat: {1}' }],
  [/^(.+) is not a number$/, { vi: '$1 không phải là số', de: '$1 ist keine Zahl' }],
  [/^(.+) is not a whole number$/, { vi: '$1 không phải là số nguyên', de: '$1 ist keine ganze Zahl' }],
  [/^(.+) is neither Yes nor No$/, { vi: '$1 không phải là Có hoặc Không', de: '$1 ist weder Ja noch Nein' }],
  [/^(.+) is not a date such as (.+)$/, { vi: '$1 không phải là ngày, ví dụ $2', de: '$1 ist kein Datum, zum Beispiel $2' }],
  [/^(.+) is not a time such as (.+)$/, { vi: '$1 không phải là giờ, ví dụ $2', de: '$1 ist keine Uhrzeit, zum Beispiel $2' }],
  [/^(.+) is not a period such as (.+)$/, { vi: '$1 không phải là khoảng ngày, ví dụ $2', de: '$1 ist kein Zeitraum, zum Beispiel $2' }],
  [/^(.+) is neither a weekday nor a date$/, { vi: '$1 không phải là thứ trong tuần hay ngày', de: '$1 ist weder ein Wochentag noch ein Datum' }],
  [/^Input should be greater than or equal to (.+)$/, { vi: 'phải từ $1 trở lên', de: 'muss mindestens $1 sein' }],
  [/^Input should be less than or equal to (.+)$/, { vi: 'không được quá $1', de: 'darf höchstens $1 sein' }],
  [/^Input should be greater than (.+)$/, { vi: 'phải lớn hơn $1', de: 'muss größer als $1 sein' }],
  [/^Input should be less than (.+)$/, { vi: 'phải nhỏ hơn $1', de: 'muss kleiner als $1 sein' }],
  [/^Input should be a valid integer.*$/, { vi: 'phải là số nguyên', de: 'muss eine ganze Zahl sein' }],
  [/^Input should be a valid number.*$/, { vi: 'phải là số', de: 'muss eine Zahl sein' }],
  [/^Input should be a valid string.*$/, { vi: 'phải là văn bản', de: 'muss ein Text sein' }],
  [/^Input should be a valid date.*$/, { vi: 'phải là ngày như 2027-03-01', de: 'muss ein Datum wie 2027-03-01 sein' }],
  [/^Input should be a valid boolean.*$/, { vi: 'phải là true hoặc false', de: 'muss true oder false sein' }],
  [/^Input should be a valid (?:list|tuple|array).*$/, { vi: 'phải là danh sách', de: 'muss eine Liste sein' }],
  [/^Input should be (?:a valid dictionary|an object).*$/, { vi: 'phải là một nhóm giá trị trong ngoặc nhọn', de: 'muss eine Gruppe von Werten in geschweiften Klammern sein' }],
  [/^Input should be ('.+' or '.+')$/, { vi: 'phải là một trong các giá trị $1', de: 'muss einer dieser Werte sein: $1' }],
  [/^(?:List|Tuple|Dictionary) should have at least (\d+) items? after validation, not \d+$/, { vi: 'cần ít nhất $1 mục', de: 'braucht mindestens so viele Einträge: $1' }],
  [/^(?:List|Tuple|Dictionary) should have at most (\d+) items? after validation, not .+$/, { vi: 'không được quá $1 mục', de: 'darf höchstens so viele Einträge haben: $1' }],
  [/^String should have at least (\d+) characters?$/, { vi: 'cần ít nhất $1 ký tự', de: 'braucht mindestens so viele Zeichen: $1' }],
  [/^String should have at most (\d+) characters?$/, { vi: 'không được quá $1 ký tự', de: 'darf höchstens so viele Zeichen haben: $1' }],
  // The check of the input.
  [/^The (.+) ID (.+) is used (\d+) times\.$/, { vi: 'Mã [1] $2 được dùng $3 lần.', de: 'Die ID $2 ([1]) ist $3-mal vergeben.' }],
  [/^(Room calendar row|Surgeon day|Room|Closure|Case) (.+) names the (specialty|room|surgeon|urgency|urgency class) (.+), which is not in the input\.$/, { vi: '[1] $2 nêu [3] $4, nhưng không có trong dữ liệu.', de: '[1] $2 nennt etwas ([3]), das nicht in der Eingabe steht: $4.' }],
  [/^Surgeon (.+) has (\d+) rows for (\S+)\.$/, { vi: 'Phẫu thuật viên $1 có $2 dòng cho $3.', de: 'Operateur $1 hat $2 Zeilen für $3.' }],
  [/^Bed row (\d+) gives neither ICU nor ward beds\.$/, { vi: 'Dòng giường $1 không có số giường ICU lẫn giường khoa.', de: 'Bettenzeile $1 nennt weder Intensiv- noch Stationsbetten.' }],
  [/^Case (.+) is due on (\S+), before it is ready on (\S+)\. It will count as late\.$/, { vi: 'Ca $1 có hạn mổ $2, trước ngày sẵn sàng $3. Ca sẽ bị tính là trễ hạn.', de: 'Fall $1 hat den Zieltermin $2, ist aber erst am $3 bereit. Er zählt als verspätet.' }],
  [/^Case (.+) was due on (\S+), before the plan starts\.$/, { vi: 'Ca $1 có hạn mổ $2, trước khi kỳ lập lịch bắt đầu.', de: 'Fall $1 hatte den Zieltermin $2, vor Beginn des Plans.' }],
  [/^Case (.+) has a planned date of (\S+), outside this plan \((\S+) to (\S+)\)\. Any date in the plan counts as a move\.$/, { vi: 'Ca $1 có ngày đã báo $2, ngoài kỳ này ($3 đến $4). Mọi ngày trong kỳ đều được tính là đổi ngày.', de: 'Fall $1 hat den Termin $2 außerhalb dieses Plans ($3 bis $4). Jeder Termin im Plan zählt als Verschiebung.' }],
  [/^Room (.+) has the session (.+) twice on (\S+)\.$/, { vi: 'Phòng $1 có buổi $2 hai lần vào $3.', de: 'Saal $1 hat die Sitzung $2 am $3 doppelt.' }],
  [/^In room (.+) the sessions (.+) and (.+) overlap on (\S+)\.$/, { vi: 'Ở phòng $1, buổi $2 và $3 trùng giờ vào $4.', de: 'In Saal $1 überschneiden sich die Sitzungen $2 und $3 am $4.' }],
  [/^No room is open between (\S+) and (\S+)\. Check the room calendar, the closures and the public holidays\.$/, { vi: 'Không phòng mổ nào mở từ $1 đến $2. Hãy kiểm tra lịch phòng mổ, các lần đóng phòng và ngày lễ.', de: 'Zwischen $1 und $2 ist kein Saal offen. Prüfen Sie Saalkalender, Sperrungen und Feiertage.' }],
  [/^Room (.+) has no session in this plan\.$/, { vi: 'Phòng $1 không có buổi mổ nào trong kỳ này.', de: 'Saal $1 hat in diesem Plan keine Sitzung.' }],
  [/^Case (.+) cannot keep its planned date: (.+)\. It is planned like any other case\.$/, { vi: 'Ca $1 không giữ được ngày đã báo: {2}. Ca được xếp lịch như mọi ca khác.', de: 'Fall $1 kann seinen Termin nicht behalten: {2}. Er wird wie jeder andere Fall geplant.' }],
  [/^Case (.+) needs (.+), which no room has\.$/, { vi: 'Ca $1 cần $2, nhưng không phòng nào có.', de: 'Fall $1 braucht $2, das kein Saal hat.' }],
  [/^Case (.+) fits no session of this plan, even on its own\. Most often: (.+)\.$/, { vi: 'Ca $1 không vừa buổi mổ nào trong kỳ này, kể cả khi chỉ có một mình. Thường gặp nhất: {2}.', de: 'Fall $1 passt in keine Sitzung dieses Plans, auch nicht allein. Am häufigsten: {2}.' }],
  // The check of a file on this page.
  [/^Unsupported file type\. Please upload: (.+)$/, { vi: 'Loại tệp này không dùng được. Hãy chọn: $1', de: 'Dieser Dateityp geht nicht. Wählen Sie: $1' }],
  [/^File is too large\. Maximum upload size is (\d+) MB\.$/, { vi: 'Tệp quá lớn, tối đa $1 MB.', de: 'Die Datei ist zu groß, höchstens $1 MB.' }],
];

export function messageIn(lang: LangCode, message: string): string {
  // The check of the data puts its own words before the message.
  const plain = message.replace(/^body: (?=Value error, )/, '').replace(/(^|: )Value error, /g, '$1');
  if (lang === 'en') return plain;
  const own = exact[plain];
  if (own) return own[lang];
  for (const [pattern, texts] of patterns) {
    const found = pattern.exec(plain);
    if (found) return texts[lang].replace(/\$(\d)|\{(\d)\}|\[(\d)\]/g, (_, as: string, again: string, thing: string) => (as ? found[Number(as)] : again ? listIn(lang, found[Number(again)]) : THINGS[found[Number(thing)]]?.[lang] ?? found[Number(thing)]));
  }
  return plain;
}

/** Several messages in a row, each perhaps with the field it is about before it: "cases.3.minutes: Field required; days: …". */
function listIn(lang: LangCode, list: string): string {
  return list.split('; ').map((item) => {
    const whole = messageIn(lang, item);
    if (whole !== item) return whole;
    const [, about, message] = /^([^:]+): (.+)$/.exec(item) ?? [];
    return message ? `${about}: ${messageIn(lang, message)}` : item;
  }).join('; ');
}
