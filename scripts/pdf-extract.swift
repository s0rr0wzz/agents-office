import Foundation
import PDFKit

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: pdf-extract <pdf-path>\n", stderr)
    exit(1)
}

let path = CommandLine.arguments[1]
let url = URL(fileURLWithPath: path)
guard let doc = PDFDocument(url: url) else {
    fputs("Failed to open PDF: \(path)\n", stderr)
    exit(2)
}

struct PageOut: Encodable {
    let page: Int
    let text: String
}

var pages: [PageOut] = []
pages.reserveCapacity(doc.pageCount)
for i in 0..<doc.pageCount {
    if let p = doc.page(at: i), let txt = p.string {
        let cleaned = txt.trimmingCharacters(in: .whitespacesAndNewlines)
        if !cleaned.isEmpty {
            pages.append(PageOut(page: i + 1, text: cleaned))
        }
    }
}

let enc = JSONEncoder()
if let data = try? enc.encode(pages), let str = String(data: data, encoding: .utf8) {
    print(str)
} else {
    fputs("JSON encode error\n", stderr)
    exit(3)
}
