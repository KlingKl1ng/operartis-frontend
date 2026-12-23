// The customer APIs of Operartis: one entry per module that has an API. Read by the dashboard's API
// section and by the public overview page (api-docs.html).
//
// To add a module API: add an entry here (id = the backend's key in API_GUIDES in backend/api_docs.py,
// area = its key in changelog-data.js MODULES, so its API changelog entries are found), then add its guide
// to API_GUIDES. Every text has en, vi and de. The full guides themselves are only served to signed-in users.
// After a change run "pnpm build:website", which writes the list into api-docs.html, and raise the version behind
// operartis-api-catalog.js in dashboard-app/index.html.
(function () {
    const APIS = [
        {
            id: 'forecaster',
            area: 'forecaster',
            version: 'v1',
            basePath: '/api/v1/forecaster',
            name: { en: 'ML Forecaster', vi: 'Dự Báo Học Máy', de: 'ML-Prognose' },
            summary: {
                en: 'Forecasts from your sales history: send history as JSON or a CSV or Excel file, poll the job, then read the forecast.',
                vi: 'Dự báo từ lịch sử bán hàng: gửi dữ liệu lịch sử dạng JSON hoặc tệp CSV, Excel, kiểm tra tác vụ, rồi đọc kết quả dự báo.',
                de: 'Prognosen aus Ihrer Absatzhistorie: Historie als JSON oder als CSV- oder Excel-Datei senden, den Auftrag abfragen und die Prognose lesen.',
            },
            features: {
                en: [
                    'JSON rows, or CSV and Excel files laid out horizontally or vertically',
                    'A preview of gaps and how they will be filled, before you run',
                    'Drivers such as promotions and prices, including planned values',
                    'Automatic model choice, or the models you pick',
                    'Results as JSON, as an Excel file, or in a format for planning systems',
                ],
                vi: [
                    'Dòng JSON, hoặc tệp CSV và Excel dạng ngang hay dạng dọc',
                    'Xem trước các khoảng trống và cách chúng được lấp, trước khi chạy',
                    'Nhân tố tác động như khuyến mãi và giá, kể cả giá trị kế hoạch',
                    'Tự động chọn mô hình, hoặc dùng các mô hình bạn chọn',
                    'Kết quả dạng JSON, tệp Excel, hoặc định dạng cho hệ thống lập kế hoạch',
                ],
                de: [
                    'JSON-Zeilen oder CSV- und Excel-Dateien, horizontal oder vertikal aufgebaut',
                    'Eine Vorschau der Lücken und wie sie gefüllt werden, vor dem Lauf',
                    'Treiber wie Aktionen und Preise, auch mit Planwerten',
                    'Automatische Modellwahl oder die Modelle Ihrer Wahl',
                    'Ergebnisse als JSON, als Excel-Datei oder in einem Format für Planungssysteme',
                ],
            },
            // What each downloadable file is, by the name the backend serves it under
            files: {
                'sample_input.json': {
                    en: 'A complete JSON job with journal-style rows: one row per product and date.',
                    vi: 'Một tác vụ JSON hoàn chỉnh với các dòng dạng nhật ký: mỗi dòng một sản phẩm và một ngày.',
                    de: 'Ein vollständiger JSON-Auftrag mit Zeilen im Journalformat: eine Zeile je Produkt und Datum.',
                },
                'sample_input.csv': {
                    en: 'A horizontal CSV: one row per product, one column per date.',
                    vi: 'Một tệp CSV dạng ngang: mỗi dòng một sản phẩm, mỗi cột một ngày.',
                    de: 'Eine horizontale CSV: eine Zeile je Produkt, eine Spalte je Datum.',
                },
                'Template-Vertical-Drivers.xlsx': {
                    en: 'A vertical Excel file with drivers: one row per product and date, one column per driver.',
                    vi: 'Một tệp Excel dạng dọc có nhân tố tác động: mỗi dòng một sản phẩm và một ngày, mỗi cột một nhân tố.',
                    de: 'Eine vertikale Excel-Datei mit Treibern: eine Zeile je Produkt und Datum, eine Spalte je Treiber.',
                },
                'openapi.json': {
                    en: 'This API described in OpenAPI format, for code generators and API tools.',
                    vi: 'Mô tả API này theo định dạng OpenAPI, dùng cho công cụ sinh mã và công cụ API.',
                    de: 'Diese API im OpenAPI-Format beschrieben, für Code-Generatoren und API-Werkzeuge.',
                },
            },
            // A first request, shown on the public overview
            example: [
                'curl -sS -X POST "https://api.operartis.io/api/v1/forecaster/jobs/json" \\',
                '  -H "Authorization: Bearer $OPERARTIS_API_KEY" \\',
                '  -H "Content-Type: application/json" \\',
                '  -d @sample_input.json',
            ].join('\n'),
        },
    ];

    window.OPERARTIS_API_CATALOG = { host: 'https://api.operartis.io', apis: APIS };
})();
