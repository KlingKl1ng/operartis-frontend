// The changelog: one list of releases, read by the changelog, the API overview and the dashboard.
//
// Add a release at the TOP of PRODUCT or API, newest first. Every text has en, vi and de. Then run "pnpm build:website",
// which writes the list into changelog.html and api-docs.html, and raise the version behind changelog-data.js in dashboard-app/index.html.
// The board on the changelog page has room for one release per module and day.
//   PRODUCT entry: { id, date: 'YYYY-MM-DD', module, kind, title, points }
//     module: a key of MODULES; kind: 'new' | 'improved' | 'fixed'
//   API entry:     { id, date, area, title, changes: [{ type, text }] }
//     area: a key of MODULES (the API it belongs to); type: 'added' | 'changed' | 'deprecated' | 'removed'
//     'added' is safe for existing integrations; 'changed', 'deprecated' and 'removed' need the customer to act,
//     so say what to do and from which date.
// Code in API texts goes between backticks: `bias_correction`.
(function () {
    const MODULES = {
        forecaster: { en: 'ML Forecaster', vi: 'Dự Báo Học Máy', de: 'ML-Prognose' },
        inventory: { en: 'Inventory Optimizer', vi: 'Tối Ưu Hóa Tồn Kho', de: 'Bestandsoptimierer' },
        abcxyz: { en: 'ABC-XYZ Analysis', vi: 'Phân tích ABC-XYZ', de: 'ABC-XYZ-Analyse' },
        vrp: { en: 'Vehicle Routing', vi: 'Định Tuyến Phương Tiện', de: 'Fahrzeugroutenplanung' },
        container: { en: 'Container Optimization', vi: 'Tối Ưu Hóa Container', de: 'Container-Optimierung' },
        workforce: { en: 'Workforce Scheduling', vi: 'Điều Phối Nhân Sự', de: 'Personaleinsatzplanung' },
        surgery: { en: 'Surgery Scheduling', vi: 'Lập Lịch Phẫu Thuật', de: 'OP-Planung' },
        platform: { en: 'Platform', vi: 'Nền tảng', de: 'Plattform' },
    };

    const PRODUCT = [
        {
            id: '2026-12-21-surgery-new',
            date: '2026-12-21',
            module: 'surgery',
            kind: 'new',
            title: {
                en: 'Surgery Scheduling: a day and a theatre for every operation',
                vi: 'Lập Lịch Phẫu Thuật: ngày mổ và phòng mổ cho từng ca',
                de: 'OP-Planung: ein Tag und ein Saal für jede Operation',
            },
            points: {
                en: [
                    'A new module for hospitals. From your theatres, surgeons, beds and waiting list it plans which operation takes place on which day and in which theatre.',
                    'Theatre time, surgeon hours, equipment, teams and beds are hard limits. Every finished plan is checked again separately, and for each case still waiting you see why.',
                    'When something changes, plan again: the next days stay as they are, and every changed date is listed. Cases can also be moved by hand.',
                    'It can read which surgeons are on duty and how many theatre teams there are from a roster saved in Workforce Scheduling. Cases carry a number only, no patient names.',
                ],
                vi: [
                    'Mô-đun mới cho bệnh viện. Từ phòng mổ, phẫu thuật viên, giường bệnh và danh sách chờ, mô-đun xếp ca nào mổ ngày nào và ở phòng mổ nào.',
                    'Giờ phòng mổ, giờ của phẫu thuật viên, thiết bị, kíp mổ và giường bệnh là điều kiện bắt buộc. Mỗi lịch hoàn chỉnh được kiểm tra lại độc lập, và với mỗi ca còn chờ bạn thấy lý do.',
                    'Khi có thay đổi, hãy lập lịch lại: những ngày sắp tới giữ nguyên, và mọi ngày mổ bị thay đổi được liệt kê. Bạn cũng có thể chuyển ca bằng tay.',
                    'Mô-đun có thể đọc phẫu thuật viên nào đi làm và có bao nhiêu kíp mổ từ lịch trực đã lưu trong Điều Phối Nhân Sự. Mỗi ca chỉ mang mã số, không có tên bệnh nhân.',
                ],
                de: [
                    'Ein neues Modul für Krankenhäuser. Aus Sälen, Operateuren, Betten und Warteliste plant es, welche Operation an welchem Tag in welchem Saal stattfindet.',
                    'Saalzeit, Stunden der Operateure, Ausstattung, Teams und Betten sind feste Grenzen. Jeder fertige Plan wird noch einmal getrennt geprüft, und für jeden wartenden Fall sehen Sie den Grund.',
                    'Ändert sich etwas, planen Sie neu: Die nächsten Tage bleiben, wie sie sind, und jeder geänderte Termin wird aufgelistet. Fälle lassen sich auch von Hand verschieben.',
                    'Aus einem Dienstplan, der in der Personaleinsatzplanung gespeichert ist, liest es, welche Operateure Dienst haben und wie viele OP-Teams es gibt. Fälle tragen nur eine Nummer, keine Patientennamen.',
                ],
            },
        },
        {
            id: '2026-12-18-workforce-new',
            date: '2026-12-18',
            module: 'workforce',
            kind: 'new',
            title: {
                en: 'Workforce Scheduling: rosters for wards and shifts',
                vi: 'Điều Phối Nhân Sự: lịch trực cho các khoa và các ca',
                de: 'Personaleinsatzplanung: Dienstpläne für Stationen und Schichten',
            },
            points: {
                en: [
                    'A new module that plans who works which shift on which ward, for several wards at once.',
                    'Qualifications, rest times, working time limits and leave are hard limits, and every finished roster is checked again before you see it.',
                    'Nights, weekends and wishes for days off are shared fairly, and the result shows how evenly.',
                    'When someone reports sick, the roster is repaired from that day on with as few changes as possible.',
                ],
                vi: [
                    'Mô-đun mới xếp ai trực ca nào ở khoa nào, cho nhiều khoa cùng lúc.',
                    'Chuyên môn, thời gian nghỉ, giới hạn giờ làm và ngày nghỉ phép là điều kiện bắt buộc, và mỗi lịch hoàn chỉnh được kiểm tra lại trước khi hiển thị.',
                    'Ca đêm, cuối tuần và nguyện vọng ngày nghỉ được chia công bằng, và kết quả cho thấy chúng đều đến mức nào.',
                    'Khi có người báo ốm, lịch trực được sửa từ ngày đó trở đi với ít thay đổi nhất có thể.',
                ],
                de: [
                    'Ein neues Modul, das plant, wer in welcher Schicht auf welcher Station arbeitet, für mehrere Stationen auf einmal.',
                    'Qualifikationen, Ruhezeiten, Arbeitszeitgrenzen und Urlaub sind feste Grenzen, und jeder fertige Dienstplan wird vor der Anzeige noch einmal geprüft.',
                    'Nächte, Wochenenden und Wünsche nach freien Tagen werden fair verteilt, und das Ergebnis zeigt, wie gleichmäßig.',
                    'Meldet sich jemand krank, wird der Dienstplan ab diesem Tag mit so wenigen Änderungen wie möglich repariert.',
                ],
            },
        },
        {
            id: '2026-12-18-container-new',
            date: '2026-12-18',
            module: 'container',
            kind: 'new',
            title: {
                en: 'Container Optimization: load plans in 3D',
                vi: 'Tối Ưu Hóa Container: phương án xếp hàng trong 3D',
                de: 'Container-Optimierung: Ladepläne in 3D',
            },
            points: {
                en: [
                    'A new module that loads your goods into as few containers or trucks as possible, and shows the plan in 3D and 2D.',
                    'Goods are loaded in unloading order: those for the first stop are near the door.',
                    'Rotation, the weight a box may carry, the centre of gravity and, for trucks, every axle limit are checked, also after each stop.',
                    'Chilled goods go only into reefers, and dangerous goods of different classes into separate containers.',
                ],
                vi: [
                    'Mô-đun mới xếp hàng của bạn vào ít container hoặc xe tải nhất có thể, và hiển thị phương án trong 3D và 2D.',
                    'Hàng được xếp theo thứ tự dỡ: hàng cho điểm giao đầu tiên nằm gần cửa.',
                    'Hướng xoay, sức nặng một kiện chịu được, trọng tâm và, với xe tải, giới hạn từng trục đều được kiểm tra, kể cả sau mỗi điểm giao.',
                    'Hàng mát chỉ vào container lạnh, và hàng nguy hiểm thuộc các loại khác nhau được xếp vào các container riêng.',
                ],
                de: [
                    'Ein neues Modul, das Ihre Waren in möglichst wenige Container oder Lkw lädt und den Plan in 3D und 2D zeigt.',
                    'Geladen wird in Entladereihenfolge: Waren für den ersten Stopp stehen nahe der Tür.',
                    'Drehung, die Traglast der Packstücke, der Schwerpunkt und bei Lkw jede Achslast werden geprüft, auch nach jedem Stopp.',
                    'Gekühlte Waren kommen nur in Kühlcontainer, Gefahrgut verschiedener Klassen in getrennte Container.',
                ],
            },
        },
        {
            id: '2026-12-16-platform-api-section',
            date: '2026-12-16',
            module: 'platform',
            kind: 'new',
            title: {
                en: 'An API section in the dashboard',
                vi: 'Mục API trong bảng điều khiển',
                de: 'Ein API-Bereich im Dashboard',
            },
            points: {
                en: [
                    'One place for every module with an API, each with its own card. The ML Forecaster is the first.',
                    'For the chosen API: its address, version, last change and your active keys, the full guide with a list of contents, sample files to download, and What\'s new, with a dot when something changed since your last visit.',
                    'The full guides and sample files are for signed-in customers. The public API page now gives an overview of all APIs and links to the guides.',
                ],
                vi: [
                    'Một nơi cho mọi mô-đun có API, mỗi API có thẻ riêng. Dự Báo Học Máy là API đầu tiên.',
                    'Với API đã chọn: địa chỉ, phiên bản, thay đổi gần nhất và các khóa đang hoạt động của bạn, hướng dẫn đầy đủ có mục lục, tệp mẫu để tải về và mục Có gì mới, kèm một chấm khi có thay đổi kể từ lần xem trước.',
                    'Hướng dẫn đầy đủ và tệp mẫu dành cho khách hàng đã đăng nhập. Trang API công khai nay giới thiệu tổng quan tất cả API và dẫn tới các hướng dẫn.',
                ],
                de: [
                    'Ein Ort für jedes Modul mit API, jede mit eigener Karte. Die ML-Prognose ist die erste.',
                    'Für die gewählte API: Adresse, Version, letzte Änderung und Ihre aktiven Schlüssel, die vollständige Anleitung mit Inhaltsverzeichnis, Beispieldateien zum Herunterladen und Neuigkeiten, mit einem Punkt, wenn sich seit Ihrem letzten Besuch etwas geändert hat.',
                    'Die vollständigen Anleitungen und Beispieldateien sind für angemeldete Kunden. Die öffentliche API-Seite gibt jetzt einen Überblick über alle APIs und verweist auf die Anleitungen.',
                ],
            },
        },
        {
            id: '2026-12-15-forecaster-amount',
            date: '2026-12-15',
            module: 'forecaster',
            kind: 'new',
            title: {
                en: 'Spend and other amounts as drivers',
                vi: 'Chi tiêu và các khoản tiền làm nhân tố tác động',
                de: 'Ausgaben und andere Beträge als Treiber',
            },
            points: {
                en: [
                    'A new driver type, Amount, for values that are 0 when nothing happens: advertising spend, a discount in dollars, a coupon budget.',
                    'An amount counts as 0 where the plan is empty and after the plan ends, and its effect is shown per unit, for example +0.26 units for each extra dollar.',
                    'Columns that are never 0, such as a price, cannot be set to Amount: they stay a Level.',
                ],
                vi: [
                    'Loại nhân tố mới, Khoản, cho các giá trị bằng 0 khi không có gì xảy ra: chi phí quảng cáo, mức giảm giá bằng tiền, ngân sách phiếu giảm giá.',
                    'Một khoản được tính là 0 khi kế hoạch để trống và sau khi kế hoạch kết thúc; tác động được hiển thị theo từng đơn vị, ví dụ +0,26 sản phẩm cho mỗi đô la thêm.',
                    'Cột không bao giờ bằng 0, như giá bán, không thể đặt là Khoản: chúng giữ loại Mức.',
                ],
                de: [
                    'Ein neuer Treibertyp, Betrag, für Werte, die 0 sind, wenn nichts passiert: Werbeausgaben, ein Rabatt in Euro, ein Gutscheinbudget.',
                    'Ein Betrag zählt als 0, wo der Plan leer ist und nach dem Ende des Plans; seine Wirkung wird je Einheit gezeigt, zum Beispiel +0,26 Stück je zusätzlichem Euro.',
                    'Spalten, die nie 0 sind, wie ein Preis, können nicht Betrag sein: sie bleiben ein Niveau.',
                ],
            },
        },
        {
            id: '2026-12-13-forecaster-drivers',
            date: '2026-12-13',
            module: 'forecaster',
            kind: 'new',
            title: {
                en: 'Forecasts with drivers: promotions, prices and more',
                vi: 'Dự báo có nhân tố tác động: khuyến mãi, giá bán và hơn nữa',
                de: 'Prognosen mit Treibern: Aktionen, Preise und mehr',
            },
            points: {
                en: [
                    'Add columns such as a promotion flag or a price to your file, and the forecast measures how much each one moves demand.',
                    'Give the plan for the coming periods in the same file; the results show each driver\'s effect with its range, and a what-if table to try other plans.',
                    'LightGBM is available as an extra model on request.',
                    'Horizontal files are previewed with the dates in columns, as in the file, and the template menu offers three ready files.',
                ],
                vi: [
                    'Thêm các cột như cờ khuyến mãi hoặc giá bán vào tệp, và mô hình đo mỗi cột làm nhu cầu thay đổi bao nhiêu.',
                    'Nhập kế hoạch cho các kỳ tới ngay trong tệp; kết quả hiển thị tác động của từng nhân tố kèm khoảng tin cậy, và một bảng giả định để thử kế hoạch khác.',
                    'LightGBM có thể dùng làm mô hình bổ sung khi chọn.',
                    'Tệp dạng ngang được xem trước với ngày theo cột, giống trong tệp, và menu mẫu có ba tệp dựng sẵn.',
                ],
                de: [
                    'Fügen Sie Spalten wie eine Aktionsmarke oder einen Preis in Ihre Datei ein, und die Prognose misst, wie stark jede die Nachfrage bewegt.',
                    'Geben Sie den Plan für die kommenden Perioden in derselben Datei an; die Ergebnisse zeigen die Wirkung jedes Treibers mit ihrer Spanne und eine Was-wäre-wenn-Tabelle für andere Pläne.',
                    'LightGBM steht auf Wunsch als zusätzliches Modell bereit.',
                    'Horizontale Dateien werden mit den Daten in Spalten angezeigt, wie in der Datei, und das Vorlagenmenü bietet drei fertige Dateien.',
                ],
            },
        },
        {
            id: '2026-12-11-forecaster-unusual-values',
            date: '2026-12-11',
            module: 'forecaster',
            kind: 'improved',
            title: {
                en: 'Unusual values, WAPE and two multi-seasonal models',
                vi: 'Giá trị bất thường, WAPE và hai mô hình đa mùa vụ',
                de: 'Ungewöhnliche Werte, WAPE und zwei mehrsaisonale Modelle',
            },
            points: {
                en: [
                    'The data window lists unusual values, and you decide for each one whether to keep it or set it aside.',
                    'Results add WAPE, an error percentage that a single period with very low sales cannot dominate.',
                    'AutoTBATS and AutoMFLES can be selected for data with two seasonal cycles, such as days within weeks.',
                ],
                vi: [
                    'Cửa sổ dữ liệu liệt kê các giá trị bất thường, và bạn quyết định giữ lại hay để riêng từng giá trị.',
                    'Kết quả có thêm WAPE, tỷ lệ sai số không bị một kỳ có doanh số rất thấp chi phối.',
                    'Có thể chọn AutoTBATS và AutoMFLES cho dữ liệu có hai chu kỳ mùa vụ, như ngày trong tuần.',
                ],
                de: [
                    'Das Datenfenster listet ungewöhnliche Werte, und Sie entscheiden für jeden, ob er bleibt oder beiseitegelegt wird.',
                    'Die Ergebnisse enthalten zusätzlich WAPE, einen Fehlerprozentsatz, den eine einzelne Periode mit sehr geringem Absatz nicht dominieren kann.',
                    'AutoTBATS und AutoMFLES lassen sich für Daten mit zwei Saisonzyklen wählen, etwa Tage innerhalb der Woche.',
                ],
            },
        },
        {
            id: '2026-12-10-forecaster-uncertainty',
            date: '2026-12-10',
            module: 'forecaster',
            kind: 'new',
            title: {
                en: 'Forecast uncertainty and slow-moving products',
                vi: 'Độ bất định của dự báo và sản phẩm bán chậm',
                de: 'Prognoseunsicherheit und Langsamdreher',
            },
            points: {
                en: [
                    'Each forecast shows a band of likely demand, measured from the model\'s past errors on your own data.',
                    'Products are classed as steady, erratic, intermittent or lumpy, and an optional bias correction removes a forecast that is steadily too high or too low.',
                    'Croston, SBA and TSB forecast products with many periods without a sale.',
                    'The Inventory Optimizer uses these errors when it plans from a forecast run.',
                ],
                vi: [
                    'Mỗi dự báo hiển thị một dải nhu cầu có khả năng xảy ra, đo từ sai số trong quá khứ của mô hình trên chính dữ liệu của bạn.',
                    'Sản phẩm được phân loại ổn định, thất thường, gián đoạn hoặc cục bộ, và tùy chọn hiệu chỉnh độ lệch loại bỏ dự báo luôn cao hoặc luôn thấp.',
                    'Croston, SBA và TSB dự báo các sản phẩm có nhiều kỳ không bán được.',
                    'Tối Ưu Hóa Tồn Kho dùng các sai số này khi lập kế hoạch từ một lần chạy dự báo.',
                ],
                de: [
                    'Jede Prognose zeigt ein Band der wahrscheinlichen Nachfrage, gemessen an den früheren Fehlern des Modells auf Ihren eigenen Daten.',
                    'Produkte werden als stetig, schwankend, sporadisch oder klumpig eingestuft, und eine optionale Bias-Korrektur entfernt eine Prognose, die stets zu hoch oder zu niedrig liegt.',
                    'Croston, SBA und TSB prognostizieren Produkte mit vielen Perioden ohne Verkauf.',
                    'Der Bestandsoptimierer nutzt diese Fehler, wenn er aus einem Prognoselauf plant.',
                ],
            },
        },
        {
            id: '2026-12-10-inventory-input-table',
            date: '2026-12-10',
            module: 'inventory',
            kind: 'improved',
            title: {
                en: 'Defaults for every field of the input table',
                vi: 'Giá trị mặc định cho mọi trường của bảng đầu vào',
                de: 'Standardwerte für jedes Feld der Eingabetabelle',
            },
            points: {
                en: [
                    'Every column of the input table, including open orders and backorders, can take a default that applies to all products.',
                    'Changes in the table are kept until you choose Save changes, and Cancel puts the table back.',
                ],
                vi: [
                    'Mọi cột của bảng đầu vào, kể cả đơn hàng đang về và đơn hàng nợ, đều có thể đặt giá trị mặc định cho tất cả sản phẩm.',
                    'Các thay đổi trong bảng được giữ cho đến khi bạn chọn Lưu thay đổi, và Hủy đưa bảng về như cũ.',
                ],
                de: [
                    'Jede Spalte der Eingabetabelle, auch offene Bestellungen und Rückstände, kann einen Standardwert für alle Produkte erhalten.',
                    'Änderungen in der Tabelle bleiben bestehen, bis Sie Änderungen speichern wählen, und Abbrechen stellt die Tabelle wieder her.',
                ],
            },
        },
        {
            id: '2026-12-09-vrp-map',
            date: '2026-12-09',
            module: 'vrp',
            kind: 'improved',
            title: {
                en: 'Timeline linked to the map, and a wider search for the best plan',
                vi: 'Dòng thời gian liên kết với bản đồ, và tìm kiếm rộng hơn cho kế hoạch tốt nhất',
                de: 'Zeitleiste mit der Karte verknüpft und eine breitere Suche nach dem besten Plan',
            },
            points: {
                en: [
                    'Choosing a stop on the timeline shows it on the map and in the routes list.',
                    'Each solve searches from several starting points side by side and keeps the cheapest plan.',
                ],
                vi: [
                    'Chọn một điểm dừng trên dòng thời gian sẽ hiển thị điểm đó trên bản đồ và trong danh sách tuyến.',
                    'Mỗi lần giải tìm kiếm từ nhiều điểm xuất phát song song và giữ kế hoạch có chi phí thấp nhất.',
                ],
                de: [
                    'Ein Halt auf der Zeitleiste wird auf der Karte und in der Tourenliste gezeigt.',
                    'Jede Berechnung sucht von mehreren Startpunkten nebeneinander und behält den günstigsten Plan.',
                ],
            },
        },
        {
            id: '2026-12-08-inventory-per-product-policy',
            date: '2026-12-08',
            module: 'inventory',
            kind: 'new',
            title: {
                en: 'A policy per product, and a page that works on phones',
                vi: 'Chính sách riêng cho từng sản phẩm, và trang dùng tốt trên điện thoại',
                de: 'Eine Politik je Produkt und eine Seite, die auf dem Telefon funktioniert',
            },
            points: {
                en: [
                    'Each product can run with its own inventory policy within one batch.',
                    'The product page, the overview and the playback bar are laid out for phones.',
                ],
                vi: [
                    'Mỗi sản phẩm có thể chạy với chính sách tồn kho riêng trong cùng một lô.',
                    'Trang sản phẩm, trang tổng quan và thanh phát lại được bố trí cho điện thoại.',
                ],
                de: [
                    'Jedes Produkt kann innerhalb eines Laufs mit seiner eigenen Bestandspolitik gerechnet werden.',
                    'Produktseite, Übersicht und Wiedergabeleiste sind für Telefone gestaltet.',
                ],
            },
        },
        {
            id: '2026-12-07-abcxyz-library',
            date: '2026-12-07',
            module: 'abcxyz',
            kind: 'new',
            title: {
                en: 'Saved datasets and a clearer Pareto chart',
                vi: 'Bộ dữ liệu đã lưu và biểu đồ Pareto rõ ràng hơn',
                de: 'Gespeicherte Datensätze und ein klareres Pareto-Diagramm',
            },
            points: {
                en: [
                    'Load data by upload, from a template or from your private library of saved datasets.',
                    'Hovering the Pareto curve lists the products up to that point and explains the A and B limits.',
                ],
                vi: [
                    'Nạp dữ liệu bằng cách tải lên, từ tệp mẫu hoặc từ thư viện bộ dữ liệu riêng đã lưu.',
                    'Di chuột trên đường Pareto liệt kê các sản phẩm đến điểm đó và giải thích các ngưỡng A và B.',
                ],
                de: [
                    'Laden Sie Daten per Upload, aus einer Vorlage oder aus Ihrer privaten Bibliothek gespeicherter Datensätze.',
                    'Beim Überfahren der Pareto-Kurve erscheinen die Produkte bis zu diesem Punkt und eine Erklärung der Grenzen A und B.',
                ],
            },
        },
        {
            id: '2026-12-06-inventory-rsq',
            date: '2026-12-06',
            module: 'inventory',
            kind: 'new',
            title: {
                en: 'The (r, s, q) policy: order a fixed quantity in whole lots',
                vi: 'Chính sách (r, s, q): đặt một lượng cố định theo lô nguyên',
                de: 'Die (r, s, q)-Politik: eine feste Menge in ganzen Losen bestellen',
            },
            points: {
                en: [
                    'Next to (r, s, S), you can choose (r, s, q): when stock falls to s, order q, or a whole multiple of q.',
                    'The overview shows the policy in use, and the help panel explains it.',
                ],
                vi: [
                    'Bên cạnh (r, s, S), bạn có thể chọn (r, s, q): khi tồn kho xuống đến s, đặt q hoặc một bội số nguyên của q.',
                    'Trang tổng quan hiển thị chính sách đang dùng, và bảng trợ giúp giải thích chính sách đó.',
                ],
                de: [
                    'Neben (r, s, S) können Sie (r, s, q) wählen: fällt der Bestand auf s, wird q oder ein ganzes Vielfaches von q bestellt.',
                    'Die Übersicht zeigt die verwendete Politik, und das Hilfefenster erklärt sie.',
                ],
            },
        },
        {
            id: '2026-12-04-inventory-order-today',
            date: '2026-12-04',
            module: 'inventory',
            kind: 'new',
            title: {
                en: 'What to order today',
                vi: 'Cần đặt hàng gì hôm nay',
                de: 'Was heute zu bestellen ist',
            },
            points: {
                en: [
                    'The first review is now an exact decision: it tells you what to order today, taking open orders and backorders into account.',
                    'The period service level (alpha_p) is shown next to the cycle service level (alpha_c).',
                ],
                vi: [
                    'Lần xem xét đầu tiên giờ là một quyết định chính xác: cho biết cần đặt gì hôm nay, có tính đơn hàng đang về và đơn hàng nợ.',
                    'Mức phục vụ theo kỳ (alpha_p) được hiển thị cạnh mức phục vụ theo chu kỳ (alpha_c).',
                ],
                de: [
                    'Die erste Überprüfung ist jetzt eine exakte Entscheidung: sie sagt, was heute zu bestellen ist, mit offenen Bestellungen und Rückständen.',
                    'Der Periodenservicegrad (alpha_p) steht neben dem Zyklusservicegrad (alpha_c).',
                ],
            },
        },
        {
            id: '2026-12-03-inventory-inputs',
            date: '2026-12-03',
            module: 'inventory',
            kind: 'new',
            title: {
                en: 'A new inventory page with saved inputs',
                vi: 'Trang tồn kho mới với dữ liệu đầu vào đã lưu',
                de: 'Eine neue Bestandsseite mit gespeicherten Eingaben',
            },
            points: {
                en: [
                    'Start from an upload, a template or a forecast run, and save the input with versions.',
                    'A batch can run directly from a forecast run, so the forecast and its errors flow into the policy.',
                ],
                vi: [
                    'Bắt đầu từ tệp tải lên, tệp mẫu hoặc một lần chạy dự báo, và lưu dữ liệu đầu vào theo phiên bản.',
                    'Một lô có thể chạy trực tiếp từ lần chạy dự báo, nên dự báo và sai số của nó đi thẳng vào chính sách.',
                ],
                de: [
                    'Beginnen Sie mit einem Upload, einer Vorlage oder einem Prognoselauf und speichern Sie die Eingabe mit Versionen.',
                    'Ein Lauf kann direkt aus einem Prognoselauf starten, sodass die Prognose und ihre Fehler in die Politik einfließen.',
                ],
            },
        },
        {
            id: '2026-11-30-platform-dashboard',
            date: '2026-11-30',
            module: 'platform',
            kind: 'improved',
            title: {
                en: 'A new dashboard overview',
                vi: 'Trang tổng quan mới của bảng điều khiển',
                de: 'Eine neue Dashboard-Übersicht',
            },
            points: {
                en: [
                    'The overview shows the last 30 days for all modules, with a daily activity chart and the start time of each run.',
                    'Times follow the time zone of your profile or your device.',
                ],
                vi: [
                    'Trang tổng quan hiển thị 30 ngày gần nhất cho tất cả mô-đun, kèm biểu đồ hoạt động theo ngày và thời điểm bắt đầu của từng lần chạy.',
                    'Thời gian theo múi giờ trong hồ sơ hoặc trên thiết bị của bạn.',
                ],
                de: [
                    'Die Übersicht zeigt die letzten 30 Tage für alle Module, mit einem täglichen Aktivitätsdiagramm und der Startzeit jedes Laufs.',
                    'Zeiten folgen der Zeitzone Ihres Profils oder Ihres Geräts.',
                ],
            },
        },
        {
            id: '2026-11-13-vrp-scenarios',
            date: '2026-11-13',
            module: 'vrp',
            kind: 'new',
            title: {
                en: 'Saved scenarios and a faster route search',
                vi: 'Kịch bản đã lưu và tìm tuyến nhanh hơn',
                de: 'Gespeicherte Szenarien und eine schnellere Tourensuche',
            },
            points: {
                en: [
                    'Save scenarios in a private library with versions, or start from a built-in template.',
                    'Customers can be left out of a plan without deleting them.',
                    'A new search engine finds better routes, and a solve always returns a plan when its time limit is reached.',
                ],
                vi: [
                    'Lưu kịch bản trong thư viện riêng theo phiên bản, hoặc bắt đầu từ mẫu có sẵn.',
                    'Có thể bỏ khách hàng ra khỏi kế hoạch mà không cần xóa.',
                    'Bộ máy tìm kiếm mới cho tuyến tốt hơn, và khi hết thời gian giải vẫn luôn trả về một kế hoạch.',
                ],
                de: [
                    'Speichern Sie Szenarien in einer privaten Bibliothek mit Versionen oder starten Sie mit einer mitgelieferten Vorlage.',
                    'Kunden lassen sich aus einem Plan herausnehmen, ohne sie zu löschen.',
                    'Eine neue Suchmaschine findet bessere Touren, und eine Berechnung liefert immer einen Plan, wenn ihr Zeitlimit erreicht ist.',
                ],
            },
        },
    ];

    const API = [
        {
            id: '2026-12-16-api-forecaster',
            date: '2026-12-16',
            area: 'forecaster',
            title: {
                en: 'The guide and the OpenAPI description move into the dashboard',
                vi: 'Hướng dẫn và mô tả OpenAPI chuyển vào bảng điều khiển',
                de: 'Anleitung und OpenAPI-Beschreibung ziehen ins Dashboard',
            },
            changes: [
                { type: 'added', text: {
                    en: 'The full guide, the sample files and an `openapi.json` for the Forecast API are in the dashboard under API → ML Forecaster, after sign-in.',
                    vi: 'Hướng dẫn đầy đủ, tệp mẫu và `openapi.json` của API Dự báo nằm trong bảng điều khiển, mục API → Dự Báo Học Máy, sau khi đăng nhập.',
                    de: 'Die vollständige Anleitung, die Beispieldateien und eine `openapi.json` der Prognose-API finden Sie nach der Anmeldung im Dashboard unter API → ML-Prognose.',
                } },
                { type: 'removed', text: {
                    en: '`/docs`, `/redoc` and `/openapi.json` on `api.operartis.io` are no longer public, from 16 December 2026. If a tool reads `/openapi.json`, download `openapi.json` from the Sample files tab instead. The API addresses and their behaviour do not change.',
                    vi: '`/docs`, `/redoc` và `/openapi.json` trên `api.operartis.io` không còn công khai từ ngày 16 tháng 12 năm 2026. Nếu một công cụ đọc `/openapi.json`, hãy tải `openapi.json` từ thẻ Tệp mẫu. Các địa chỉ API và cách hoạt động không thay đổi.',
                    de: '`/docs`, `/redoc` und `/openapi.json` auf `api.operartis.io` sind ab dem 16. Dezember 2026 nicht mehr öffentlich. Wenn ein Werkzeug `/openapi.json` liest, laden Sie stattdessen `openapi.json` im Reiter Beispieldateien herunter. Die API-Adressen und ihr Verhalten ändern sich nicht.',
                } },
            ],
        },
        {
            id: '2026-12-15-api-forecaster',
            date: '2026-12-15',
            area: 'forecaster',
            title: {
                en: 'Bias correction and drivers in JSON jobs',
                vi: 'Hiệu chỉnh độ lệch và nhân tố tác động trong tác vụ JSON',
                de: 'Bias-Korrektur und Treiber in JSON-Aufträgen',
            },
            changes: [
                { type: 'added', text: {
                    en: '`bias_correction` on jobs: `on` or `off` as a form field, `true` or `false` in JSON. Default off.',
                    vi: '`bias_correction` cho tác vụ: `on` hoặc `off` trong trường biểu mẫu, `true` hoặc `false` trong JSON. Mặc định tắt.',
                    de: '`bias_correction` für Aufträge: `on` oder `off` als Formularfeld, `true` oder `false` in JSON. Standard aus.',
                } },
                { type: 'added', text: {
                    en: '`drivers` for JSON jobs and the JSON preview with long rows: each driver is a field on the row; a row without a quantity after the last sale is a plan row.',
                    vi: '`drivers` cho tác vụ JSON và xem trước JSON với dạng dòng dọc: mỗi nhân tố là một trường trên dòng; dòng không có số lượng sau lần bán cuối là dòng kế hoạch.',
                    de: '`drivers` für JSON-Aufträge und die JSON-Vorschau mit langen Zeilen: jeder Treiber ist ein Feld der Zeile; eine Zeile ohne Menge nach dem letzten Verkauf ist eine Planzeile.',
                } },
                { type: 'added', text: {
                    en: 'Driver type `amount` (0 = none), next to `event` and `level`.',
                    vi: 'Loại nhân tố `amount` (0 = không có), bên cạnh `event` và `level`.',
                    de: 'Treibertyp `amount` (0 = keiner), neben `event` und `level`.',
                } },
                { type: 'added', text: {
                    en: '`GET /capabilities` lists `bias_correction`, `preparation.unusual_values` and `drivers.json`.',
                    vi: '`GET /capabilities` liệt kê `bias_correction`, `preparation.unusual_values` và `drivers.json`.',
                    de: '`GET /capabilities` nennt `bias_correction`, `preparation.unusual_values` und `drivers.json`.',
                } },
            ],
        },
        {
            id: '2026-12-13-api-forecaster',
            date: '2026-12-13',
            area: 'forecaster',
            title: {
                en: 'Drivers in file jobs, and LightGBM',
                vi: 'Nhân tố tác động trong tác vụ tệp, và LightGBM',
                de: 'Treiber in Dateiaufträgen und LightGBM',
            },
            changes: [
                { type: 'added', text: {
                    en: 'Form field `drivers` on file jobs and file previews (vertical files): the driver columns with their type, direction and scale.',
                    vi: 'Trường biểu mẫu `drivers` cho tác vụ tệp và xem trước tệp (tệp dạng dọc): các cột nhân tố cùng loại, chiều tác động và thang đo.',
                    de: 'Formularfeld `drivers` für Dateiaufträge und Dateivorschauen (vertikale Dateien): die Treiberspalten mit Typ, Richtung und Skala.',
                } },
                { type: 'added', text: {
                    en: 'Results carry a `drivers` object per item with each driver\'s effect and range, and may name `regression_drivers`.',
                    vi: 'Kết quả có đối tượng `drivers` cho từng mặt hàng với tác động và khoảng của mỗi nhân tố, và có thể nêu `regression_drivers`.',
                    de: 'Ergebnisse enthalten je Artikel ein Objekt `drivers` mit Wirkung und Spanne jedes Treibers und können `regression_drivers` nennen.',
                } },
                { type: 'added', text: {
                    en: 'Model `lightgbm`, run only when `selected_models` names it.',
                    vi: 'Mô hình `lightgbm`, chỉ chạy khi `selected_models` có tên mô hình này.',
                    de: 'Modell `lightgbm`, läuft nur, wenn `selected_models` es nennt.',
                } },
            ],
        },
        {
            id: '2026-12-11-api-forecaster',
            date: '2026-12-11',
            area: 'forecaster',
            title: {
                en: 'Unusual values, WAPE and multi-seasonal models',
                vi: 'Giá trị bất thường, WAPE và mô hình đa mùa vụ',
                de: 'Ungewöhnliche Werte, WAPE und mehrsaisonale Modelle',
            },
            changes: [
                { type: 'added', text: {
                    en: '`outlier_resolutions` in `preparation`: `keep` or `exclude` per item and date. A value set aside is reported in `set_aside_actual` and counted in `set_aside_count`.',
                    vi: '`outlier_resolutions` trong `preparation`: `keep` hoặc `exclude` theo mặt hàng và ngày. Giá trị để riêng được báo trong `set_aside_actual` và đếm trong `set_aside_count`.',
                    de: '`outlier_resolutions` in `preparation`: `keep` oder `exclude` je Artikel und Datum. Ein beiseitegelegter Wert steht in `set_aside_actual` und zählt in `set_aside_count`.',
                } },
                { type: 'added', text: {
                    en: '`wape_validation` next to the other validation errors.',
                    vi: '`wape_validation` bên cạnh các sai số kiểm định khác.',
                    de: '`wape_validation` neben den anderen Validierungsfehlern.',
                } },
                { type: 'added', text: {
                    en: 'Models `autotbats` and `automfles`, run only when `selected_models` names them.',
                    vi: 'Mô hình `autotbats` và `automfles`, chỉ chạy khi `selected_models` có tên các mô hình này.',
                    de: 'Modelle `autotbats` und `automfles`, laufen nur, wenn `selected_models` sie nennt.',
                } },
            ],
        },
        {
            id: '2026-12-10-api-forecaster',
            date: '2026-12-10',
            area: 'forecaster',
            title: {
                en: 'Past errors, quantiles and slow-mover models',
                vi: 'Sai số quá khứ, phân vị và mô hình cho hàng bán chậm',
                de: 'Frühere Fehler, Quantile und Modelle für Langsamdreher',
            },
            changes: [
                { type: 'added', text: {
                    en: 'Models `croston`, `sba` and `tsb`, listed under `slow_mover_models` in `GET /capabilities`. The automatic model sets do not include them.',
                    vi: 'Mô hình `croston`, `sba` và `tsb`, liệt kê trong `slow_mover_models` của `GET /capabilities`. Các bộ mô hình tự động không gồm chúng.',
                    de: 'Modelle `croston`, `sba` und `tsb`, aufgeführt unter `slow_mover_models` in `GET /capabilities`. Die automatischen Modellsätze enthalten sie nicht.',
                } },
                { type: 'added', text: {
                    en: 'Results carry `error_backtest` (past errors by lead), `demand_class`, and `quantiles` on future rows with `quantile_bands`.',
                    vi: 'Kết quả có `error_backtest` (sai số quá khứ theo kỳ dự báo), `demand_class`, và `quantiles` trên các dòng tương lai cùng `quantile_bands`.',
                    de: 'Ergebnisse enthalten `error_backtest` (frühere Fehler je Vorlauf), `demand_class` und `quantiles` in den Zukunftszeilen mit `quantile_bands`.',
                } },
            ],
        },
        {
            id: '2026-12-03-api-forecaster',
            date: '2026-12-03',
            area: 'forecaster',
            title: {
                en: 'Forecast export',
                vi: 'Xuất dự báo',
                de: 'Prognoseexport',
            },
            changes: [
                { type: 'added', text: {
                    en: '`GET /api/v1/forecaster/jobs/{job_id}/forecast-export`: the forecast of a finished job in the form the Inventory Optimizer reads.',
                    vi: '`GET /api/v1/forecaster/jobs/{job_id}/forecast-export`: dự báo của một tác vụ đã xong, theo dạng Tối Ưu Hóa Tồn Kho đọc được.',
                    de: '`GET /api/v1/forecaster/jobs/{job_id}/forecast-export`: die Prognose eines fertigen Auftrags in der Form, die der Bestandsoptimierer liest.',
                } },
            ],
        },
        {
            id: '2026-09-13-api-forecaster',
            date: '2026-09-13',
            area: 'forecaster',
            title: {
                en: 'Missing-data preparation and previews',
                vi: 'Chuẩn bị dữ liệu thiếu và xem trước',
                de: 'Aufbereitung fehlender Daten und Vorschau',
            },
            changes: [
                { type: 'added', text: {
                    en: '`POST /api/v1/forecaster/preview/json` and `POST /api/v1/forecaster/preview`: check gaps and the fill policy before a job.',
                    vi: '`POST /api/v1/forecaster/preview/json` và `POST /api/v1/forecaster/preview`: kiểm tra chỗ thiếu và cách điền trước khi chạy tác vụ.',
                    de: '`POST /api/v1/forecaster/preview/json` und `POST /api/v1/forecaster/preview`: Lücken und Auffüllregel vor einem Auftrag prüfen.',
                } },
                { type: 'added', text: {
                    en: '`preparation` on file and JSON jobs. Requests without it keep the strict validation, so clean-input integrations need no change.',
                    vi: '`preparation` cho tác vụ tệp và JSON. Yêu cầu không có trường này vẫn được kiểm tra chặt như trước, nên tích hợp với dữ liệu đầy đủ không cần thay đổi.',
                    de: '`preparation` für Datei- und JSON-Aufträge. Anfragen ohne das Feld werden weiter streng geprüft; Integrationen mit vollständigen Daten brauchen keine Änderung.',
                } },
                { type: 'added', text: {
                    en: 'Prepared results may carry `preparation`, `imputed_count`, `prepared_actual` and `preparation_method`.',
                    vi: 'Kết quả đã chuẩn bị có thể có `preparation`, `imputed_count`, `prepared_actual` và `preparation_method`.',
                    de: 'Aufbereitete Ergebnisse können `preparation`, `imputed_count`, `prepared_actual` und `preparation_method` enthalten.',
                } },
            ],
        },
        {
            id: '2026-09-12-api-forecaster',
            date: '2026-09-12',
            area: 'forecaster',
            title: {
                en: 'Vertical files',
                vi: 'Tệp dạng dọc',
                de: 'Vertikale Dateien',
            },
            changes: [
                { type: 'added', text: {
                    en: '`data_format=vertical` with `date_col_idx` and `quantity_col_idx`: one row per item and date. Horizontal requests work as before.',
                    vi: '`data_format=vertical` với `date_col_idx` và `quantity_col_idx`: mỗi dòng một mặt hàng và một ngày. Yêu cầu dạng ngang vẫn hoạt động như trước.',
                    de: '`data_format=vertical` mit `date_col_idx` und `quantity_col_idx`: eine Zeile je Artikel und Datum. Horizontale Anfragen funktionieren wie bisher.',
                } },
            ],
        },
        {
            id: '2026-09-10-api-forecaster',
            date: '2026-09-10',
            area: 'forecaster',
            title: {
                en: 'Validation details',
                vi: 'Chi tiết kiểm định',
                de: 'Details der Validierung',
            },
            changes: [
                { type: 'added', text: {
                    en: 'Results carry `validation_summary`, `validation_forecasts` and `final_training_periods`. Jobs run before this date do not have them.',
                    vi: 'Kết quả có `validation_summary`, `validation_forecasts` và `final_training_periods`. Các tác vụ chạy trước ngày này không có các trường đó.',
                    de: 'Ergebnisse enthalten `validation_summary`, `validation_forecasts` und `final_training_periods`. Vor diesem Datum gelaufene Aufträge haben sie nicht.',
                } },
            ],
        },
        {
            id: '2026-09-08-api-forecaster',
            date: '2026-09-08',
            area: 'forecaster',
            title: {
                en: 'Ranked model fallback and TES seasonality',
                vi: 'Thay thế mô hình theo thứ hạng và tính mùa vụ của TES',
                de: 'Modellersatz nach Rang und TES-Saisonalität',
            },
            changes: [
                { type: 'changed', text: {
                    en: 'New jobs retry the next-best validated model when the winner fails its final fit, and TES chooses additive or multiplicative seasonality by validation. Forecasts and scores can differ from earlier runs with the same input; stored jobs are not recomputed. Requests need no change.',
                    vi: 'Tác vụ mới thử mô hình đã kiểm định tốt kế tiếp khi mô hình thắng không khớp được ở lần cuối, và TES chọn mùa vụ cộng hay nhân theo kiểm định. Dự báo và điểm số có thể khác các lần chạy trước với cùng dữ liệu; tác vụ đã lưu không được tính lại. Yêu cầu không cần thay đổi.',
                    de: 'Neue Aufträge versuchen das nächstbeste validierte Modell, wenn der Gewinner in der letzten Anpassung scheitert, und TES wählt additive oder multiplikative Saisonalität per Validierung. Prognosen und Werte können von früheren Läufen mit denselben Daten abweichen; gespeicherte Aufträge werden nicht neu berechnet. Anfragen brauchen keine Änderung.',
                } },
                { type: 'added', text: {
                    en: 'Results carry `requested_models`, `initially_selected_model` and `model_configuration`, and the Excel export adds matching columns.',
                    vi: 'Kết quả có `requested_models`, `initially_selected_model` và `model_configuration`, và tệp Excel xuất ra có thêm các cột tương ứng.',
                    de: 'Ergebnisse enthalten `requested_models`, `initially_selected_model` und `model_configuration`, und der Excel-Export erhält passende Spalten.',
                } },
            ],
        },
        {
            id: '2026-09-06-api-forecaster',
            date: '2026-09-06',
            area: 'forecaster',
            title: {
                en: 'The Forecast API',
                vi: 'API Dự báo',
                de: 'Die Prognose-API',
            },
            changes: [
                { type: 'added', text: {
                    en: 'API keys, file jobs (`POST /api/v1/forecaster/jobs`), JSON jobs (`POST /api/v1/forecaster/jobs/json`), job status, results and Excel export, and `value_domain` for signed series.',
                    vi: 'Khóa API, tác vụ tệp (`POST /api/v1/forecaster/jobs`), tác vụ JSON (`POST /api/v1/forecaster/jobs/json`), trạng thái tác vụ, kết quả và xuất Excel, cùng `value_domain` cho chuỗi có giá trị âm.',
                    de: 'API-Schlüssel, Dateiaufträge (`POST /api/v1/forecaster/jobs`), JSON-Aufträge (`POST /api/v1/forecaster/jobs/json`), Auftragsstatus, Ergebnisse und Excel-Export sowie `value_domain` für Reihen mit Vorzeichen.',
                } },
            ],
        },
    ];

    window.OPERARTIS_CHANGELOG = { MODULES, PRODUCT, API };
})();
