// Messages in English from the server (backend/workforce) and from the check of a file (operartis-security.js), in the
// other two languages. An unknown message is shown as it came.
import type { LangCode } from '../../../app-shared/hooks';

type Pair = { vi: string; de: string };

const exact: Record<string, Pair> = {
  // The run.
  'Workforce Scheduling is not enabled.': { vi: 'Điều phối nhân sự chưa được bật.', de: 'Die Personaleinsatzplanung ist nicht freigeschaltet.' },
  'Workforce Scheduling is not enabled for this account.': { vi: 'Điều phối nhân sự chưa được bật cho tài khoản này.', de: 'Die Personaleinsatzplanung ist für dieses Konto nicht freigeschaltet.' },
  'Job not found.': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  'Job not found': { vi: 'Không tìm thấy lần chạy.', de: 'Der Lauf wurde nicht gefunden.' },
  'Unknown template.': { vi: 'Không có ví dụ này.', de: 'Dieses Beispiel gibt es nicht.' },
  'The planning queue is full. Please try again shortly.': { vi: 'Hàng chờ lập lịch đã đầy. Hãy thử lại sau ít phút.', de: 'Die Warteschlange ist voll. Bitte versuchen Sie es gleich noch einmal.' },
  'You already have rosters running or waiting. Wait for one to finish or cancel it.': { vi: 'Bạn đang có lịch trực đang lập hoặc đang chờ. Hãy đợi một lịch hoàn tất hoặc dừng nó.', de: 'Es laufen oder warten bereits Dienstpläne von Ihnen. Warten Sie, bis einer fertig ist, oder stoppen Sie ihn.' },
  'The planning was interrupted by a server restart. Please run it again.': { vi: 'Máy chủ khởi động lại khi đang lập lịch. Hãy lập lại.', de: 'Der Server wurde während der Planung neu gestartet. Bitte planen Sie neu.' },
  'The planning was cancelled': { vi: 'Đã dừng lập lịch.', de: 'Die Planung wurde gestoppt.' },
  'The repair was cancelled': { vi: 'Đã dừng sửa lịch.', de: 'Die Reparatur wurde gestoppt.' },
  'The first day that may change must lie in the planning period.': { vi: 'Ngày đầu tiên được phép thay đổi phải nằm trong kỳ lập lịch.', de: 'Der erste Tag, der sich ändern darf, muss im Planungszeitraum liegen.' },
  'The day lies outside the planning period.': { vi: 'Ngày này nằm ngoài kỳ lập lịch.', de: 'Der Tag liegt außerhalb des Planungszeitraums.' },
  'Two locked shifts on one day cannot be planned yet. Please lock one of them.': { vi: 'Chưa thể lập lịch với hai ca bị khóa trong cùng một ngày. Hãy chỉ khóa một ca.', de: 'Zwei fixierte Schichten an einem Tag sind noch nicht planbar. Bitte fixieren Sie nur eine davon.' },
  // The library.
  'Give one of job_id, roster_id or assignments.': { vi: 'Hãy nêu một trong job_id, roster_id hoặc assignments.', de: 'Geben Sie job_id, roster_id oder assignments an.' },
  'Saved input not found': { vi: 'Không tìm thấy dữ liệu đã lưu.', de: 'Die gespeicherte Eingabe wurde nicht gefunden.' },
  'Version not found': { vi: 'Không tìm thấy phiên bản này.', de: 'Diese Version wurde nicht gefunden.' },
  'Roster not found': { vi: 'Không tìm thấy lịch trực.', de: 'Der Dienstplan wurde nicht gefunden.' },
  'A ward is not part of this version': { vi: 'Có một khoa không thuộc phiên bản này.', de: 'Eine Station gehört nicht zu dieser Version.' },
  'Only a finished roster can be saved': { vi: 'Chỉ có thể lưu lịch trực đã hoàn tất.', de: 'Nur ein fertiger Dienstplan lässt sich speichern.' },
  'This roster was planned from other data than this version': { vi: 'Lịch trực này được lập từ dữ liệu khác với phiên bản này.', de: 'Dieser Dienstplan stammt aus anderen Daten als diese Version.' },
  // A file.
  'The file is empty': { vi: 'Tệp trống.', de: 'Die Datei ist leer.' },
  'The file is not a readable Excel workbook (.xlsx)': { vi: 'Tệp này không phải tệp Excel (.xlsx) đọc được.', de: 'Die Datei ist keine lesbare Excel-Mappe (.xlsx).' },
  'Use the Excel template (.xlsx) or a .json file': { vi: 'Hãy dùng mẫu Excel (.xlsx) hoặc tệp .json.', de: 'Verwenden Sie die Excel-Vorlage (.xlsx) oder eine .json-Datei.' },
  // What is wrong with a value in a file.
  'is empty': { vi: 'đang trống', de: 'ist leer' },
  'use either weekdays or dates, not both': { vi: 'hãy dùng thứ trong tuần hoặc ngày cụ thể, không dùng cả hai', de: 'verwenden Sie Wochentage oder Daten, nicht beides' },
  'write dates, not weekdays': { vi: 'hãy ghi ngày cụ thể, không ghi thứ trong tuần', de: 'geben Sie Daten an, keine Wochentage' },
  'Field required': { vi: 'thiếu giá trị', de: 'Angabe fehlt' },
  'Extra inputs are not permitted': { vi: 'mục này không được dùng', de: 'dieses Feld gibt es nicht' },
  // What is wrong with the data itself.
  'a shift must end after it starts; add 1440 minutes for the next day': { vi: 'ca phải kết thúc sau khi bắt đầu; cộng 1440 phút cho ngày hôm sau', de: 'eine Schicht muss nach ihrem Beginn enden; für den Folgetag 1440 Minuten addieren' },
  'the latest start of a break must not be before its earliest start': { vi: 'thời điểm nghỉ muộn nhất không được trước thời điểm sớm nhất', de: 'der späteste Beginn einer Pause darf nicht vor dem frühesten liegen' },
  'a shift must start on its own day': { vi: 'ca phải bắt đầu trong ngày của nó', de: 'eine Schicht muss an ihrem eigenen Tag beginnen' },
  'the second part of a split shift must start after the first part ends': { vi: 'phần thứ hai của ca gãy phải bắt đầu sau khi phần đầu kết thúc', de: 'der zweite Teil einer geteilten Schicht muss nach dem Ende des ersten beginnen' },
  'a shift may last at most 24 hours': { vi: 'một ca kéo dài tối đa 24 giờ', de: 'eine Schicht darf höchstens 24 Stunden dauern' },
  'a break must end before the shift ends': { vi: 'giờ nghỉ phải kết thúc trước khi ca kết thúc', de: 'eine Pause muss vor dem Ende der Schicht enden' },
  'the minimum hours of the period must not be above the maximum': { vi: 'số giờ tối thiểu của kỳ không được lớn hơn số giờ tối đa', de: 'die Mindeststunden des Zeitraums dürfen nicht über den Höchststunden liegen' },
  'a number of shifts must not be negative': { vi: 'số ca không được âm', de: 'eine Anzahl von Schichten darf nicht negativ sein' },
  'worked_minutes and worked_days must be given together': { vi: 'phải nêu cả worked_minutes và worked_days', de: 'worked_minutes und worked_days gehören zusammen' },
  'give either dates or weekdays': { vi: 'hãy nêu ngày cụ thể hoặc thứ trong tuần', de: 'geben Sie Daten oder Wochentage an' },
  'weekdays run from 0 (Monday) to 6 (Sunday)': { vi: 'thứ trong tuần đi từ 0 (thứ Hai) đến 6 (Chủ nhật)', de: 'Wochentage gehen von 0 (Montag) bis 6 (Sonntag)' },
  'preferred staffing must not be below the minimum': { vi: 'số người mong muốn không được thấp hơn mức tối thiểu', de: 'die Wunschbesetzung darf nicht unter dem Minimum liegen' },
  'the cover during breaks must not be above the minimum': { vi: 'số người trực trong giờ nghỉ không được lớn hơn mức tối thiểu', de: 'die Besetzung während der Pausen darf nicht über dem Minimum liegen' },
  'a staffing time must end after it starts; add 1440 minutes for the next day': { vi: 'khoảng thời gian cần người phải kết thúc sau khi bắt đầu; cộng 1440 phút cho ngày hôm sau', de: 'eine Bedarfszeit muss nach ihrem Beginn enden; für den Folgetag 1440 Minuten addieren' },
  'an absence must not end before it starts': { vi: 'ngày vắng mặt không được kết thúc trước khi bắt đầu', de: 'eine Abwesenheit darf nicht vor ihrem Beginn enden' },
  'the longest run must not be shorter than the shortest': { vi: 'chuỗi dài nhất không được ngắn hơn chuỗi ngắn nhất', de: 'die längste Folge darf nicht kürzer als die kürzeste sein' },
  'a person can hold only one line of a rotation': { vi: 'mỗi người chỉ giữ một dòng trong lịch luân phiên', de: 'eine Person kann nur eine Zeile einer Rotation haben' },
  'a rotation starts on a Monday': { vi: 'lịch luân phiên bắt đầu vào thứ Hai', de: 'eine Rotation beginnt an einem Montag' },
  'previous_start is required when previous assignments are given': { vi: 'cần nêu previous_start khi có lịch kỳ trước', de: 'zu einem vorigen Dienstplan gehört previous_start' },
  'previous_start must lie in the year before start_date': { vi: 'previous_start phải nằm trong vòng một năm trước start_date', de: 'previous_start muss im Jahr vor start_date liegen' },
  // The check of the input.
  'Without the end of the last roster, rest and rows of working days are not checked across the start.': { vi: 'Không có phần cuối của lịch kỳ trước nên thời gian nghỉ và chuỗi ngày làm việc nối qua đầu kỳ không được kiểm tra.', de: 'Ohne das Ende des letzten Dienstplans werden Ruhezeiten und Folgen von Arbeitstagen über den Beginn hinweg nicht geprüft.' },
  'No staff is required on any day of the planning period.': { vi: 'Không có ngày nào trong kỳ cần nhân sự.', de: 'An keinem Tag des Zeitraums wird Personal benötigt.' },
  // Rotations.
  'A rotating roster has 1 to 500 lines.': { vi: 'Một lịch luân phiên có từ 1 đến 500 dòng.', de: 'Eine Rotation hat 1 bis 500 Zeilen.' },
  'The requirement needs one row of seven days per shift.': { vi: 'Nhu cầu phải có một dòng bảy ngày cho mỗi ca.', de: 'Der Bedarf braucht je Schicht eine Zeile mit sieben Tagen.' },
  'Every shift needs a shortest and a longest run.': { vi: 'Mỗi ca cần độ dài chuỗi ngắn nhất và dài nhất.', de: 'Jede Schicht braucht eine kürzeste und eine längste Folge.' },
  'A run must be at least one day, and its longest not below its shortest.': { vi: 'Một chuỗi phải dài ít nhất một ngày, và mức dài nhất không được nhỏ hơn mức ngắn nhất.', de: 'Eine Folge dauert mindestens einen Tag, und die längste darf nicht kürzer als die kürzeste sein.' },
  'The pattern has the wrong size.': { vi: 'Mẫu có kích thước không đúng.', de: 'Das Muster hat die falsche Größe.' },
  // The rules.
  'Operartis starting value': { vi: 'Giá trị khởi đầu của Operartis', de: 'Startwert von Operartis' },
};

/** What the check of a roster says, by the code its text has in "breach". */
const breaches: Array<[RegExp, string]> = [
  [/^The assignment names an unknown .+\.$/, 'unknown_reference'], [/^The shift lies outside the planning period\.$/, 'outside_period'], [/^The same shift is assigned twice\.$/, 'duplicate_assignment'],
  [/^A locked day was changed\.$/, 'fixed_day_changed'], [/^The person does not have the skill .+\.$/, 'skill_missing'], [/^The qualification for .+ has expired\.$/, 'skill_expired'],
  [/^The person may not work on ward .+\.$/, 'ward_not_allowed'], [/^Shift .+ does not exist on ward .+\.$/, 'shift_not_on_ward'], [/^The person may not work shift .+\.$/, 'shift_not_allowed'],
  [/^The person may not work at night\.$/, 'night_not_allowed'], [/^The person may not work at weekends\.$/, 'weekend_not_allowed'], [/^The person is absent during this shift\.$/, 'works_while_absent'],
  [/^Two duties overlap\.$/, 'overlap'], [/^Too many shifts on one day\.$/, 'too_many_shifts_per_day'], [/^(The working time of the day|The duty) is too long\.$/, 'daily_hours'],
  [/^Duties above the daily limit are not allowed by this rule set\.$/, 'duty_not_allowed'], [/^The person has not agreed to duties above the daily limit\.$/, 'duty_without_consent'],
  [/^The working time of the week is too long\.$/, 'weekly_hours'], [/^The person may not work overtime\.$/, 'overtime_not_allowed'], [/^Too much overtime\.$/, 'monthly_overtime'],
  [/^The average (over \d+ days is too high|is too high so far)/, 'average_hours'], [/^The rest between two shifts is too short\.$/, 'rest_too_short'],
  [/^The rest before changing to another shift is too short\.$/, 'rest_on_shift_change'], [/^The rest after a long shift is too short\.$/, 'rest_after_long_shift'], [/^The time off after a full duty is too short\.$/, 'rest_after_full_duty'],
  [/^A shortened rest has not been made up by a longer one\.$/, 'reduced_rest_not_made_up'], [/^The week has no long enough rest\.$/, 'weekly_rest'], [/^A worked Sunday has no replacement day off\.$/, 'sunday_not_replaced'],
  [/^A worked public holiday has no replacement day off\.$/, 'holiday_not_replaced'], [/^The free Sundays of the year can no longer be reached\.$/, 'free_sundays'], [/^Too few free weekends in four weeks\.$/, 'free_weekends'],
  [/^Shift .+ must not follow shift .+\.$/, 'forbidden_sequence'], [/^Too many working days in a row\.$/, 'consecutive_days'], [/^Too many nights in a row\.$/, 'consecutive_nights'],
  [/^Too few days off in a row\.$/, 'days_off_in_a_row'], [/^Too few working days in a row\.$/, 'short_work_run'], [/^The person has too many nights in this period\.$/, 'too_many_nights'],
  [/^Too (few|many) hours in this period\.$/, 'period_hours'], [/^Too many shifts .+ in this period\.$/, 'too_many_of_shift'], [/^Too many weekends worked in this period\.$/, 'too_many_weekends'],
  [/^The breaks of the shift are too short\.$/, 'break_too_short'], [/^(Not every break has a start time|A break starts outside its window)\.$/, 'break_outside_window'],
  [/^A break lies at the start or end of the shift\.$/, 'break_at_edge'], [/^The time without a break is too long\.$/, 'stretch_without_break'],
];

const THINGS: Record<string, Pair> = {
  person: { vi: 'nhân sự', de: 'Person' }, ward: { vi: 'khoa', de: 'Station' }, shift: { vi: 'ca', de: 'Schicht' }, skill: { vi: 'chuyên môn', de: 'Qualifikation' },
  'care level': { vi: 'mức chăm sóc', de: 'Pflegestufe' }, rotation: { vi: 'lịch luân phiên', de: 'Rotation' },
};

/** `$1` is what the message says there; `{1}` is the same, itself a message to translate; `[1]` is a kind of thing. */
const patterns: Array<[RegExp, Pair]> = [
  // The run.
  [/^Unknown person (.+)\.$/, { vi: 'Không có nhân sự $1.', de: 'Person $1 ist unbekannt.' }],
  [/^Locked days or earlier work already break a rule\. (.+)$/, { vi: 'Ngày đã khóa hoặc công việc trước đó đã vi phạm quy định. {1}', de: 'Fixierte Tage oder frühere Arbeit verletzen bereits eine Regel. {1}' }],
  [/^Locked days, kept days or earlier work already break a rule\. (.+)$/, { vi: 'Ngày đã khóa, ngày được giữ nguyên hoặc công việc trước đó đã vi phạm quy định. {1}', de: 'Fixierte Tage, behaltene Tage oder frühere Arbeit verletzen bereits eine Regel. {1}' }],
  [/^The independent check refused the roster: (.+)$/, { vi: 'Bước kiểm tra độc lập không chấp nhận lịch trực: {1}', de: 'Die getrennte Prüfung hat den Dienstplan abgelehnt: {1}' }],
  // The library.
  [/^Your input library is full \((\d+) MB\)\. Delete inputs you no longer need\.$/, { vi: 'Thư viện của bạn đã đầy ($1 MB). Hãy xóa những dữ liệu không còn cần.', de: 'Ihre Bibliothek ist voll ($1 MB). Löschen Sie Eingaben, die Sie nicht mehr brauchen.' }],
  [/^You can keep up to (\d+) saved inputs\. Delete one to save another\.$/, { vi: 'Bạn có thể giữ tối đa $1 mục dữ liệu. Hãy xóa một mục để lưu mục khác.', de: 'Sie können höchstens $1 Eingaben speichern. Löschen Sie eine, um eine andere zu speichern.' }],
  [/^An input keeps up to (\d+) versions\. Save it as a new input instead\.$/, { vi: 'Mỗi mục dữ liệu giữ tối đa $1 phiên bản. Hãy lưu thành dữ liệu mới.', de: 'Eine Eingabe fasst höchstens $1 Versionen. Speichern Sie sie als neue Eingabe.' }],
  // A file.
  [/^The file is larger than (\d+) MB$/, { vi: 'Tệp lớn hơn $1 MB.', de: 'Die Datei ist größer als $1 MB.' }],
  [/^The file is not valid JSON: .+: line (\d+) column (\d+) \(char \d+\)$/, { vi: 'Tệp JSON không hợp lệ ở dòng $1, vị trí $2.', de: 'Die Datei ist kein gültiges JSON, der Fehler steht in Zeile $1 an Stelle $2.' }],
  [/^The file is not valid JSON: (.+)$/, { vi: 'Tệp JSON không hợp lệ: $1', de: 'Die Datei ist kein gültiges JSON: $1' }],
  [/^These sheets are missing: (.+)$/, { vi: 'Thiếu các trang tính: $1', de: 'Diese Blätter fehlen: $1' }],
  [/^Sheet (.+) has more than (\d+) rows$/, { vi: 'Trang $1 có hơn $2 dòng.', de: 'Blatt $1 hat mehr als $2 Zeilen.' }],
  [/^Sheet (.+): the columns must cover every day up to (.+), the day before this roster starts$/, { vi: 'Trang $1: các cột phải có đủ mọi ngày đến $2, ngày trước khi lịch này bắt đầu.', de: 'Blatt $1: Die Spalten müssen jeden Tag bis $2 enthalten, den Tag vor Beginn dieses Plans.' }],
  [/^Sheet (.+?), row (\d+), (.+?): (.+)$/, { vi: 'Trang $1, dòng $2, $3: {4}', de: 'Blatt $1, Zeile $2, $3: {4}' }],
  [/^Sheet (.+?): (.+) is empty$/, { vi: 'Trang $1: $2 đang trống.', de: 'Blatt $1: $2 ist leer.' }],
  [/^The data does not fit the input format: (.+)$/, { vi: 'Dữ liệu không đúng định dạng: {1}', de: 'Die Daten passen nicht zum Eingabeformat: {1}' }],
  [/^(.+) is not a number$/, { vi: '$1 không phải là số', de: '$1 ist keine Zahl' }],
  [/^(.+) is not a whole number$/, { vi: '$1 không phải là số nguyên', de: '$1 ist keine ganze Zahl' }],
  [/^(.+) is neither Yes nor No$/, { vi: '$1 không phải là Có hoặc Không', de: '$1 ist weder Ja noch Nein' }],
  [/^(.+) is not one of (.+)$/, { vi: '$1 không thuộc: $2', de: '$1 ist keines von: $2' }],
  [/^(.+) is not a shift and a number, such as (.+)$/, { vi: '$1 không phải là ca kèm số, ví dụ $2', de: '$1 ist keine Schicht mit Anzahl, zum Beispiel $2' }],
  [/^(.+) is not a shortest and longest number of days, such as (.+)$/, { vi: '$1 không phải là số ngày ngắn nhất và dài nhất, ví dụ $2', de: '$1 ist keine kürzeste und längste Zahl von Tagen, zum Beispiel $2' }],
  [/^(.+) is not a shift and a run of days, such as (.+)$/, { vi: '$1 không phải là ca kèm chuỗi ngày, ví dụ $2', de: '$1 ist keine Schicht mit einer Folge von Tagen, zum Beispiel $2' }],
  [/^(.+) is not a date such as (.+)$/, { vi: '$1 không phải là ngày, ví dụ $2', de: '$1 ist kein Datum, zum Beispiel $2' }],
  [/^(.+) is not a date$/, { vi: '$1 không phải là ngày', de: '$1 ist kein Datum' }],
  [/^(.+) is not a time such as (.+)$/, { vi: '$1 không phải là giờ, ví dụ $2', de: '$1 ist keine Uhrzeit, zum Beispiel $2' }],
  [/^(.+) is neither a weekday nor a date$/, { vi: '$1 không phải là thứ trong tuần hay ngày', de: '$1 ist weder ein Wochentag noch ein Datum' }],
  [/^(.+) is not a shift or shift\/ward$/, { vi: '$1 không phải là ca hoặc ca/khoa', de: '$1 ist keine Schicht und kein Paar aus Schicht und Station' }],
  [/^(.+) is not a known rule$/, { vi: '$1 không phải là quy định có sẵn', de: '$1 ist keine bekannte Regel' }],
  [/^(.+) is not a pair such as (.+)$/, { vi: '$1 không phải là một cặp, ví dụ $2', de: '$1 ist kein Paar, zum Beispiel $2' }],
  [/^unknown IANA timezone: (.+)$/, { vi: 'không có múi giờ $1', de: 'die Zeitzone $1 ist unbekannt' }],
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
  [/^The (.+) ID (.+) is used more than once\.$/, { vi: 'Mã [1] $2 được dùng nhiều hơn một lần.', de: 'Die ID $2 ([1]) ist mehrfach vergeben.' }],
  [/^(\w+) names an unknown (.+): (.+)\.$/, { vi: '$1 nêu [2] không tồn tại: $3.', de: '$1 verweist auf etwas Unbekanntes ([2]): $3.' }],
  [/^Duty (.+) is longer than a duty may be\.$/, { vi: 'Ca trực $1 dài hơn mức cho phép.', de: 'Der Dienst $1 ist länger als erlaubt.' }],
  [/^Shift (.+) is longer than the daily limit\.$/, { vi: 'Ca $1 dài hơn giới hạn mỗi ngày.', de: 'Schicht $1 ist länger als die Tagesgrenze.' }],
  [/^Row (\d+) of (\w+) lies outside the planning period and is ignored\.$/, { vi: 'Dòng $1 của $2 nằm ngoài kỳ lập lịch và bị bỏ qua.', de: 'Zeile $1 von $2 liegt außerhalb des Planungszeitraums und wird übergangen.' }],
  [/^Absence (\d+) lies outside the planning period\.$/, { vi: 'Ngày vắng mặt ở dòng $1 nằm ngoài kỳ lập lịch.', de: 'Abwesenheit $1 liegt außerhalb des Planungszeitraums.' }],
  [/^Previous shift (\d+) is not before the planning period\.$/, { vi: 'Ca kỳ trước ở dòng $1 không nằm trước kỳ lập lịch.', de: 'Die vorige Schicht $1 liegt nicht vor dem Planungszeitraum.' }],
  [/^Previous shift (\d+) lies before previous_start\.$/, { vi: 'Ca kỳ trước ở dòng $1 nằm trước previous_start.', de: 'Die vorige Schicht $1 liegt vor previous_start.' }],
  [/^The clocks change on (.+)\. The night shift before is one hour longer or shorter(.*)$/, { vi: 'Đồng hồ đổi giờ vào $1. Ca đêm trước đó dài hơn hoặc ngắn hơn một giờ.', de: 'Am $1 wird die Uhr umgestellt. Die Nachtschicht davor ist eine Stunde länger oder kürzer.' }],
  [/^Demand (\d+) needs shift (.+), which ward (.+?) .+$/, { vi: 'Nhu cầu ở dòng $1 cần ca $2, nhưng khoa $3 không có ca này.', de: 'Bedarf $1 braucht die Schicht $2, die es auf Station $3 nicht gibt.' }],
  [/^Patients of care level (.+) create no demand: .+$/, { vi: 'Bệnh nhân ở mức chăm sóc $1 không tạo ra nhu cầu vì chưa có định mức nhân sự.', de: 'Patienten der Pflegestufe $1 erzeugen keinen Bedarf, weil ein Personalschlüssel fehlt.' }],
  [/^Ward (.+), shift (.+): (\d+) people with (.+) are needed on (.+), but only (\d+) could work\.$/, { vi: 'Khoa $1, ca $2: ngày $5 cần $3 người có chuyên môn $4, nhưng chỉ $6 người có thể làm.', de: 'Station $1, Schicht $2: Am $5 werden $3 Personen mit $4 gebraucht, aber nur $6 könnten arbeiten.' }],
  [/^The minimum staffing needs (.+) hours, but the contracts give (.+)\. Expect overtime or open shifts\.$/, { vi: 'Mức nhân sự tối thiểu cần $1 giờ, nhưng hợp đồng chỉ có $2 giờ. Có thể phải làm thêm hoặc còn ca trống.', de: 'Die Mindestbesetzung braucht $1 Stunden, die Verträge geben $2. Rechnen Sie mit Überstunden oder offenen Schichten.' }],
  [/^The contract of (.+) has more hours than the weekly limit\.$/, { vi: 'Hợp đồng của $1 có nhiều giờ hơn giới hạn mỗi tuần.', de: 'Der Vertrag von $1 hat mehr Stunden als die Wochengrenze.' }],
  [/^(.+) cannot reach the minimum hours of the period, even working every day\.$/, { vi: '$1 không thể đạt số giờ tối thiểu của kỳ, kể cả khi làm mọi ngày.', de: '$1 kann die Mindeststunden des Zeitraums nicht erreichen, auch nicht mit Arbeit an jedem Tag.' }],
  [/^The qualification (.+) of (.+) ends on (.+)\.$/, { vi: 'Chuyên môn $1 của $2 hết hạn vào $3.', de: 'Die Qualifikation $1 von $2 endet am $3.' }],
  [/^(.+) is locked both to a shift and to a day off on (.+)\.$/, { vi: '$1 vừa bị khóa vào một ca vừa bị khóa ngày nghỉ vào $2.', de: '$1 ist am $2 zugleich auf eine Schicht und auf einen freien Tag fixiert.' }],
  [/^A locked shift of (.+) breaks a rule: (.+)$/, { vi: 'Một ca đã khóa của $1 vi phạm quy định: {2}', de: 'Eine fixierte Schicht von $1 verletzt eine Regel: {2}' }],
  [/^No roster can keep this rule for (.+), because of earlier work or locked days: (.+)$/, { vi: 'Không lịch trực nào đáp ứng được quy định này cho $1 vì công việc trước đó hoặc ngày đã khóa: {2}', de: 'Wegen früherer Arbeit oder fixierter Tage kann kein Dienstplan diese Regel für $1 einhalten: {2}' }],
  // Rotations.
  [/^(.+) holds a line in rotation (.+) and in (.+)\.$/, { vi: '$1 có dòng trong cả lịch luân phiên $2 và $3.', de: '$1 hat eine Zeile in Rotation $2 und in $3.' }],
  [/^(.+) in rotation (.+) does not have the skill (.+)\.$/, { vi: '$1 trong lịch luân phiên $2 không có chuyên môn $3.', de: '$1 in Rotation $2 hat die Qualifikation $3 nicht.' }],
  [/^A line of rotation (.+) holds (.+) hours a week, the contracts (.+)\. The monthly roster then leaves the pattern on some days\.$/, { vi: 'Một dòng của lịch luân phiên $1 có $2 giờ mỗi tuần, còn hợp đồng là $3 giờ. Vì vậy lịch trực sẽ khác mẫu trong một số ngày.', de: 'Eine Zeile der Rotation $1 hat $2 Stunden pro Woche, die Verträge $3. Der Dienstplan weicht dann an einigen Tagen vom Muster ab.' }],
  [/^Rotation (.+): no staff is required on ward (.+) for (.+)\.$/, { vi: 'Lịch luân phiên $1: khoa $2 không cần nhân sự có chuyên môn $3.', de: 'Rotation $1: Auf Station $2 wird für $3 kein Personal benötigt.' }],
  [/^Weekday (\d) needs (\d+) people, but the pattern has only (\d+) lines\.$/, { vi: 'Ngày thứ $1 trong tuần cần $2 người, nhưng mẫu chỉ có $3 dòng.', de: 'Wochentag $1 braucht $2 Personen, das Muster hat aber nur $3 Zeilen.' }],
  [/^Weekday (\d), shift (.+): (\d+) people instead of (\d+)\.$/, { vi: 'Ngày thứ $1 trong tuần, ca $2: $3 người thay vì $4.', de: 'Wochentag $1, Schicht $2: $3 Personen statt $4.' }],
  [/^Unknown forbidden sequence: (.+)\.$/, { vi: 'Thứ tự ca bị cấm không hợp lệ: $1.', de: 'Unbekannte verbotene Folge: $1.' }],
  [/^Forbidden sequence (.+) from day (\d+)\.$/, { vi: 'Thứ tự ca bị cấm $1 từ ngày $2.', de: 'Verbotene Folge $1 ab Tag $2.' }],
  [/^A run of shift (.+) lasts (\d+) days, allowed (\d+) to (\d+)\.$/, { vi: 'Một chuỗi ca $1 kéo dài $2 ngày, cho phép từ $3 đến $4.', de: 'Eine Folge der Schicht $1 dauert $2 Tage, erlaubt sind $3 bis $4.' }],
  [/^A run of (?:work|working days) lasts (\d+) days, allowed (\d+) to (\d+)\.$/, { vi: 'Một chuỗi ngày làm việc kéo dài $1 ngày, cho phép từ $2 đến $3.', de: 'Eine Folge von Arbeitstagen dauert $1 Tage, erlaubt sind $2 bis $3.' }],
  [/^A run of (?:days off|rest) lasts (\d+) days, allowed (\d+) to (\d+)\.$/, { vi: 'Một chuỗi ngày nghỉ kéo dài $1 ngày, cho phép từ $2 đến $3.', de: 'Eine Folge freier Tage dauert $1 Tage, erlaubt sind $2 bis $3.' }],
  // Rules changed for an input.
  [/^Unknown rule: (.+)\.$/, { vi: 'Không có quy định $1.', de: 'Die Regel $1 gibt es nicht.' }],
  [/^Rule (.+) is changed more than once\.$/, { vi: 'Quy định $1 bị đổi nhiều hơn một lần.', de: 'Die Regel $1 ist mehrfach geändert.' }],
  [/^Rule (.+) does not accept this value: (.+)\.$/, { vi: 'Quy định $1 không nhận giá trị này: {2}.', de: 'Die Regel $1 nimmt diesen Wert nicht an: {2}.' }],
  [/^Rule (.+) is looser than the law \((.+)\)\. Please state the reason, such as a collective agreement\.$/, { vi: 'Quy định $1 nới lỏng hơn luật ($2). Hãy nêu lý do, ví dụ thỏa ước lao động tập thể.', de: 'Die Regel $1 ist lockerer als das Gesetz ($2). Bitte nennen Sie den Grund, etwa einen Tarifvertrag.' }],
  // The check of a file on this page.
  [/^Unsupported file type\. Please upload: (.+)$/, { vi: 'Loại tệp này không dùng được. Hãy chọn: $1', de: 'Dieser Dateityp geht nicht. Wählen Sie: $1' }],
  [/^File is too large\. Maximum upload size is (\d+) MB\.$/, { vi: 'Tệp quá lớn, tối đa $1 MB.', de: 'Die Datei ist zu groß, höchstens $1 MB.' }],
  // Something of a shift, a person or a field, and what is wrong with it.
  [/^Shift ([^:]+): (.+)$/, { vi: 'Ca $1: {2}', de: 'Schicht $1: {2}' }],
];

/** `breach` gives the text of a broken rule by its code. */
export function messageIn(lang: LangCode, message: string, breach: (code: string) => string): string {
  // The check of the data puts its own words before the message.
  const plain = message.replace(/^body: (?=Value error, )/, '').replace(/(^|: )Value error, /g, '$1');
  if (lang === 'en') return plain;
  const own = exact[plain];
  if (own) return own[lang];
  const broken = breaches.find(([pattern]) => pattern.test(plain));
  if (broken) return `${breach(broken[1])}.`;
  for (const [pattern, texts] of patterns) {
    const found = pattern.exec(plain);
    if (found) return texts[lang].replace(/\$(\d)|\{(\d)\}|\[(\d)\]/g, (_, as: string, again: string, thing: string) => (as ? found[Number(as)] : again ? listIn(lang, found[Number(again)], breach) : THINGS[found[Number(thing)]]?.[lang] ?? found[Number(thing)]));
  }
  return plain;
}

/**
 * Several messages in a row, each with the person or field it is about before it: "INT01: Too much overtime.; Roster: …".
 * A message that holds a semicolon itself is put together again.
 */
function listIn(lang: LangCode, list: string, breach: (code: string) => string): string {
  const translated = (item: string): string | null => {
    const whole = messageIn(lang, item, breach);
    if (whole !== item) return whole;
    const [, about, message] = /^([^:]+): (.+)$/.exec(item) ?? [];
    const said = message && messageIn(lang, message, breach);
    return said && said !== message ? `${about === 'Roster' ? { vi: 'Lịch trực', de: 'Dienstplan', en: about }[lang] : about}: ${said}` : null;
  };
  const parts = list.split('; ');
  const told: string[] = [];
  for (let at = 0; at < parts.length; at += 1) {
    const alone = translated(parts[at]);
    const joined = alone === null && at + 1 < parts.length ? translated(`${parts[at]}; ${parts[at + 1]}`) : null;
    if (joined !== null) at += 1;
    told.push(joined ?? alone ?? parts[at]);
  }
  return told.join('; ');
}
