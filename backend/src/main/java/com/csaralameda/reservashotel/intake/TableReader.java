package com.csaralameda.reservashotel.intake;

import org.apache.poi.ss.usermodel.*;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.Charset;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/** Reads a CSV or Excel file into rows of text. Dates in Excel cells come out as yyyy-MM-dd. */
final class TableReader {

    private TableReader() {
    }

    static List<List<String>> read(byte[] data) throws IOException {
        boolean zip = data.length > 3 && data[0] == 'P' && data[1] == 'K';
        boolean ole = data.length > 3 && (data[0] & 0xFF) == 0xD0 && (data[1] & 0xFF) == 0xCF;
        return zip || ole ? excel(data) : csv(text(data));
    }

    private static List<List<String>> excel(byte[] data) throws IOException {
        List<List<String>> rows = new ArrayList<>();
        try (Workbook book = WorkbookFactory.create(new ByteArrayInputStream(data))) {
            DataFormatter format = new DataFormatter(java.util.Locale.ROOT);
            for (Row row : book.getSheetAt(0)) {
                List<String> cells = new ArrayList<>();
                for (int i = 0; i < Math.min(row.getLastCellNum(), 100); i++) {
                    Cell cell = row.getCell(i);
                    CellType type = cell == null ? CellType.BLANK : cell.getCellType() == CellType.FORMULA ? cell.getCachedFormulaResultType() : cell.getCellType();
                    cells.add(switch (type) {
                        case NUMERIC -> DateUtil.isCellDateFormatted(cell) ? cell.getLocalDateTimeCellValue().toLocalDate().toString()
                                : new java.math.BigDecimal(String.valueOf(cell.getNumericCellValue())).stripTrailingZeros().toPlainString();
                        case STRING -> cell.getStringCellValue().trim();
                        case BLANK, ERROR -> "";
                        default -> format.formatCellValue(cell).trim();
                    });
                }
                rows.add(cells);
            }
        }
        return rows;
    }

    /** Excel in Spanish saves CSV in the Windows encoding, not in UTF-8. */
    private static String text(byte[] data) {
        try {
            String s = StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(data)).toString();
            return s.startsWith("\uFEFF") ? s.substring(1) : s;
        } catch (CharacterCodingException e) {
            return new String(data, Charset.forName("windows-1252"));
        }
    }

    static List<List<String>> csv(String text) {
        String head = text.lines().findFirst().orElse("");
        char separator = ',';
        for (char c : new char[]{';', '\t'}) {
            if (head.chars().filter(x -> x == c).count() > head.chars().filter(x -> x == ',').count()) {
                separator = c;
            }
        }
        List<List<String>> rows = new ArrayList<>();
        List<String> row = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (quoted) {
                if (c != '"') {
                    cell.append(c);
                } else if (i + 1 < text.length() && text.charAt(i + 1) == '"') {
                    cell.append('"');
                    i++;
                } else {
                    quoted = false;
                }
            } else if (c == '"') {
                quoted = true;
            } else if (c == separator || c == '\n') {
                row.add(cell.toString().trim());
                cell.setLength(0);
                if (c == '\n') {
                    rows.add(row);
                    row = new ArrayList<>();
                }
            } else {
                cell.append(c);
            }
        }
        if (!cell.isEmpty() || !row.isEmpty()) {
            row.add(cell.toString().trim());
            rows.add(row);
        }
        return rows;
    }
}
